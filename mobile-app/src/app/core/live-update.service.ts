import { Injectable, inject, signal } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { firstValueFrom } from 'rxjs';
import { SocketService } from './socket.service';
import { getApiBaseUrl } from './api-config';

export interface OtaUpdateInfo {
  appName: string;
  latestVersion: string;
  buildHash: string;
  mandatory: boolean;
  releaseNotes: string;
  bundleUrl?: string | null;
  publishedAt?: string;
}

@Injectable({ providedIn: 'root' })
export class LiveUpdateService {
  private http = inject(HttpClient);
  private socket = inject(SocketService);

  readonly currentVersion = '1.0.0';
  readonly availableUpdate = signal<OtaUpdateInfo | null>(null);
  readonly applying = signal(false);

  private readonly hashKey = 'kota_passenger_build_hash';
  private started = false;

  init(): void {
    if (this.started) return;
    this.started = true;

    // 1. Notify native Capacitor Updater that current boot succeeded (prevents rollback)
    this.notifyNativeReady();

    // 2. Listen for instant real-time Hot Update broadcasts over Socket.IO
    this.socket.onUpdateAvailable((info: OtaUpdateInfo) => {
      if (info.appName === 'passenger') {
        this.handleIncomingUpdate(info);
      }
    });

    // 3. Initial check + periodic check every 5 minutes
    this.checkNow();
    setInterval(() => this.checkNow(), 5 * 60 * 1000);
  }

  async checkNow(): Promise<void> {
    try {
      const storedHash = localStorage.getItem(this.hashKey) || '';
      const res: any = await firstValueFrom(
        this.http.get(
          `${getApiBaseUrl()}/api/ota/check?app=passenger&version=${encodeURIComponent(this.currentVersion)}&buildHash=${encodeURIComponent(storedHash)}`
        )
      );
      const data = res?.data;
      if (!data) return;

      if (!storedHash && data.buildHash) {
        localStorage.setItem(this.hashKey, data.buildHash);
      }

      if (data.updateAvailable) {
        this.handleIncomingUpdate(data);
      }
    } catch {
      // Offline or local dev without OTA check — silent no-op
    }
  }

  private handleIncomingUpdate(info: OtaUpdateInfo): void {
    const storedHash = localStorage.getItem(this.hashKey);
    if (storedHash && storedHash === info.buildHash) return;

    this.availableUpdate.set(info);
    if (info.mandatory) {
      setTimeout(() => this.applyUpdate(), 3000);
    }
  }

  dismiss(): void {
    const u = this.availableUpdate();
    if (u && !u.mandatory) {
      this.availableUpdate.set(null);
    }
  }

  async applyUpdate(): Promise<void> {
    const info = this.availableUpdate();
    if (!info || this.applying()) return;
    this.applying.set(true);

    try {
      // Path A: Native Capacitor Android/iOS Live Hot Update via @capgo/capacitor-updater
      const cap = (window as any).Capacitor;
      const updater = cap?.Plugins?.CapacitorUpdater;
      if (cap?.isNativePlatform?.() && updater && info.bundleUrl) {
        const bundle = await updater.download({
          url: info.bundleUrl,
          version: info.latestVersion,
        });
        localStorage.setItem(this.hashKey, info.buildHash);
        await updater.set(bundle);
        return;
      }

      // Path B: Hosted Web / PWA Instant Cache-Safe Hot Reload
      localStorage.setItem(this.hashKey, info.buildHash);
      if ('caches' in window) {
        const names = await caches.keys();
        await Promise.all(names.map((n) => caches.delete(n)));
      }
      const url = new URL(window.location.href);
      url.searchParams.set('_ota', info.buildHash);
      window.location.replace(url.toString());
    } catch {
      this.applying.set(false);
    }
  }

  private notifyNativeReady(): void {
    try {
      const cap = (window as any).Capacitor;
      cap?.Plugins?.CapacitorUpdater?.notifyAppReady?.();
    } catch {}
  }
}
