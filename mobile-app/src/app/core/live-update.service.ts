import { Injectable, inject, signal } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Capacitor } from '@capacitor/core';
import { CapacitorUpdater } from '@capgo/capacitor-updater';
import { firstValueFrom } from 'rxjs';
import { SocketService } from './socket.service';
import { getApiBaseUrl } from './api-config';

export interface OtaUpdateInfo {
  appName: string;
  latestVersion: string;
  buildHash: string;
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
  readonly status = signal<'idle' | 'checking' | 'downloading' | 'applying' | 'error'>('idle');
  readonly applying = signal(false);

  private readonly hashKey = 'kota_passenger_build_hash';
  private started = false;
  private lastCheckAt = 0;

  init(): void {
    if (this.started) return;
    this.started = true;

    // 1. Confirm current boot succeeded (idempotent safety call for @capgo/capacitor-updater)
    if (Capacitor.isNativePlatform()) {
      CapacitorUpdater.notifyAppReady().catch(() => {});
    }

    // 2. Listen for instant real-time Hot Update broadcasts over Socket.IO
    this.socket.onUpdateAvailable((info: OtaUpdateInfo) => {
      if (info.appName === 'passenger') {
        this.handleIncomingUpdate(info);
      }
    });

    // 3. Re-check immediately whenever Socket.IO connects/reconnects (e.g. right after Render finishes building)
    this.socket.onConnect(() => {
      setTimeout(() => this.checkNow(), 1200);
    });

    // 4. Re-check whenever user returns to the app from background
    if (typeof document !== 'undefined') {
      document.addEventListener('visibilitychange', () => {
        if (document.visibilityState === 'visible') {
          this.checkNow();
        }
      });
    }

    // 5. Initial check + periodic 45-second background check
    this.resolveLocalBuildHash().finally(() => {
      this.checkNow(true);
    });
    setInterval(() => this.checkNow(), 45_000);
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
        this.handleIncomingUpdate(data);
        return true;
      }

      this.status.set('idle');
      return false;
    } catch {
      this.status.set('idle');
      return false;
    }
  }

  private handleIncomingUpdate(info: OtaUpdateInfo): void {
    if (!info?.buildHash || this.applying()) return;
    if (this.currentBuildHash() && this.currentBuildHash() === info.buildHash) return;

    // Loop protection: max 2 automatic attempts per buildHash per app session
    const attemptKey = `kota_ota_tries_${info.buildHash}`;
    const tries = Number(sessionStorage.getItem(attemptKey) || '0');
    if (tries >= 2) {
      this.availableUpdate.set(info);
      this.status.set('error');
      return;
    }

    this.availableUpdate.set(info);

    // Zero-touch automatic live update as soon as a new build lands!
    if (info.autoApply !== false || info.mandatory) {
      sessionStorage.setItem(attemptKey, String(tries + 1));
      void this.applyUpdate();
    }
  }

  dismiss(): void {
    const u = this.availableUpdate();
    if (u && !u.mandatory && !this.applying()) {
      this.availableUpdate.set(null);
      this.status.set('idle');
    }
  }

  async applyUpdate(): Promise<void> {
    const info = this.availableUpdate();
    if (!info || this.applying()) return;
    this.applying.set(true);
    this.status.set('downloading');

    try {
      // Path A: Native Capacitor Android/iOS Automatic Live Update via @capgo/capacitor-updater
      if (Capacitor.isNativePlatform() && info.bundleUrl) {
        const bundle = await CapacitorUpdater.download({
          url: info.bundleUrl,
          version: info.buildHash,
        });
        this.status.set('applying');
        localStorage.setItem(this.hashKey, info.buildHash);
        await CapacitorUpdater.set({ id: bundle.id });
        return;
      }

      // Path B: Hosted Web / PWA Instant Cache-Safe Auto Reload
      this.status.set('applying');
      localStorage.setItem(this.hashKey, info.buildHash);
      if ('caches' in window) {
        const names = await caches.keys();
        await Promise.all(names.map((n) => caches.delete(n)));
      }
      const url = new URL(window.location.href);
      url.searchParams.set('_ota', info.buildHash);
      setTimeout(() => window.location.replace(url.toString()), 500);
    } catch {
      this.applying.set(false);
      this.status.set('error');
    }
  }
}
