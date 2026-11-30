import { ChangeDetectionStrategy, Component, OnDestroy, OnInit, computed, effect, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router } from '@angular/router';
import { IonContent, IonIcon } from '@ionic/angular/standalone';
import { addIcons } from 'ionicons';
import {
  arrowBackOutline,
  searchOutline,
  busOutline,
  batteryChargingOutline,
  speedometerOutline,
  locationOutline,
  navigateOutline,
  calendarOutline,
  closeOutline,
  refreshOutline,
} from 'ionicons/icons';
import { ApiService } from '../../core/api.service';
import { SocketService } from '../../core/socket.service';
import { LangService } from '../../core/lang.service';
import { AppStateService } from '../../core/app-state.service';
import { FleetBus, VehicleState } from '../../core/models';
import { KotaMapComponent, MapBusPin } from '../../shared/kota-map.component';

type FleetFilter = 'ALL' | VehicleState;

@Component({
  selector: 'app-fleet-map',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [CommonModule, FormsModule, IonContent, IonIcon, KotaMapComponent],
  styles: [`
    .shell {
      display: flex;
      flex-direction: column;
      height: 100%;
      background: var(--kb-canvas);
    }
    .top-header {
      background: var(--kb-surface);
      padding: calc(10px + env(safe-area-inset-top, 0px)) 14px 10px;
      border-bottom: 1px solid var(--kb-border);
      z-index: 10;
    }
    .head-row {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 8px;
      margin-bottom: 8px;
    }
    .back-btn {
      background: transparent;
      border: none;
      min-height: 40px;
      display: inline-flex;
      align-items: center;
      gap: 8px;
      padding: 0;
      cursor: pointer;
    }
    .back-btn h1 { margin: 0; font-size: 16px; font-weight: 800; color: var(--kb-ink); }
    .search-mini {
      width: 100%;
      min-height: 40px;
      padding: 8px 12px;
      border-radius: 11px;
      border: 1px solid var(--kb-border);
      background: #f4f8f6;
      font-size: 13px;
      font-weight: 600;
      margin-bottom: 8px;
      box-sizing: border-box;
    }
    .status-strip {
      display: flex;
      gap: 6px;
      overflow-x: auto;
      scrollbar-width: none;
    }
    .status-strip::-webkit-scrollbar { display: none; }
    .st-chip {
      min-height: 34px;
      padding: 4px 10px;
      border-radius: 999px;
      border: 1px solid var(--kb-border);
      background: var(--kb-surface);
      color: var(--kb-ink);
      font-size: 11px;
      font-weight: 800;
      display: inline-flex;
      align-items: center;
      gap: 5px;
      white-space: nowrap;
      cursor: pointer;
      flex-shrink: 0;
    }
    .st-chip.active-ALL { background: #0f172a; color: #ffffff; border-color: #0f172a; }
    .st-chip.active-MOVING { background: #007554; color: #ffffff; border-color: #007554; }
    .st-chip.active-IDLE { background: #d97706; color: #ffffff; border-color: #d97706; }
    .st-chip.active-CHARGING { background: #0284c7; color: #ffffff; border-color: #0284c7; }
    .st-chip.active-OFFLINE { background: #475569; color: #ffffff; border-color: #475569; }
    .dot { width: 8px; height: 8px; border-radius: 50%; display: inline-block; }

    .map-area {
      flex: 1;
      min-height: 320px;
      position: relative;
    }

    .bottom-sheet {
      background: var(--kb-surface);
      border-top: 1px solid var(--kb-border);
      border-radius: 20px 20px 0 0;
      padding: 14px 16px calc(16px + env(safe-area-inset-bottom, 0px));
      box-shadow: 0 -8px 26px rgba(15, 23, 42, 0.12);
      z-index: 20;
    }
    .bus-carousel {
      display: flex;
      gap: 8px;
      overflow-x: auto;
      padding-bottom: 4px;
      scrollbar-width: none;
    }
    .bus-carousel::-webkit-scrollbar { display: none; }
    .mini-bus-card {
      min-width: 170px;
      border: 1.5px solid var(--kb-border);
      border-radius: 14px;
      padding: 10px 12px;
      background: #f8fbfa;
      text-align: left;
      cursor: pointer;
      flex-shrink: 0;
    }
    .mini-bus-card.selected { border-color: var(--kb-brand); background: var(--kb-mint); }
    .btn-row { display: flex; gap: 8px; margin-top: 10px; }
    .btn-main {
      flex: 1;
      min-height: 44px;
      border: none;
      border-radius: 12px;
      background: var(--kb-brand);
      color: #ffffff;
      font-size: 13px;
      font-weight: 800;
      display: inline-flex;
      align-items: center;
      justify-content: center;
      gap: 6px;
      cursor: pointer;
    }
    .btn-sec {
      flex: 1;
      min-height: 44px;
      border: 1px solid var(--kb-border);
      border-radius: 12px;
      background: var(--kb-surface);
      color: var(--kb-ink);
      font-size: 13px;
      font-weight: 700;
      display: inline-flex;
      align-items: center;
      justify-content: center;
      gap: 6px;
      cursor: pointer;
    }
  `],
  template: `
    <ion-content [scrollY]="false">
      <div class="shell">
        <header class="top-header">
          <div class="head-row">
            <button type="button" class="back-btn pressable" (click)="goBack()" aria-label="Back to home">
              <ion-icon name="arrow-back-outline" style="font-size:22px; color:var(--kb-ink);" aria-hidden="true"></ion-icon>
              <h1>{{ lang.t('Kota Live Bus GPS Map', 'कोटा लाइव बस जीपीएस मैप') }}</h1>
            </button>
            <button type="button" class="st-chip pressable" (click)="reload()" aria-label="Refresh fleet telemetry">
              <ion-icon name="refresh-outline" aria-hidden="true"></ion-icon>
              <span>Live</span>
            </button>
          </div>

          <input
            class="search-mini"
            type="search"
            [ngModel]="query()"
            (ngModelChange)="query.set($event)"
            [placeholder]="lang.t('Filter by bus number, reg no, or area...', 'बस नंबर, रजिस्ट्रेशन या क्षेत्र से खोजें...')"
            aria-label="Filter fleet buses"
          />

          <div class="status-strip tabular" role="tablist" aria-label="Fleet status filters">
            <button type="button" class="st-chip" [class.active-ALL]="filter() === 'ALL'" (click)="filter.set('ALL')">
              {{ lang.t('All', 'सभी') }} ({{ counts().total }})
            </button>
            <button type="button" class="st-chip" [class.active-MOVING]="filter() === 'MOVING'" (click)="filter.set('MOVING')">
              <span class="dot" style="background:#10b981;"></span>
              {{ lang.t('Moving', 'चलती') }} ({{ counts().moving }})
            </button>
            <button type="button" class="st-chip" [class.active-IDLE]="filter() === 'IDLE'" (click)="filter.set('IDLE')">
              <span class="dot" style="background:#f59e0b;"></span>
              {{ lang.t('Idle', 'रुकी') }} ({{ counts().idle }})
            </button>
            <button type="button" class="st-chip" [class.active-CHARGING]="filter() === 'CHARGING'" (click)="filter.set('CHARGING')">
              <span class="dot" style="background:#0284c7;"></span>
              {{ lang.t('Charging', 'चार्जिंग') }} ({{ counts().charging }})
            </button>
            <button type="button" class="st-chip" [class.active-OFFLINE]="filter() === 'OFFLINE'" (click)="filter.set('OFFLINE')">
              <span class="dot" style="background:#64748b;"></span>
              {{ lang.t('Offline', 'ऑफलाइन') }} ({{ counts().offline }})
            </button>
          </div>
        </header>

        <div class="map-area">
          <app-kota-map
            heightCss="100%"
            [flat]="true"
            [centerLat]="selectedBus()?.lat || 25.174"
            [centerLng]="selectedBus()?.lng || 75.854"
            [zoom]="12"
            [userLocation]="{ lat: appState.userLat(), lng: appState.userLng() }"
            [buses]="mapPins()"
            (busClick)="selectBusByKey($event)">
          </app-kota-map>
        </div>

        <section class="bottom-sheet" aria-live="polite">
          @if (selectedBus(); as sb) {
            <div style="display:flex; justify-content:space-between; align-items:flex-start; gap:10px;">
              <div style="min-width:0;">
                <div style="display:flex; align-items:center; gap:7px; flex-wrap:wrap;">
                  <strong style="font-size:17px; color:var(--kb-ink);">Bus {{ sb.busNumber }}</strong>
                  <span class="kb-pill" [ngClass]="'kb-pill-state-' + sb.vehicleState">{{ sb.vehicleState }}</span>
                  <span style="font-size:11px; color:var(--kb-muted); font-weight:700;">{{ sb.regNo }}</span>
                </div>
                <div style="font-size:13px; font-weight:700; color:var(--kb-ink); margin-top:4px;">
                  {{ sb.routeNameEn }}
                </div>
                <div class="tabular" style="font-size:12px; color:var(--kb-muted); margin-top:3px;">
                  {{ sb.currentLocationLabel }} • {{ sb.speedKmh }} km/h • EV {{ sb.batteryPct }}%
                </div>
              </div>
              <button
                type="button"
                (click)="selectedBusId.set('')"
                style="width:36px; height:36px; border-radius:10px; border:1px solid var(--kb-border); background:#f8fafc; display:flex; align-items:center; justify-content:center; cursor:pointer;"
                aria-label="Close bus summary">
                <ion-icon name="close-outline" aria-hidden="true"></ion-icon>
              </button>
            </div>

            <div class="btn-row">
              @if (sb.tripId) {
                <button type="button" class="btn-main pressable" (click)="trackLive(sb.tripId!)">
                  <ion-icon name="navigate-outline" aria-hidden="true"></ion-icon>
                  <span>{{ lang.t('Track Live', 'लाइव ट्रैक') }}</span>
                </button>
                <button type="button" class="btn-sec pressable" (click)="openBusDetails(sb.tripId!)">
                  <span>{{ lang.t('Bus Details', 'बस विवरण') }}</span>
                </button>
              } @else if (sb.routeId) {
                <button type="button" class="btn-main pressable" (click)="openTimetable(sb.routeId!)">
                  <ion-icon name="calendar-outline" aria-hidden="true"></ion-icon>
                  <span>{{ lang.t('View Route Timetable', 'रूट समय-सारणी देखें') }}</span>
                </button>
              }
            </div>
          } @else {
            <div style="font-size:12px; font-weight:800; color:var(--kb-muted); text-transform:uppercase; margin-bottom:8px;">
              {{ lang.t('Kota Fleet Vehicles', 'कोटा बस बेड़ा') }} ({{ filtered().length }})
            </div>
            <div class="bus-carousel">
              @for (b of filtered(); track b.busId) {
                <button type="button" class="mini-bus-card pressable" (click)="selectedBusId.set(b.busId)">
                  <div style="display:flex; justify-content:space-between; align-items:center; gap:6px;">
                    <strong style="font-size:14px; color:var(--kb-ink);">Bus {{ b.busNumber }}</strong>
                    <span class="kb-pill" [ngClass]="'kb-pill-state-' + b.vehicleState" style="padding:2px 7px; font-size:9.5px;">
                      {{ b.vehicleState }}
                    </span>
                  </div>
                  <div style="font-size:11.5px; color:var(--kb-muted); margin-top:4px; white-space:nowrap; overflow:hidden; text-overflow:ellipsis;">
                    {{ b.currentLocationLabel }}
                  </div>
                  <div class="tabular" style="font-size:11px; font-weight:700; color:var(--kb-brand-hover); margin-top:4px;">
                    {{ b.speedKmh }} km/h • Battery {{ b.batteryPct }}%
                  </div>
                </button>
              }
            </div>
          }
        </section>
      </div>
    </ion-content>
  `,
})
export class FleetMapPage implements OnInit, OnDestroy {
  private api = inject(ApiService);
  private socket = inject(SocketService);
  private route = inject(ActivatedRoute);
  private router = inject(Router);
  lang = inject(LangService);
  appState = inject(AppStateService);

  fleet = signal<FleetBus[]>([]);
  filter = signal<FleetFilter>('ALL');
  query = signal('');
  selectedBusId = signal('');

  counts = computed(() => {
    const list = this.fleet();
    return {
      total: list.length,
      moving: list.filter((b) => b.vehicleState === 'MOVING').length,
      idle: list.filter((b) => b.vehicleState === 'IDLE').length,
      charging: list.filter((b) => b.vehicleState === 'CHARGING').length,
      offline: list.filter((b) => b.vehicleState === 'OFFLINE').length,
    };
  });

  filtered = computed(() => {
    const f = this.filter();
    const q = this.query().trim().toLowerCase();
    return this.fleet().filter((b) => {
      if (f !== 'ALL' && b.vehicleState !== f) return false;
      if (!q) return true;
      return (
        b.busNumber.toLowerCase().includes(q) ||
        b.regNo.toLowerCase().includes(q) ||
        b.routeNameEn.toLowerCase().includes(q) ||
        b.currentLocationLabel.toLowerCase().includes(q)
      );
    });
  });

  selectedBus = computed(() => this.fleet().find((b) => b.busId === this.selectedBusId()) || null);

  mapPins = computed<MapBusPin[]>(() =>
    this.filtered().map((b) => {
      let subtitle = `${b.speedKmh} km/h`;
      if (b.vehicleState === 'IDLE') subtitle = 'Idle';
      else if (b.vehicleState === 'CHARGING') subtitle = `Chg ${b.batteryPct}%`;
      else if (b.vehicleState === 'OFFLINE') subtitle = 'Offline';
      return {
        tripId: b.tripId || b.busId,
        busId: b.busId,
        busNumber: b.busNumber,
        lat: b.lat,
        lng: b.lng,
        subtitle,
        highlight: this.selectedBusId() === b.busId,
        vehicleState: b.vehicleState,
      };
    })
  );

  constructor() {
    addIcons({
      arrowBackOutline,
      searchOutline,
      busOutline,
      batteryChargingOutline,
      speedometerOutline,
      locationOutline,
      navigateOutline,
      calendarOutline,
      closeOutline,
      refreshOutline,
    });

    effect(() => {
      const live = this.socket.fleetBuses();
      if (live.length > 0) this.fleet.set(live);
    });
  }

  ngOnInit(): void {
    const preselect = this.route.snapshot.queryParamMap.get('busId');
    if (preselect) this.selectedBusId.set(preselect);
    this.reload();
    this.socket.subscribeRadar();
  }

  ngOnDestroy(): void {
    this.socket.unsubscribeRadar();
  }

  reload(): void {
    this.api.getFleet().subscribe({
      next: (ov) => this.fleet.set(ov.fleetBuses),
      error: () => {},
    });
  }

  selectBusByKey(key: string): void {
    const found = this.fleet().find((b) => b.tripId === key || b.busId === key || b.busNumber === key);
    if (found) this.selectedBusId.set(found.busId);
  }

  goBack(): void {
    this.router.navigate(['/tabs/home']);
  }

  trackLive(tripId: string): void {
    this.router.navigate(['/track', tripId]);
  }

  openBusDetails(tripId: string): void {
    this.router.navigate(['/bus', tripId]);
  }

  openTimetable(routeId: string): void {
    this.router.navigate(['/timetable', routeId]);
  }
}
