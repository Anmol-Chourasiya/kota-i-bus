import { Injectable, inject, signal } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Capacitor } from '@capacitor/core';
import { App as CapApp } from '@capacitor/app';
import { CapacitorUpdater } from '@capgo/capacitor-updater';
import { firstValueFrom } from 'rxjs';
import { SocketService } from './socket.service';
import { getApiBaseUrl } from './api-config';

export interface OtaUpdateInfo {
  appName: string;
  latestVersion: string;
  buildHash: string;
  checksum?: string;
  mandatory: boolean;
  autoApply?: boolean;
  releaseNotes: string;
  bundleUrl?: string | null;
  publishedAt?: string;
}

@Injectable({ providedIn: 'root' })
export class LiveUpdateService {
  private http = inject(HttpClient);
  private socket = inject(SocketService);

  readonly currentVersion = '1.0.0';
  readonly currentBuildHash = signal<string>('');
  readonly availableUpdate = signal<OtaUpdateInfo | null>(null);
  readonly status = signal<'idle' | 'checking' | 'downloading' | 'applying'>('idle');
  readonly applying = signal(false);

  private readonly hashKey = 'kota_passenger_build_hash';
  private started = false;
  private lastCheckAt = 0;
  private retryTimer: any = null;

  init(): void {
    if (this.started) return;
    this.started = true;

    // 1. Confirm current boot succeeded immediately so @capgo/capacitor-updater never rolls back
    if (Capacitor.isNativePlatform()) {
      CapacitorUpdater.notifyAppReady().catch(() => {});
    }

    // 2. Listen for instant real-time Hot Update broadcasts over Socket.IO
    this.socket.onUpdateAvailable((info: OtaUpdateInfo) => {
      if (info.appName === 'passenger') {
        void this.applyAutomatically(info);
      }
    });

    // 3. Re-check immediately whenever Socket.IO connects/reconnects (e.g. after Render deploys)
    this.socket.onConnect(() => {
      setTimeout(() => void this.checkNow(), 1200);
    });

    // 4. Re-check whenever user returns to the app (native resume + web visibility) or regains network
    if (Capacitor.isNativePlatform()) {
      void CapApp.addListener('appStateChange', ({ isActive }) => {
        if (isActive) void this.checkNow();
      });
    }
    if (typeof document !== 'undefined') {
      document.addEventListener('visibilitychange', () => {
        if (document.visibilityState === 'visible') {
          void this.checkNow();
        }
      });
    }
    if (typeof window !== 'undefined') {
      window.addEventListener('online', () => void this.checkNow(true));
    }

    // 5. Initial check + periodic 45-second background check
    this.resolveLocalBuildHash().finally(() => {
      void this.checkNow(true);
    });
    setInterval(() => void this.checkNow(), 45_000);
  }

  private isLocalDevServer(): boolean {
    if (Capacitor.isNativePlatform()) return false;
    return typeof window !== 'undefined' && ['4200', '4400'].includes(window.location.port);
  }

  private async resolveLocalBuildHash(): Promise<string> {
    // Source 1: version.json baked directly into the running APK or OTA bundle
    try {
      const versionUrl = new URL('version.json', document.baseURI).toString();
      const res = await fetch(versionUrl, { cache: 'no-store' });
      if (res.ok) {
        const doc = await res.json();
        if (doc?.buildHash) {
          this.currentBuildHash.set(doc.buildHash);
          localStorage.setItem(this.hashKey, doc.buildHash);
          return doc.buildHash;
        }
      }
    } catch {}

    // Source 2: active CapacitorUpdater bundle version on native device
    if (Capacitor.isNativePlatform()) {
      try {
        const cur = await CapacitorUpdater.current();
        if (cur?.bundle?.version && cur.bundle.version !== 'builtin') {
          this.currentBuildHash.set(cur.bundle.version);
          localStorage.setItem(this.hashKey, cur.bundle.version);
          return cur.bundle.version;
        }
      } catch {}
    }

    // Source 3: fallback stored hash
    const stored = localStorage.getItem(this.hashKey) || '';
    if (stored) this.currentBuildHash.set(stored);
    return stored;
  }

  async checkNow(force = false): Promise<boolean> {
    if (this.applying()) return false;
    const now = Date.now();
    if (!force && now - this.lastCheckAt < 8000) return false;
    this.lastCheckAt = now;

    if (this.isLocalDevServer()) return false;

    try {
      this.status.set('checking');
      const localHash = this.currentBuildHash() || (await this.resolveLocalBuildHash());
      const res: any = await firstValueFrom(
        this.http.get(
          `${getApiBaseUrl()}/api/ota/check?app=passenger&version=${encodeURIComponent(this.currentVersion)}&buildHash=${encodeURIComponent(localHash)}`
        )
      );
      const data: OtaUpdateInfo & { updateAvailable?: boolean } = res?.data;
      if (!data) {
        this.status.set('idle');
        return false;
      }

      if (data.updateAvailable && data.buildHash && data.buildHash !== localHash) {
        void this.applyAutomatically(data);
        return true;
      }

      this.status.set('idle');
      return false;
    } catch {
      this.status.set('idle');
      return false;
    }
  }

  /**
   * 100% Zero-Click Silent Automatic Live Update:
   * Downloads the verified SHA-256 ZIP in the background and switches immediately
   * without requiring the user to tap any Update/Retry button.
   */
  private async applyAutomatically(info: OtaUpdateInfo): Promise<void> {
    if (!info?.buildHash || this.applying()) return;
    if (this.currentBuildHash() && this.currentBuildHash() === info.buildHash) return;

    // Loop protection: avoid infinite reload if a bundle failed repeatedly in same session
    const attemptKey = `kota_ota_tries_${info.buildHash}`;
    const tries = Number(sessionStorage.getItem(attemptKey) || '0');
    if (tries >= 3) {
      this.status.set('idle');
      return;
    }

    sessionStorage.setItem(attemptKey, String(tries + 1));
    this.availableUpdate.set(info);
    this.applying.set(true);
    this.status.set('downloading');

    try {
      // Path A: Native Capacitor Android/iOS Silent Live Update via @capgo/capacitor-updater
      if (Capacitor.isNativePlatform() && info.bundleUrl && info.checksum) {
        const bundle = await CapacitorUpdater.download({
          url: info.bundleUrl,
          version: info.buildHash,
          checksum: info.checksum,
        });
        this.status.set('applying');
        localStorage.setItem(this.hashKey, info.buildHash);
        await CapacitorUpdater.set({ id: bundle.id });
        return;
      }

      // Path B: Hosted Web / PWA Instant Cache-Safe Auto Reload
      if (!Capacitor.isNativePlatform()) {
        this.status.set('applying');
        localStorage.setItem(this.hashKey, info.buildHash);
        if ('caches' in window) {
          const names = await caches.keys();
          await Promise.all(names.map((n) => caches.delete(n)));
        }
        const url = new URL(window.location.href);
        url.searchParams.set('_ota', info.buildHash);
        setTimeout(() => window.location.replace(url.toString()), 400);
        return;
      }

      // Missing checksum or URL on native — retry silently later
      throw new Error('Incomplete OTA metadata');
    } catch {
      // Never show a manual Update/Retry button — silently retry in background!
      this.applying.set(false);
      this.availableUpdate.set(null);
      this.status.set('idle');
      if (this.retryTimer) clearTimeout(this.retryTimer);
      this.retryTimer = setTimeout(() => void this.checkNow(true), 20_000);
    }
  }
}
