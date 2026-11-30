import { Injectable, computed, signal } from '@angular/core';

export type GpsStatus = 'READY' | 'DENIED' | 'UNAVAILABLE';

export interface KotaAreaOption {
  name: string;
  nameHi: string;
  lat: number;
  lng: number;
}

export interface RecentJourneyItem {
  fromStopId: string;
  fromName: string;
  toStopId: string;
  toName: string;
  count: number;
  lastUsedAt: string;
}

export interface NotificationPrefs {
  arrivalAlerts: boolean;
  delayAlerts: boolean;
  diversionAlerts: boolean;
  getOffAlerts: boolean;
  serviceAnnouncements: boolean;
}

export const KOTA_AREAS: KotaAreaOption[] = [
  { name: 'Talwandi', nameHi: 'तलवंडी', lat: 25.1489, lng: 75.8442 },
  { name: 'Indra Vihar / Allen', nameHi: 'इंदिरा विहार / एलन', lat: 25.1585, lng: 75.8512 },
  { name: 'Aerodrome Circle', nameHi: 'एरोड्रम सर्कल', lat: 25.1694, lng: 75.8492 },
  { name: 'Gumanpura', nameHi: 'गुमानपुरा', lat: 25.1768, lng: 75.8468 },
  { name: 'Nayapura', nameHi: 'नयापुरा', lat: 25.1868, lng: 75.8435 },
  { name: 'Landmark City (Kunhadi)', nameHi: 'लैंडमार्क सिटी (कुन्हाड़ी)', lat: 25.2065, lng: 75.8295 },
  { name: 'Coral Park', nameHi: 'कोरल पार्क', lat: 25.1835, lng: 75.9155 },
  { name: 'Kota Railway Station', nameHi: 'कोटा रेलवे स्टेशन', lat: 25.2232, lng: 75.8806 },
];

const DEFAULT_PREFS: NotificationPrefs = {
  arrivalAlerts: true,
  delayAlerts: true,
  diversionAlerts: true,
  getOffAlerts: true,
  serviceAnnouncements: true,
};

const DEFAULT_FREQUENT: RecentJourneyItem[] = [
  {
    fromStopId: 'stp_talwandi',
    fromName: 'Talwandi Circle',
    toStopId: 'stp_railway_stn',
    toName: 'Kota Junction Railway Station',
    count: 4,
    lastUsedAt: new Date().toISOString(),
  },
  {
    fromStopId: 'stp_landmark_city',
    fromName: 'Landmark City (Kunhadi)',
    toStopId: 'stp_nayapura',
    toName: 'Nayapura Bus Stand',
    count: 2,
    lastUsedAt: new Date().toISOString(),
  },
];

@Injectable({ providedIn: 'root' })
export class AppStateService {
  readonly kotaAreas = KOTA_AREAS;

  // Onboarding & first-launch flags
  readonly languageChosen = signal<boolean>(localStorage.getItem('kota_lang_chosen') === '1');
  readonly onboarded = signal<boolean>(localStorage.getItem('kota_onboarded') === '1');
  readonly permissionsAsked = signal<boolean>(localStorage.getItem('kota_perms_asked') === '1');
  readonly hasCompletedSetup = computed(() => this.onboarded());

  // Network & GPS state (supports both real browser events & demo preview mode)
  private readonly browserOnline = signal<boolean>(typeof navigator !== 'undefined' ? navigator.onLine : true);
  readonly simulatedOffline = signal<boolean>(false);
  readonly isOnline = computed(() => this.browserOnline() && !this.simulatedOffline());

  readonly gpsStatus = signal<GpsStatus>((localStorage.getItem('kota_gps_status') as GpsStatus) || 'READY');
  readonly notificationPerm = signal<'granted' | 'denied' | 'default'>(
    typeof Notification !== 'undefined' ? Notification.permission : 'default'
  );

  readonly currentArea = signal<string>(localStorage.getItem('kota_area_name') || 'Talwandi');
  readonly userLat = signal<number>(Number(localStorage.getItem('kota_user_lat')) || 25.1489);
  readonly userLng = signal<number>(Number(localStorage.getItem('kota_user_lng')) || 75.8442);

  // Recent searches & frequent journeys
  readonly recentStopSearches = signal<Array<{ id: string; nameEn: string; nameHi: string; area: string }>>(
    this.readJson('kota_recent_stops', [])
  );
  readonly recentBusSearches = signal<string[]>(this.readJson('kota_recent_buses', ['101', '105', '108']));
  readonly frequentJourneys = signal<RecentJourneyItem[]>(this.readJson('kota_frequent_journeys', DEFAULT_FREQUENT));

  // Notification preferences & read state
  readonly notifPrefs = signal<NotificationPrefs>(this.readJson('kota_notif_prefs', DEFAULT_PREFS));
  readonly readNotifIds = signal<string[]>(this.readJson('kota_read_notifs', []));

  constructor() {
    if (typeof window !== 'undefined') {
      window.addEventListener('online', () => this.browserOnline.set(true));
      window.addEventListener('offline', () => this.browserOnline.set(false));
    }
  }

  private readJson<T>(key: string, fallback: T): T {
    try {
      const raw = localStorage.getItem(key);
      return raw ? (JSON.parse(raw) as T) : fallback;
    } catch {
      return fallback;
    }
  }

  markLanguageChosen(): void {
    localStorage.setItem('kota_lang_chosen', '1');
    this.languageChosen.set(true);
  }

  markOnboarded(): void {
    localStorage.setItem('kota_onboarded', '1');
    this.onboarded.set(true);
  }

  markPermissionsAsked(): void {
    localStorage.setItem('kota_perms_asked', '1');
    this.permissionsAsked.set(true);
  }

  resetOnboarding(): void {
    localStorage.removeItem('kota_lang_chosen');
    localStorage.removeItem('kota_onboarded');
    localStorage.removeItem('kota_perms_asked');
    this.languageChosen.set(false);
    this.onboarded.set(false);
    this.permissionsAsked.set(false);
  }

  setArea(area: { name: string; lat: number; lng: number }): void {
    this.currentArea.set(area.name);
    this.userLat.set(area.lat);
    this.userLng.set(area.lng);
    this.gpsStatus.set('READY');
    localStorage.setItem('kota_area_name', area.name);
    localStorage.setItem('kota_user_lat', String(area.lat));
    localStorage.setItem('kota_user_lng', String(area.lng));
    localStorage.setItem('kota_gps_status', 'READY');
  }

  setGpsStatus(status: GpsStatus): void {
    this.gpsStatus.set(status);
    localStorage.setItem('kota_gps_status', status);
  }

  detectLiveGps(): Promise<{ status: GpsStatus; inKota: boolean }> {
    return new Promise((resolve) => {
      if (typeof navigator === 'undefined' || !navigator.geolocation) {
        this.setGpsStatus('UNAVAILABLE');
        resolve({ status: 'UNAVAILABLE', inKota: false });
        return;
      }
      navigator.geolocation.getCurrentPosition(
        (pos) => {
          const { latitude, longitude } = pos.coords;
          const inKota = latitude > 24.9 && latitude < 25.4 && longitude > 75.6 && longitude < 76.1;
          this.setGpsStatus('READY');
          if (inKota) {
            this.setArea({ name: 'Live GPS, Kota', lat: latitude, lng: longitude });
          }
          resolve({ status: 'READY', inKota });
        },
        (err) => {
          if (err.code === err.PERMISSION_DENIED) {
            this.setGpsStatus('DENIED');
            resolve({ status: 'DENIED', inKota: false });
          } else {
            this.setGpsStatus('UNAVAILABLE');
            resolve({ status: 'UNAVAILABLE', inKota: false });
          }
        },
        { enableHighAccuracy: true, timeout: 6000, maximumAge: 15000 }
      );
    });
  }

  async requestNotificationPermission(): Promise<'granted' | 'denied' | 'default'> {
    if (typeof Notification === 'undefined') return 'default';
    try {
      const res = await Notification.requestPermission();
      this.notificationPerm.set(res);
      return res;
    } catch {
      return this.notificationPerm();
    }
  }

  addRecentStop(stop: { id: string; name_en: string; name_hi: string; area: string }): void {
    const next = [
      { id: stop.id, nameEn: stop.name_en, nameHi: stop.name_hi, area: stop.area },
      ...this.recentStopSearches().filter((s) => s.id !== stop.id),
    ].slice(0, 6);
    this.recentStopSearches.set(next);
    localStorage.setItem('kota_recent_stops', JSON.stringify(next));
  }

  addRecentBusSearch(query: string): void {
    const clean = query.trim();
    if (!clean) return;
    const next = [clean, ...this.recentBusSearches().filter((x) => x.toLowerCase() !== clean.toLowerCase())].slice(0, 6);
    this.recentBusSearches.set(next);
    localStorage.setItem('kota_recent_buses', JSON.stringify(next));
  }

  recordJourneySearch(fromStopId: string, fromName: string, toStopId: string, toName: string): void {
    if (!fromStopId || !toStopId || fromStopId === toStopId) return;
    const list = [...this.frequentJourneys()];
    const idx = list.findIndex((j) => j.fromStopId === fromStopId && j.toStopId === toStopId);
    const now = new Date().toISOString();
    if (idx >= 0) {
      list[idx] = { ...list[idx], count: list[idx].count + 1, lastUsedAt: now };
    } else {
      list.unshift({ fromStopId, fromName, toStopId, toName, count: 1, lastUsedAt: now });
    }
    const sorted = list.sort((a, b) => b.count - a.count).slice(0, 6);
    this.frequentJourneys.set(sorted);
    localStorage.setItem('kota_frequent_journeys', JSON.stringify(sorted));
  }

  updateNotifPref(key: keyof NotificationPrefs, value: boolean): void {
    const next = { ...this.notifPrefs(), [key]: value };
    this.notifPrefs.set(next);
    localStorage.setItem('kota_notif_prefs', JSON.stringify(next));
  }

  markNotifsRead(ids: string[]): void {
    const merged = Array.from(new Set([...this.readNotifIds(), ...ids]));
    this.readNotifIds.set(merged);
    localStorage.setItem('kota_read_notifs', JSON.stringify(merged));
  }

  setSimulatedOffline(offline: boolean): void {
    this.simulatedOffline.set(offline);
  }
}
