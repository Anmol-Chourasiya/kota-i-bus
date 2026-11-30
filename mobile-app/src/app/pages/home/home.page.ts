import { ChangeDetectionStrategy, Component, OnInit, OnDestroy, inject, signal, effect, computed } from '@angular/core';
import { Router } from '@angular/router';
import {
  IonContent,
  IonIcon,
  IonRefresher,
  IonRefresherContent,
  IonModal,
  IonHeader,
  IonToolbar,
  IonTitle,
  IonButtons,
  IonButton,
} from '@ionic/angular/standalone';
import { addIcons } from 'ionicons';
import {
  location,
  chevronDownOutline,
  locateOutline,
  searchOutline,
  gitBranchOutline,
  busOutline,
  notificationsOutline,
  starOutline,
  chevronForwardOutline,
  informationCircleOutline,
  closeOutline,
  flashOutline,
} from 'ionicons/icons';
import { ApiService } from '../../core/api.service';
import { getApiBaseUrl } from '../../core/api-config';
import { SocketService } from '../../core/socket.service';
import { LangService } from '../../core/lang.service';
import { HomePayload, LiveBusSummary } from '../../core/models';
import { KotaBrandHeaderComponent } from '../../shared/kota-brand-header.component';
import { KotaMapComponent, MapBusPin, MapStopPin } from '../../shared/kota-map.component';

const KOTA_AREAS = [
  { name: 'Talwandi', lat: 25.1489, lng: 75.8442 },
  { name: 'Indra Vihar / Allen', lat: 25.1585, lng: 75.8512 },
  { name: 'Aerodrome Circle', lat: 25.1694, lng: 75.8492 },
  { name: 'Gumanpura', lat: 25.1768, lng: 75.8468 },
  { name: 'Nayapura', lat: 25.1868, lng: 75.8435 },
  { name: 'Landmark City (Kunhadi)', lat: 25.2065, lng: 75.8295 },
  { name: 'Coral Park', lat: 25.1835, lng: 75.9155 },
  { name: 'Kota Railway Station', lat: 25.2232, lng: 75.8806 },
];

@Component({
  selector: 'app-home',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    IonContent,
    IonIcon,
    IonRefresher,
    IonRefresherContent,
    IonModal,
    IonHeader,
    IonToolbar,
    IonTitle,
    IonButtons,
    IonButton,
    KotaBrandHeaderComponent,
    KotaMapComponent,
  ],
  styles: [`
    .page-body {
      padding: 12px 16px 28px;
      background: var(--kb-canvas);
      min-height: calc(100% - 62px);
    }

    /* Location Row */
    .loc-row {
      display: flex;
      justify-content: space-between;
      align-items: center;
      margin-bottom: 10px;
      gap: 8px;
    }
    .loc-btn {
      background: transparent;
      border: none;
      padding: 4px 0;
      min-height: 44px;
      display: flex;
      align-items: center;
      gap: 8px;
      text-align: left;
      cursor: pointer;
    }
    .loc-lbl { font-size: 11px; color: var(--kb-muted); font-weight: 600; line-height: 1.15; }
    .loc-val {
      font-size: 16px;
      font-weight: 800;
      color: var(--kb-ink);
      display: inline-flex;
      align-items: center;
      gap: 4px;
    }
    .gps-circle-btn {
      width: 44px;
      height: 44px;
      border-radius: 50%;
      background: var(--kb-surface);
      border: 1px solid var(--kb-border);
      display: flex;
      align-items: center;
      justify-content: center;
      color: var(--kb-brand);
      font-size: 20px;
      cursor: pointer;
      box-shadow: var(--kb-shadow-sm);
      flex-shrink: 0;
    }

    /* Clean Emerald-Outlined Search Pill (min 48px touch target) */
    .search-pill {
      width: 100%;
      min-height: 48px;
      background: var(--kb-surface);
      border: 1.6px solid var(--kb-brand);
      border-radius: 14px;
      padding: 11px 14px;
      display: flex;
      align-items: center;
      gap: 10px;
      color: var(--kb-muted);
      font-size: 15px;
      font-weight: 600;
      margin-bottom: 12px;
      cursor: pointer;
      text-align: left;
      box-shadow: 0 2px 8px rgba(0, 117, 84, 0.08);
    }

    /* 4-Tile Quick Action Grid (min 64px height, 8px spacing) */
    .action-grid {
      display: grid;
      grid-template-columns: repeat(4, 1fr);
      gap: 8px;
      margin: 12px 0 16px;
    }
    .action-tile {
      background: var(--kb-surface);
      border: 1px solid var(--kb-border);
      border-radius: 14px;
      padding: 11px 4px;
      min-height: 68px;
      display: flex;
      flex-direction: column;
      align-items: center;
      justify-content: center;
      gap: 6px;
      cursor: pointer;
      text-align: center;
      box-shadow: var(--kb-shadow-sm);
    }
    .action-tile.featured {
      background: var(--kb-mint);
      border-color: var(--kb-mint-border);
    }
    .action-tile ion-icon { font-size: 20px; color: var(--kb-brand-hover); }
    .action-tile span { font-size: 11px; font-weight: 700; color: var(--kb-ink); line-height: 1.2; }

    /* Section Header */
    .sec-head {
      display: flex;
      justify-content: space-between;
      align-items: center;
      margin: 14px 2px 8px;
    }
    .sec-title {
      display: inline-flex;
      align-items: center;
      gap: 7px;
      font-size: 15px;
      font-weight: 800;
      color: var(--kb-ink);
      margin: 0;
    }
    .sec-sub { font-size: 12px; font-weight: 500; color: var(--kb-muted); }
    .view-all-btn {
      background: transparent;
      border: none;
      padding: 6px 4px;
      font-size: 12px;
      font-weight: 700;
      color: var(--kb-brand);
      cursor: pointer;
    }

    /* Clean Rounded List Card */
    .list-card {
      background: var(--kb-surface);
      border: 1px solid var(--kb-border);
      border-radius: 16px;
      overflow: hidden;
      box-shadow: var(--kb-shadow-sm);
    }
    .list-row {
      width: 100%;
      background: transparent;
      border: none;
      border-bottom: 1px solid #edf3f0;
      display: flex;
      align-items: center;
      justify-content: space-between;
      padding: 12px 13px;
      min-height: 52px;
      cursor: pointer;
      gap: 10px;
      text-align: left;
    }
    .list-row:last-child { border-bottom: none; }
    .row-left { display: flex; align-items: center; gap: 10px; min-width: 0; flex: 1; }
    .stop-ico {
      width: 30px;
      height: 30px;
      border-radius: 9px;
      background: var(--kb-mint);
      color: var(--kb-brand);
      display: flex;
      align-items: center;
      justify-content: center;
      font-size: 16px;
      flex-shrink: 0;
    }
    .bus-ico {
      width: 30px;
      height: 30px;
      border-radius: 9px;
      background: #fef3c7;
      color: var(--kb-amber-text);
      display: flex;
      align-items: center;
      justify-content: center;
      font-size: 16px;
      flex-shrink: 0;
    }
    .row-name { font-size: 14px; font-weight: 700; color: var(--kb-ink); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
    .row-route { font-size: 12px; color: var(--kb-muted); margin-left: 6px; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
    .dist-right { display: inline-flex; align-items: center; gap: 6px; font-size: 13px; color: var(--kb-muted); font-weight: 600; flex-shrink: 0; }
    .eta-pill {
      background: var(--kb-mint);
      color: var(--kb-brand-hover);
      font-weight: 800;
      font-size: 12px;
      padding: 5px 10px;
      border-radius: 999px;
      flex-shrink: 0;
    }

    .alert-inline {
      background: #fffbeb;
      border: 1px solid #fde68a;
      border-radius: 12px;
      padding: 9px 12px;
      font-size: 12px;
      color: #92400e;
      margin-bottom: 10px;
      display: flex;
      align-items: flex-start;
      gap: 8px;
    }
    .area-item {
      width: 100%;
      min-height: 48px;
      background: transparent;
      border: none;
      border-bottom: 1px solid #edf3f0;
      padding: 12px 10px;
      display: flex;
      align-items: center;
      gap: 10px;
      font-weight: 700;
      font-size: 15px;
      color: var(--kb-ink);
      text-align: left;
      cursor: pointer;
    }
  `],
  template: `
    <ion-content [fullscreen]="true">
      <ion-refresher slot="fixed" (ionRefresh)="refresh($event)">
        <ion-refresher-content></ion-refresher-content>
      </ion-refresher>

      <app-kota-brand-header></app-kota-brand-header>

      <main class="page-body">
        <!-- Your Location Row -->
        <div class="loc-row">
          <button type="button" class="loc-btn pressable" (click)="areaPickerOpen.set(true)">
            <ion-icon name="location" style="font-size:24px; color:var(--kb-brand);" aria-hidden="true"></ion-icon>
            <div>
              <div class="loc-lbl">{{ lang.t('Your Location', 'आपकी लोकेशन') }}</div>
              <div class="loc-val">
                <span>{{ currentArea() }}</span>
                <ion-icon name="chevron-down-outline" style="font-size:16px; color:var(--kb-muted);" aria-hidden="true"></ion-icon>
              </div>
            </div>
          </button>

          <button type="button" class="gps-circle-btn pressable" (click)="locateMe()" aria-label="Detect live GPS location">
            <ion-icon name="locate-outline" aria-hidden="true"></ion-icon>
          </button>
        </div>

        <!-- Emerald-Outlined Search Box -->
        <button type="button" class="search-pill pressable" (click)="openSearch()">
          <ion-icon name="search-outline" style="font-size:20px; color:var(--kb-brand);" aria-hidden="true"></ion-icon>
          <span>{{ lang.t('Where do you want to go?', 'आपको कहाँ जाना है?') }}</span>
        </button>

        <!-- Active Service Alert -->
        @for (a of (homeData()?.alerts || []).slice(0, 1); track a.id) {
          <div class="alert-inline" role="status">
            <ion-icon name="flash-outline" style="font-size:17px; color:#b45309; flex-shrink:0; margin-top:1px;" aria-hidden="true"></ion-icon>
            <div>
              <strong>{{ lang.t(a.title_en, a.title_hi) }}:</strong> {{ lang.t(a.message_en, a.message_hi) }}
            </div>
          </div>
        }

        <!-- Live Google Maps / Fallback Kota Map -->
        <app-kota-map
          [height]="215"
          [centerLat]="25.174"
          [centerLng]="75.854"
          [zoom]="12"
          [userLocation]="{ lat: userLat(), lng: userLng() }"
          [polylines]="mapPolylines()"
          [stops]="mapStops()"
          [buses]="mapBuses()"
          (busClick)="openTrack($event)"
          (stopClick)="openStopBoard($event)">
        </app-kota-map>

        <!-- 4-Column Quick Action Grid -->
        <div class="action-grid" role="navigation" aria-label="Quick transit actions">
          <button type="button" class="action-tile featured pressable" (click)="openSearch()">
            <ion-icon name="git-branch-outline" aria-hidden="true"></ion-icon>
            <span>{{ lang.t('Plan Journey', 'यात्रा प्लान') }}</span>
          </button>
          <button type="button" class="action-tile pressable" (click)="scrollToBuses()">
            <ion-icon name="bus-outline" aria-hidden="true"></ion-icon>
            <span>{{ lang.t('Live Buses', 'लाइव बसें') }}</span>
          </button>
          <button type="button" class="action-tile pressable" (click)="openSaved()">
            <ion-icon name="notifications-outline" aria-hidden="true"></ion-icon>
            <span>{{ lang.t('Arrival Alerts', 'अलर्ट्स') }}</span>
          </button>
          <button type="button" class="action-tile pressable" (click)="openSaved()">
            <ion-icon name="star-outline" aria-hidden="true"></ion-icon>
            <span>{{ lang.t('Favourites', 'पसंदीदा') }}</span>
          </button>
        </div>

        <!-- Nearby Bus Stops -->
        <div class="sec-head">
          <h2 class="sec-title">
            <ion-icon name="location" style="color:var(--kb-brand);" aria-hidden="true"></ion-icon>
            <span>{{ lang.t('Nearby Bus Stops', 'नज़दीकी बस स्टॉप') }}</span>
          </h2>
          <button type="button" class="view-all-btn" (click)="toggleShowAllStops()">
            {{ showAllStops() ? lang.t('Show Less', 'कम देखें') : lang.t('View All', 'सभी देखें') }}
          </button>
        </div>

        <div class="list-card">
          @if (loading() && !homeData()) {
            <div style="padding:12px; display:flex; flex-direction:column; gap:10px;">
              <div class="kb-skeleton" style="height:36px;"></div>
              <div class="kb-skeleton" style="height:36px;"></div>
              <div class="kb-skeleton" style="height:36px;"></div>
            </div>
          } @else {
            @for (stop of visibleStops(); track stop.id) {
              <button type="button" class="list-row pressable" (click)="openStopBoard(stop.id)">
                <div class="row-left">
                  <div class="stop-ico" aria-hidden="true"><ion-icon name="bus-outline"></ion-icon></div>
                  <span class="row-name">{{ lang.t(stop.name_en, stop.name_hi) }}</span>
                </div>
                <div class="dist-right tabular">
                  <span>~ {{ formatKm(stop.distanceM || 300) }}</span>
                  <ion-icon name="chevron-forward-outline" style="color:#94a3b8;" aria-hidden="true"></ion-icon>
                </div>
              </button>
            }
          }
        </div>

        <!-- Available Buses -->
        <div class="sec-head" id="available-buses-sec">
          <h2 class="sec-title">
            <ion-icon name="bus-outline" style="color:var(--kb-brand);" aria-hidden="true"></ion-icon>
            <span>{{ lang.t('Available Buses', 'उपलब्ध बसें') }}</span>
            <span class="sec-sub">{{ lang.t('(from nearby stops)', '(नज़दीकी स्टॉप से)') }}</span>
          </h2>
        </div>

        <div class="list-card" aria-live="polite">
          @if (loading() && !liveBuses().length) {
            <div style="padding:12px; display:flex; flex-direction:column; gap:10px;">
              <div class="kb-skeleton" style="height:38px;"></div>
              <div class="kb-skeleton" style="height:38px;"></div>
            </div>
          } @else {
            @for (b of liveBuses(); track b.tripId) {
              <button type="button" class="list-row pressable" (click)="openTrack(b.tripId)">
                <div class="row-left">
                  <div class="bus-ico" aria-hidden="true"><ion-icon name="bus-outline"></ion-icon></div>
                  <div style="display:flex; align-items:baseline; min-width:0;">
                    <span class="row-name" style="flex-shrink:0;">Bus {{ b.busNumber }}</span>
                    <span class="row-route">{{ b.routeNameEn.replace('→', '–') }}</span>
                  </div>
                </div>
                <span class="eta-pill tabular">
                  {{ (b.nextStop?.etaMinutes ?? 4) === 0 ? 'Now' : (b.nextStop?.etaMinutes ?? 4) + ' min' }}
                </span>
              </button>
            }
          }
        </div>

        <!-- Sample Concept Note -->
        <div class="disclaimer-box">
          <ion-icon name="information-circle-outline" style="font-size:18px; color:var(--kb-muted); flex-shrink:0;" aria-hidden="true"></ion-icon>
          <span>
            <strong>Note:</strong> Route names, buses, and times are sample UI data for the Kota Live Bus Tracker POC only, not verified official Kota service.
          </span>
        </div>
      </main>

      <!-- Kota Area Switcher Modal -->
      <ion-modal [isOpen]="areaPickerOpen()" (didDismiss)="areaPickerOpen.set(false)">
        <ng-template>
          <ion-header>
            <ion-toolbar>
              <ion-title style="font-weight:800;">Select Your Kota Area</ion-title>
              <ion-buttons slot="end">
                <ion-button (click)="areaPickerOpen.set(false)" aria-label="Close area picker">
                  <ion-icon name="close-outline" aria-hidden="true"></ion-icon>
                </ion-button>
              </ion-buttons>
            </ion-toolbar>
          </ion-header>
          <ion-content class="ion-padding">
            @for (a of kotaAreas; track a.name) {
              <button type="button" class="area-item pressable" (click)="selectArea(a)">
                <ion-icon name="location" style="color:var(--kb-brand);" aria-hidden="true"></ion-icon>
                <span>{{ a.name }}, Kota</span>
              </button>
            }
          </ion-content>
        </ng-template>
      </ion-modal>
    </ion-content>
  `,
})
export class HomePage implements OnInit, OnDestroy {
  private api = inject(ApiService);
  socket = inject(SocketService);
  lang = inject(LangService);
  private router = inject(Router);

  kotaAreas = KOTA_AREAS;
  areaPickerOpen = signal(false);
  loading = signal(true);

  homeData = signal<HomePayload | null>(null);
  currentArea = signal('Talwandi');
  userLat = signal(25.1489);
  userLng = signal(75.8442);
  liveBuses = signal<LiveBusSummary[]>([]);
  showAllStops = signal(false);
  routePolylines = signal<Array<{ coords: [number, number][]; color?: string }>>([]);

  visibleStops = computed(() => {
    const stops = this.homeData()?.nearbyStops || [];
    return this.showAllStops() ? stops : stops.slice(0, 3);
  });

  mapPolylines = computed(() => this.routePolylines());

  mapStops = computed<MapStopPin[]>(() =>
    (this.homeData()?.nearbyStops || []).slice(0, 6).map((s) => ({
      stopId: s.id,
      name: s.name_en,
      lat: s.lat,
      lng: s.lng,
      isMajor: Boolean(s.is_major_hub),
      isDestination: s.id === 'stp_railway_stn',
    }))
  );

  mapBuses = computed<MapBusPin[]>(() =>
    this.liveBuses().slice(0, 4).map((b, idx) => ({
      tripId: b.tripId,
      busNumber: b.busNumber,
      lat: b.lat,
      lng: b.lng,
      subtitle: `${Math.max(1, b.nextStop?.etaMinutes ?? 4)} min`,
      highlight: idx === 0 || b.busNumber === '101',
      color: b.routeColor,
    }))
  );

  constructor() {
    addIcons({
      location,
      chevronDownOutline,
      locateOutline,
      searchOutline,
      gitBranchOutline,
      busOutline,
      notificationsOutline,
      starOutline,
      chevronForwardOutline,
      informationCircleOutline,
      closeOutline,
      flashOutline,
    });

    effect(() => {
      const radar = this.socket.radarBuses();
      if (radar.length > 0) {
        this.liveBuses.set(radar);
      }
    });
  }

  ngOnInit(): void {
    this.loadHome();
    this.loadRoutesPreview();
    this.socket.subscribeRadar();
  }

  ngOnDestroy(): void {
    this.socket.unsubscribeRadar();
  }

  formatKm(meters: number): string {
    return `${Math.max(0.1, meters / 1000).toFixed(1)} km`;
  }

  loadHome(done?: () => void): void {
    this.api.getHome(this.userLat(), this.userLng()).subscribe({
      next: (data) => {
        this.homeData.set(data);
        if (this.liveBuses().length === 0) this.liveBuses.set(data.activeBuses);
        this.loading.set(false);
        done?.();
      },
      error: () => {
        this.loading.set(false);
        done?.();
      },
    });
  }

  private loadRoutesPreview(): void {
    fetch(`${getApiBaseUrl()}/api/passenger/routes`)
      .then((r) => r.json())
      .then((res) => {
        const upRoutes = (res.data || []).filter((r: any) => r.direction === 'UP');
        this.routePolylines.set(upRoutes.map((r: any) => ({ coords: r.polyline, color: '#34d399' })));
      })
      .catch(() => {});
  }

  refresh(ev: any): void {
    this.loadHome(() => ev.target.complete());
  }

  selectArea(area: { name: string; lat: number; lng: number }): void {
    this.currentArea.set(area.name);
    this.userLat.set(area.lat);
    this.userLng.set(area.lng);
    this.areaPickerOpen.set(false);
    this.loadHome();
  }

  locateMe(): void {
    if (!navigator.geolocation) return;
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const { latitude, longitude } = pos.coords;
        const inKota = latitude > 24.9 && latitude < 25.4 && longitude > 75.6 && longitude < 76.1;
        if (inKota) {
          this.userLat.set(latitude);
          this.userLng.set(longitude);
          this.currentArea.set('Live GPS, Kota');
          this.loadHome();
        }
      },
      () => {}
    );
  }

  toggleShowAllStops(): void {
    this.showAllStops.update((v) => !v);
  }

  scrollToBuses(): void {
    document.getElementById('available-buses-sec')?.scrollIntoView({ behavior: 'smooth' });
  }

  openSearch(): void {
    this.router.navigate(['/tabs/search']);
  }

  openSaved(): void {
    this.router.navigate(['/tabs/favorites']);
  }

  openTrack(tripId: string): void {
    this.router.navigate(['/track', tripId]);
  }

  openStopBoard(stopId: string): void {
    this.router.navigate(['/stop', stopId]);
  }
}
