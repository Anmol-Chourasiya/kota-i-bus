import { ChangeDetectionStrategy, Component, NgZone, OnDestroy, ElementRef, ViewChild, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { HttpClient } from '@angular/common/http';
import { Capacitor, PluginListenerHandle } from '@capacitor/core';
import { App as CapApp } from '@capacitor/app';
import { CapacitorUpdater } from '@capgo/capacitor-updater';
import { firstValueFrom } from 'rxjs';
import * as L from 'leaflet';
import { IonApp, IonContent, IonToast, IonIcon } from '@ionic/angular/standalone';
import { addIcons } from 'ionicons';
import {
  busOutline,
  playOutline,
  stopOutline,
  locateOutline,
  navigateOutline,
  repeatOutline,
  warningOutline,
  checkmarkCircleOutline,
  peopleOutline,
  logOutOutline,
  cloudDownloadOutline,
} from 'ionicons/icons';

declare global {
  interface Window {
    google?: any;
  }
}

@Component({
  selector: 'app-root',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [CommonModule, FormsModule, IonApp, IonContent, IonToast, IonIcon],
  styles: [`
    .shell { min-height: 100%; background: #0b1120; color: #f8fafc; padding: calc(16px + env(safe-area-inset-top, 0px)) 16px calc(32px + env(safe-area-inset-bottom, 0px)); }
    .topbar { display: flex; justify-content: space-between; align-items: center; margin-bottom: 16px; }
    .brand-row { display: flex; align-items: center; gap: 10px; }
    .logo-box {
      width: 40px; height: 40px; border-radius: 12px; background: #007554;
      display: flex; align-items: center; justify-content: center; color: #ffffff; font-size: 21px;
    }
    .brand-title { font-size: 17px; font-weight: 800; letter-spacing: -0.02em; }
    .brand-sub { font-size: 11px; color: #cbd5e1; }
    .lang-btn {
      min-height: 44px; min-width: 52px; background: #1e293b; color: #f8fafc;
      border: 1px solid #334155; border-radius: 12px; padding: 0 12px;
      font-size: 12px; font-weight: 800; cursor: pointer;
    }
    .card {
      background: #111827; border: 1px solid #263244; border-radius: 18px;
      padding: 16px; margin-bottom: 14px;
    }
    label { display: block; font-size: 11px; font-weight: 700; color: #cbd5e1; text-transform: uppercase; letter-spacing: 0.04em; margin-bottom: 6px; }
    input, select {
      width: 100%; min-height: 48px; padding: 11px 14px; border-radius: 12px;
      border: 1.5px solid #334155; background: #0f172a; color: #f8fafc;
      font-size: 15px; font-weight: 600; margin-bottom: 12px; box-sizing: border-box;
    }
    .go-btn {
      width: 100%; min-height: 54px; padding: 14px; border: none; border-radius: 14px;
      background: linear-gradient(135deg, #008962 0%, #006e4f 100%);
      color: #ffffff; font-size: 16px; font-weight: 800; display: flex;
      align-items: center; justify-content: center; gap: 8px; cursor: pointer;
    }
    .btn-sec {
      width: 100%; min-height: 48px; padding: 12px; border-radius: 14px;
      border: 1.5px solid #334155; background: #1e293b; color: #f8fafc;
      font-size: 13px; font-weight: 700; display: flex; align-items: center;
      justify-content: center; gap: 8px; cursor: pointer;
    }
    .btn-amber {
      width: 100%; min-height: 50px; padding: 12px; border-radius: 14px; border: none;
      background: #ea8a1a; color: #0f172a; font-size: 14px; font-weight: 800;
      display: flex; align-items: center; justify-content: center; gap: 8px; cursor: pointer;
    }
    .btn-red {
      width: 100%; min-height: 54px; padding: 14px; border-radius: 14px; border: none;
      background: #dc2626; color: #ffffff; font-size: 15px; font-weight: 800;
      display: flex; align-items: center; justify-content: center; gap: 8px; cursor: pointer;
    }
    .live-banner {
      background: linear-gradient(135deg, #007554 0%, #055c42 100%);
      border-radius: 18px; padding: 16px; margin-bottom: 14px;
    }
    .mini-map {
      height: 180px; width: 100%; border-radius: 16px; overflow: hidden;
      margin-bottom: 14px; border: 1px solid #334155;
    }
    .tile-grid { display: grid; grid-template-columns: repeat(3, 1fr); gap: 8px; margin-top: 8px; }
    .tile-btn {
      min-height: 56px; padding: 10px 6px; border-radius: 12px;
      border: 1.5px solid #334155; background: #0f172a; color: #e2e8f0;
      font-size: 12px; font-weight: 800; cursor: pointer; display: flex;
      flex-direction: column; align-items: center; justify-content: center; gap: 4px;
    }
    .tile-btn.active-low { background: #007554; border-color: #34d399; color: #ffffff; }
    .tile-btn.active-mod { background: #b45309; border-color: #fbbf24; color: #ffffff; }
    .tile-btn.active-high { background: #b91c1c; border-color: #f87171; color: #ffffff; }
    .tabular { font-variant-numeric: tabular-nums; }
  `],
  template: `
    <ion-app>
      <ion-content>
        <div class="shell">
          <header class="topbar">
            <div class="brand-row">
              <div class="logo-box" aria-hidden="true">
                <ion-icon name="bus-outline"></ion-icon>
              </div>
              <div>
                <div class="brand-title">{{ t('KotaBus Driver', 'कोटा बस ड्राइवर') }}</div>
                <div class="brand-sub">{{ t('Electric Fleet Captain App', 'इलेक्ट्रिक बस ड्राइवर ऐप') }}</div>
              </div>
            </div>
            <button type="button" class="lang-btn" (click)="toggleLang()">{{ lang() === 'en' ? 'हिंदी' : 'EN' }}</button>
          </header>

          @if (otaStatus() === 'downloading' || otaStatus() === 'applying' || otaStatus() === 'staged') {
            <div class="card" style="border-color:#008962; display:flex; align-items:center; gap:10px; padding:10px 14px;" role="status" aria-live="polite">
              <ion-icon name="cloud-download-outline" style="font-size:18px; color:#34d399; flex-shrink:0;" aria-hidden="true"></ion-icon>
              <div style="font-size:12px; font-weight:700; color:#e2e8f0;">
                @if (otaStatus() === 'downloading') {
                  Syncing latest Driver App update automatically...
                } @else if (otaStatus() === 'applying') {
                  Applying latest update...
                } @else {
                  Latest update downloaded — will apply automatically after this trip.
                }
              </div>
            </div>
          }

          @if (!session()) {
            <div class="card">
              <h1 style="margin:0 0 6px; font-size:20px; font-weight:800;">{{ t('Captain Sign In', 'ड्राइवर लॉगिन') }}</h1>
              <p style="font-size:12px; color:#cbd5e1; margin:0 0 16px;">
                Kota Pilot Demo: <strong>9829000101</strong> • PIN: <strong>1234</strong>
              </p>
              <label for="drv-phone">{{ t('Registered Mobile', 'मोबाइल नंबर') }}</label>
              <input id="drv-phone" [(ngModel)]="phone" type="tel" autocomplete="tel" />
              <label for="drv-pin">{{ t('4-Digit PIN', '4-अंकीय पिन') }}</label>
              <input id="drv-pin" [(ngModel)]="pin" type="password" autocomplete="current-password" />
              <button type="button" class="go-btn" (click)="login()">
                <ion-icon name="play-outline" aria-hidden="true"></ion-icon>
                <span>{{ t('Sign In to Shift', 'शिफ्ट शुरू करें') }}</span>
              </button>
            </div>
          } @else {
            @if (session(); as s) {
              @if (!activeTrip()) {
                <div class="card">
                  <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:14px;">
                    <div>
                      <div style="font-size:17px; font-weight:800;">{{ s.driver.name }}</div>
                      <div style="font-size:12px; color:#34d399; font-weight:700;">Ready for Duty</div>
                    </div>
                    <button type="button" class="lang-btn" (click)="logout()" aria-label="Logout">
                      <ion-icon name="log-out-outline" aria-hidden="true"></ion-icon>
                    </button>
                  </div>

                  <label for="drv-bus">{{ t('Assigned Electric Bus', 'चयनित इलेक्ट्रिक बस') }}</label>
                  <select id="drv-bus" [(ngModel)]="selectedBusId">
                    @for (b of s.buses; track b.id) {
                      <option [value]="b.id">Bus {{ b.bus_number }} ({{ b.reg_no }} • {{ b.bus_type }})</option>
                    }
                  </select>

                  <label for="drv-route">{{ t('Directional Kota Route', 'कोटा रूट चुनें') }}</label>
                  <select id="drv-route" [(ngModel)]="selectedRouteId">
                    @for (r of s.routes; track r.id) {
                      <option [value]="r.id">{{ r.code }} — {{ r.name_en }}</option>
                    }
                  </select>

                  <button type="button" class="go-btn" style="margin-top:6px;" (click)="startTrip()">
                    <ion-icon name="play-outline" aria-hidden="true"></ion-icon>
                    <span>{{ t('Go Live • Start Trip', 'लाइव ट्रिप शुरू करें') }}</span>
                  </button>

                  @if (lastEndedPairRouteId()) {
                    <button type="button" class="btn-amber" style="margin-top:10px;" (click)="startReturnTrip()">
                      <ion-icon name="repeat-outline" aria-hidden="true"></ion-icon>
                      <span>{{ t('Start Return Route Now', 'तुरंत वापसी रूट शुरू करें') }}</span>
                    </button>
                  }
                </div>
              } @else {
                @if (activeTrip(); as trip) {
                  <div class="live-banner" aria-live="polite">
                    <div style="display:flex; justify-content:space-between; align-items:center;">
                      <span style="background:#ffffff; color:#055c42; padding:3px 10px; border-radius:999px; font-size:11px; font-weight:800;">
                        LIVE BROADCASTING
                      </span>
                      <span class="tabular" style="font-size:12px; font-weight:700;">{{ trip.progressPct }}% • {{ pingCount() }} pings</span>
                    </div>
                    <h2 style="margin:10px 0 2px; font-size:22px; font-weight:800;">Bus {{ trip.busNumber }} ({{ trip.routeCode }})</h2>
                    <div style="font-size:13px; opacity:0.95;">{{ trip.routeNameEn }}</div>
                    <div class="tabular" style="margin-top:10px; padding:10px 12px; border-radius:12px; background:rgba(0,0,0,0.22); font-size:13px;">
                      {{ t('Next Stop:', 'अगला स्टॉप:') }} <strong>{{ trip.nextStop?.nameEn || 'Terminal' }}</strong>
                      ({{ trip.nextStop?.etaMinutes ?? 0 }} min)
                    </div>
                  </div>

                  <!-- Live Mini Map (Google Maps API if key configured, else fallback) -->
                  <div #driverMap class="mini-map"></div>

                  <!-- Telemetry Controls -->
                  <div class="card">
                    <label>{{ t('GPS Telemetry Controls', 'जीपीएस लोकेशन कंट्रोल') }}</label>
                    <button type="button" class="btn-amber" (click)="simulateStep()">
                      <ion-icon name="navigate-outline" aria-hidden="true"></ion-icon>
                      <span>{{ t('Advance Bus +380m (Demo)', 'बस आगे बढ़ाएं +380m (डेमो)') }}</span>
                    </button>
                    <button type="button" class="btn-sec" style="margin-top:8px;" (click)="toggleDeviceGps()">
                      <ion-icon name="locate-outline" aria-hidden="true"></ion-icon>
                      <span>{{ gpsWatching() ? 'Stop Live Phone GPS' : 'Stream Real Phone GPS' }}</span>
                    </button>
                  </div>

                  <!-- 1-Tap Occupancy -->
                  <div class="card">
                    <label>{{ t('Bus Crowd Level (1-Tap)', 'बस में भीड़ (1-टैप अपडेट)') }}</label>
                    <div class="tile-grid">
                      <button type="button" class="tile-btn" [class.active-low]="trip.occupancy === 'LOW'" (click)="setOccupancy('LOW')">
                        <ion-icon name="people-outline" aria-hidden="true"></ion-icon>
                        <span>{{ t('Seats Free', 'खाली') }}</span>
                      </button>
                      <button type="button" class="tile-btn" [class.active-mod]="trip.occupancy === 'MODERATE'" (click)="setOccupancy('MODERATE')">
                        <ion-icon name="people-outline" aria-hidden="true"></ion-icon>
                        <span>{{ t('Moderate', 'मध्यम') }}</span>
                      </button>
                      <button type="button" class="tile-btn" [class.active-high]="trip.occupancy === 'HIGH'" (click)="setOccupancy('HIGH')">
                        <ion-icon name="people-outline" aria-hidden="true"></ion-icon>
                        <span>{{ t('Crowded', 'भरी हुई') }}</span>
                      </button>
                    </div>
                  </div>

                  <!-- 1-Tap Operational Incidents -->
                  <div class="card">
                    <label>{{ t('Delay / Incident Status', 'देरी / समस्या रिपोर्ट') }}</label>
                    <div class="tile-grid">
                      <button type="button" class="tile-btn" (click)="reportIncident('HEAVY_TRAFFIC')">
                        <ion-icon name="warning-outline" aria-hidden="true"></ion-icon>
                        <span>Traffic +8m</span>
                      </button>
                      <button type="button" class="tile-btn" (click)="reportIncident('BREAKDOWN')">
                        <ion-icon name="warning-outline" style="color:#f87171;" aria-hidden="true"></ion-icon>
                        <span>Breakdown</span>
                      </button>
                      <button type="button" class="tile-btn" (click)="reportIncident('CLEAR')">
                        <ion-icon name="checkmark-circle-outline" style="color:#34d399;" aria-hidden="true"></ion-icon>
                        <span>Clear</span>
                      </button>
                    </div>
                  </div>

                  <button type="button" class="btn-red" (click)="endTrip()">
                    <ion-icon name="stop-outline" aria-hidden="true"></ion-icon>
                    <span>{{ t('End Current Trip', 'ट्रिप समाप्त करें') }}</span>
                  </button>
                }
              }
            }
          }
          <div class="tabular" style="text-align:center; font-size:11px; color:#64748b; margin-top:8px;">
            Build {{ currentBuildHash() || '1.0.0' }} • Auto Live OTA Active
          </div>
        </div>

        @if (exitDialogOpen()) {
          <div
            style="position:fixed; inset:0; z-index:20000; background:rgba(2,6,23,0.72); display:flex; align-items:center; justify-content:center; padding:20px;"
            role="dialog"
            aria-modal="true"
            (click)="exitDialogOpen.set(false)"
          >
            <div
              style="width:100%; max-width:330px; background:#111827; border:1px solid #334155; border-radius:20px; padding:20px; text-align:center;"
              (click)="$event.stopPropagation()"
            >
              <h2 style="margin:0 0 8px; font-size:17px; font-weight:800; color:#f8fafc;">
                {{ t('Exit KotaBus Driver?', 'ड्राइवर ऐप बंद करें?') }}
              </h2>
              <p style="margin:0 0 18px; font-size:13px; color:#cbd5e1; line-height:1.45;">
                @if (activeTrip()) {
                  {{ t('A live bus trip is currently broadcasting. Closing the app will pause GPS updates.', 'एक लाइव ट्रिप अभी चालू है। ऐप बंद करने पर GPS अपडेट रुक सकते हैं।') }}
                } @else {
                  {{ t('Are you sure you want to exit the Driver App?', 'क्या आप वाकई ड्राइवर ऐप से बाहर निकलना चाहते हैं?') }}
                }
              </p>
              <div style="display:grid; grid-template-columns:1fr 1fr; gap:10px;">
                <button type="button" class="btn-sec" (click)="exitDialogOpen.set(false)">{{ t('Stay', 'रुकें') }}</button>
                <button type="button" class="btn-red" style="min-height:48px; padding:10px;" (click)="confirmExit()">{{ t('Exit App', 'बाहर निकलें') }}</button>
              </div>
            </div>
          </div>
        }

        <ion-toast [isOpen]="toast() !== ''" [message]="toast()" [duration]="2600" (didDismiss)="toast.set('')"></ion-toast>
      </ion-content>
    </ion-app>
  `,
})
export class AppComponent implements OnDestroy {
  @ViewChild('driverMap') mapEl?: ElementRef<HTMLDivElement>;
  private http = inject(HttpClient);
  private zone = inject(NgZone);
  private readonly defaultCloudApi = 'https://kota-live-bus-tracker.onrender.com';

  private api(path: string): string {
    const override = localStorage.getItem('kota_api_base');
    if (override && override.trim()) return `${override.trim().replace(/\/$/, '')}${path}`;
    return `${Capacitor.isNativePlatform() ? this.defaultCloudApi : ''}${path}`;
  }

  lang = signal<'en' | 'hi'>('en');
  phone = '9829000101';
  pin = '1234';
  session = signal<any>(null);
  selectedBusId = 'bus_101a';
  selectedRouteId = 'rt_101_up';
  activeTrip = signal<any>(null);
  lastEndedPairRouteId = signal<string | null>(null);
  gpsWatching = signal(false);
  pingCount = signal(0);
  toast = signal('');
  exitDialogOpen = signal(false);
  otaUpdate = signal<any>(null);
  otaStatus = signal<'idle' | 'downloading' | 'applying' | 'staged' | 'error'>('idle');
  currentBuildHash = signal<string>('');

  private watchId: number | null = null;
  private otaTimer: any = null;
  private backListener?: PluginListenerHandle;
  private appStateListener?: PluginListenerHandle;
  private otaApplying = false;
  private stagedBundleId: string | null = null;
  private useGoogle = false;
  private lMap?: L.Map;
  private lMarker?: L.Marker;
  private gMap?: any;
  private gMarker?: any;

  private readonly onVisibilityChange = () => {
    if (document.visibilityState === 'visible') {
      void this.checkOtaUpdate();
    }
  };

  private readonly onOnline = () => {
    void this.checkOtaUpdate();
  };

  constructor() {
    addIcons({
      busOutline,
      playOutline,
      stopOutline,
      locateOutline,
      navigateOutline,
      repeatOutline,
      warningOutline,
      checkmarkCircleOutline,
      peopleOutline,
      logOutOutline,
      cloudDownloadOutline,
    });
    if (Capacitor.isNativePlatform()) {
      CapacitorUpdater.notifyAppReady().catch(() => {});
      void this.registerAndroidBackButton();
    }
    this.detectGoogleMaps();
    this.initAutoOta();
  }

  private async registerAndroidBackButton(): Promise<void> {
    try {
      this.backListener = await CapApp.addListener('backButton', () => {
        this.zone.run(() => {
          this.exitDialogOpen.update((v) => !v);
        });
      });
      this.appStateListener = await CapApp.addListener('appStateChange', ({ isActive }) => {
        if (isActive) void this.checkOtaUpdate();
      });
    } catch {}
  }

  confirmExit(): void {
    this.exitDialogOpen.set(false);
    if (Capacitor.isNativePlatform()) {
      void CapApp.exitApp();
    }
  }

  ngOnDestroy(): void {
    this.stopGpsWatch();
    if (this.otaTimer) clearInterval(this.otaTimer);
    void this.backListener?.remove();
    void this.appStateListener?.remove();
    if (typeof document !== 'undefined') {
      document.removeEventListener('visibilitychange', this.onVisibilityChange);
    }
    if (typeof window !== 'undefined') {
      window.removeEventListener('online', this.onOnline);
    }
    this.lMap?.remove();
  }

  private isLocalDevServer(): boolean {
    if (Capacitor.isNativePlatform()) return false;
    return typeof window !== 'undefined' && ['4200', '4400'].includes(window.location.port);
  }

  private initAutoOta(): void {
    if (typeof document !== 'undefined') {
      document.addEventListener('visibilitychange', this.onVisibilityChange);
    }
    if (typeof window !== 'undefined') {
      window.addEventListener('online', this.onOnline);
    }

    this.resolveLocalBuildHash().finally(() => {
      void this.checkOtaUpdate();
    });
    this.otaTimer = setInterval(() => void this.checkOtaUpdate(), 30_000);
  }

  private async resolveLocalBuildHash(): Promise<string> {
    const hashKey = 'kota_driver_build_hash';
    try {
      const versionUrl = new URL('version.json', document.baseURI).toString();
      const res = await fetch(versionUrl, { cache: 'no-store' });
      if (res.ok) {
        const doc = await res.json();
        if (doc?.buildHash) {
          this.currentBuildHash.set(doc.buildHash);
          localStorage.setItem(hashKey, doc.buildHash);
          return doc.buildHash;
        }
      }
    } catch {}

    if (Capacitor.isNativePlatform()) {
      try {
        const cur = await CapacitorUpdater.current();
        if (cur?.bundle?.version && cur.bundle.version !== 'builtin') {
          this.currentBuildHash.set(cur.bundle.version);
          localStorage.setItem(hashKey, cur.bundle.version);
          return cur.bundle.version;
        }
      } catch {}
    }

    const stored = localStorage.getItem(hashKey) || '';
    if (stored) this.currentBuildHash.set(stored);
    return stored;
  }

  private async checkOtaUpdate(): Promise<void> {
    if (this.otaApplying || this.isLocalDevServer()) return;
    try {
      const localHash = this.currentBuildHash() || (await this.resolveLocalBuildHash());
      const res: any = await firstValueFrom(
        this.http.get(this.api(`/api/ota/check?app=driver&version=1.0.0&buildHash=${encodeURIComponent(localHash)}`))
      );
      const data = res?.data;
      if (data?.updateAvailable && data.buildHash && data.buildHash !== localHash) {
        await this.handleIncomingOta(data);
      }
    } catch {}
  }

  private async handleIncomingOta(info: any): Promise<void> {
    if (!info?.buildHash || this.otaApplying) return;
    if (this.currentBuildHash() && this.currentBuildHash() === info.buildHash) return;

    const attemptKey = `kota_drv_ota_tries_${info.buildHash}`;
    const tries = Number(sessionStorage.getItem(attemptKey) || '0');
    if (tries >= 3) return;

    this.otaUpdate.set(info);
    sessionStorage.setItem(attemptKey, String(tries + 1));
    await this.applyOtaUpdate(false);
  }

  async applyOtaUpdate(forceImmediate = false): Promise<void> {
    const info = this.otaUpdate();
    if (!info || this.otaApplying) return;
    this.otaApplying = true;

    try {
      if (Capacitor.isNativePlatform() && info.bundleUrl && info.checksum) {
        if (this.stagedBundleId && (forceImmediate || !this.activeTrip())) {
          this.otaStatus.set('applying');
          localStorage.setItem('kota_driver_build_hash', info.buildHash);
          await CapacitorUpdater.set({ id: this.stagedBundleId });
          return;
        }

        this.otaStatus.set('downloading');
        const bundle = await CapacitorUpdater.download({
          url: info.bundleUrl,
          version: info.buildHash,
          checksum: info.checksum,
        });
        this.stagedBundleId = bundle.id;

        if (this.activeTrip() && !forceImmediate) {
          await CapacitorUpdater.next({ id: bundle.id });
          this.otaStatus.set('staged');
          this.otaApplying = false;
          return;
        }

        this.otaStatus.set('applying');
        localStorage.setItem('kota_driver_build_hash', info.buildHash);
        await CapacitorUpdater.set({ id: bundle.id });
        return;
      }

      if (!Capacitor.isNativePlatform()) {
        if (this.activeTrip() && !forceImmediate) {
          this.otaStatus.set('staged');
          this.otaApplying = false;
          return;
        }

        this.otaStatus.set('applying');
        localStorage.setItem('kota_driver_build_hash', info.buildHash);
        if ('caches' in window) {
          const names = await caches.keys();
          await Promise.all(names.map((n) => caches.delete(n)));
        }
        const url = new URL(window.location.href);
        url.searchParams.set('_ota', info.buildHash);
        setTimeout(() => window.location.replace(url.toString()), 400);
        return;
      }

      throw new Error('Incomplete OTA metadata');
    } catch {
      this.otaApplying = false;
      this.otaStatus.set('idle');
    }
  }

  private async detectGoogleMaps(): Promise<void> {
    try {
      const cfg: any = await firstValueFrom(this.http.get(this.api('/api/config')));
      const key = (cfg?.data?.googleMapsApiKey || '').trim();
      if (!key) return;
      if (!window.google?.maps?.Map) {
        await new Promise<void>((resolve, reject) => {
          const s = document.createElement('script');
          s.src = `https://maps.googleapis.com/maps/api/js?key=${encodeURIComponent(key)}&v=weekly`;
          s.async = true;
          s.onload = () => resolve();
          s.onerror = () => reject();
          document.head.appendChild(s);
        });
      }
      this.useGoogle = Boolean(window.google?.maps?.Map);
    } catch {
      this.useGoogle = false;
    }
  }

  toggleLang(): void {
    this.lang.set(this.lang() === 'en' ? 'hi' : 'en');
  }

  t(en: string, hi: string): string {
    return this.lang() === 'hi' ? hi : en;
  }

  login(): void {
    this.http.post<any>(this.api('/api/driver/login'), { phone: this.phone, pin: this.pin }).subscribe({
      next: (r) => {
        this.session.set(r.data);
        if (r.data.driver.assigned_bus_id) this.selectedBusId = r.data.driver.assigned_bus_id;
        if (r.data.activeTrip) {
          this.activeTrip.set(r.data.activeTrip);
          setTimeout(() => this.syncMap(r.data.activeTrip), 140);
        }
        this.toast.set(`Signed in: ${r.data.driver.name}`);
      },
      error: (e) => this.toast.set(e.error?.error || 'Login failed'),
    });
  }

  logout(): void {
    this.stopGpsWatch();
    this.session.set(null);
    this.activeTrip.set(null);
  }

  startTrip(): void {
    const s = this.session();
    if (!s) return;
    this.http
      .post<any>(this.api('/api/driver/trips/start'), {
        busId: this.selectedBusId,
        routeId: this.selectedRouteId,
        driverId: s.driver.id,
      })
      .subscribe((r) => {
        this.activeTrip.set(r.data);
        this.pingCount.set(1);
        this.toast.set(`Bus ${r.data.busNumber} is live across Kota.`);
        setTimeout(() => this.syncMap(r.data), 140);
      });
  }

  startReturnTrip(): void {
    const pair = this.lastEndedPairRouteId();
    if (!pair) return;
    this.selectedRouteId = pair;
    this.startTrip();
  }

  simulateStep(): void {
    const t = this.activeTrip();
    if (!t) return;
    this.http.post<any>(this.api(`/api/driver/trips/${t.tripId}/step-simulate`), { stepMeters: 380 }).subscribe((r) => {
      this.activeTrip.set(r.data);
      this.pingCount.update((c) => c + 1);
      this.syncMap(r.data);
    });
  }

  toggleDeviceGps(): void {
    if (this.gpsWatching()) {
      this.stopGpsWatch();
      return;
    }
    if (!navigator.geolocation) {
      this.toast.set('GPS not available in this browser');
      return;
    }
    this.gpsWatching.set(true);
    this.watchId = navigator.geolocation.watchPosition(
      (pos) => {
        const t = this.activeTrip();
        if (!t) return;
        const speedKmh = pos.coords.speed ? Math.round(pos.coords.speed * 3.6) : 22;
        this.http
          .post<any>(this.api(`/api/driver/trips/${t.tripId}/ping`), {
            lat: pos.coords.latitude,
            lng: pos.coords.longitude,
            speedKmh,
          })
          .subscribe((r) => {
            this.activeTrip.set(r.data);
            this.pingCount.update((c) => c + 1);
            this.syncMap(r.data);
          });
      },
      () => this.toast.set('Allow GPS permission or use Advance Bus button'),
      { enableHighAccuracy: true, maximumAge: 3000 }
    );
  }

  private stopGpsWatch(): void {
    if (this.watchId !== null) {
      navigator.geolocation.clearWatch(this.watchId);
      this.watchId = null;
    }
    this.gpsWatching.set(false);
  }

  setOccupancy(occupancy: 'LOW' | 'MODERATE' | 'HIGH'): void {
    const t = this.activeTrip();
    if (!t) return;
    this.http.post<any>(this.api(`/api/driver/trips/${t.tripId}/occupancy`), { occupancy }).subscribe((r) => {
      this.activeTrip.set(r.data);
      this.toast.set(`Crowd updated: ${occupancy}`);
    });
  }

  reportIncident(incidentType: string): void {
    const t = this.activeTrip();
    if (!t) return;
    this.http.post<any>(this.api(`/api/driver/trips/${t.tripId}/incident`), { incidentType }).subscribe((r) => {
      this.activeTrip.set(r.data);
      this.toast.set(`Status updated: ${incidentType}`);
    });
  }

  endTrip(): void {
    const t = this.activeTrip();
    if (!t) return;
    this.stopGpsWatch();
    this.http.post<any>(this.api(`/api/driver/trips/${t.tripId}/end`), {}).subscribe((r) => {
      this.lastEndedPairRouteId.set(r.data.pairRouteId);
      this.activeTrip.set(null);
      this.lMap?.remove();
      this.lMap = undefined;
      this.lMarker = undefined;
      this.gMap = undefined;
      this.gMarker = undefined;
      this.toast.set('Trip completed. Ready for return route.');
      if (this.otaStatus() === 'staged') {
        setTimeout(() => void this.applyOtaUpdate(true), 700);
      }
    });
  }

  private syncMap(trip: any): void {
    if (!this.mapEl || !trip?.lat) return;
    if (this.useGoogle && window.google?.maps?.Map) {
      const gm = window.google.maps;
      if (!this.gMap) {
        this.gMap = new gm.Map(this.mapEl.nativeElement, {
          center: { lat: trip.lat, lng: trip.lng },
          zoom: 13,
          disableDefaultUI: true,
        });
        if (trip.polyline?.length) {
          new gm.Polyline({
            path: trip.polyline.map(([lat, lng]: [number, number]) => ({ lat, lng })),
            strokeColor: '#008962',
            strokeWeight: 4,
            map: this.gMap,
          });
        }
        this.gMarker = new gm.Marker({
          position: { lat: trip.lat, lng: trip.lng },
          map: this.gMap,
          label: { text: String(trip.busNumber), color: '#fff', fontWeight: '700' },
        });
      } else {
        this.gMarker?.setPosition({ lat: trip.lat, lng: trip.lng });
        this.gMap.panTo({ lat: trip.lat, lng: trip.lng });
      }
      return;
    }

    if (!this.lMap) {
      this.lMap = L.map(this.mapEl.nativeElement, { center: [trip.lat, trip.lng], zoom: 13, zoomControl: false });
      L.tileLayer('https://{s}.basemaps.cartocdn.com/rastertiles/voyager/{z}/{x}/{y}{r}.png', { attribution: '© OSM' }).addTo(this.lMap);
      if (trip.polyline?.length) {
        L.polyline(trip.polyline, { color: '#008962', weight: 4 }).addTo(this.lMap);
      }
    }
    if (this.lMarker) {
      this.lMarker.setLatLng([trip.lat, trip.lng]);
    } else {
      const icon = L.divIcon({
        className: '',
        html: `<div class="drv-bus-pin">Bus ${trip.busNumber}</div>`,
        iconSize: [64, 28],
        iconAnchor: [32, 14],
      });
      this.lMarker = L.marker([trip.lat, trip.lng], { icon }).addTo(this.lMap);
    }
    this.lMap.panTo([trip.lat, trip.lng], { animate: true });
  }
}
