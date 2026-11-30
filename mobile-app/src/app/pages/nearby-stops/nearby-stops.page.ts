import { ChangeDetectionStrategy, Component, OnInit, computed, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { Router } from '@angular/router';
import { IonContent, IonIcon } from '@ionic/angular/standalone';
import { addIcons } from 'ionicons';
import {
  arrowBackOutline,
  mapOutline,
  listOutline,
  locateOutline,
  walkOutline,
  busOutline,
  chevronForwardOutline,
} from 'ionicons/icons';
import { ApiService } from '../../core/api.service';
import { LangService } from '../../core/lang.service';
import { AppStateService } from '../../core/app-state.service';
import { KotaStop } from '../../core/models';
import { KotaBrandHeaderComponent } from '../../shared/kota-brand-header.component';
import { KotaMapComponent, MapStopPin } from '../../shared/kota-map.component';
import { StateFeedbackComponent } from '../../shared/state-feedback.component';

@Component({
  selector: 'app-nearby-stops',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [CommonModule, IonContent, IonIcon, KotaBrandHeaderComponent, KotaMapComponent, StateFeedbackComponent],
  styles: [`
    .wrap { padding: 12px 16px 32px; background: var(--kb-canvas); min-height: calc(100% - 62px); }
    .sub-nav { display: flex; align-items: center; justify-content: space-between; margin-bottom: 12px; gap: 8px; }
    .back-btn { background: transparent; border: none; min-height: 44px; display: inline-flex; align-items: center; gap: 8px; cursor: pointer; padding: 0; }
    .back-btn h1 { margin: 0; font-size: 18px; font-weight: 800; color: var(--kb-ink); }
    .gps-btn {
      width: 42px;
      height: 42px;
      border-radius: 12px;
      border: 1px solid var(--kb-border);
      background: var(--kb-surface);
      color: var(--kb-brand);
      font-size: 20px;
      display: flex;
      align-items: center;
      justify-content: center;
      cursor: pointer;
    }

    .seg-bar {
      display: grid;
      grid-template-columns: 1fr 1fr;
      gap: 6px;
      background: #e7f0ec;
      padding: 4px;
      border-radius: 14px;
      margin-bottom: 14px;
    }
    .seg-btn {
      min-height: 42px;
      border: none;
      border-radius: 10px;
      background: transparent;
      color: var(--kb-muted);
      font-size: 13px;
      font-weight: 800;
      display: inline-flex;
      align-items: center;
      justify-content: center;
      gap: 6px;
      cursor: pointer;
    }
    .seg-btn.active { background: #ffffff; color: var(--kb-brand-hover); box-shadow: var(--kb-shadow-sm); }

    .stop-card {
      background: var(--kb-surface);
      border: 1px solid var(--kb-border);
      border-radius: 16px;
      padding: 14px;
      margin-bottom: 12px;
      box-shadow: var(--kb-shadow-sm);
    }
    .stop-top {
      width: 100%;
      background: transparent;
      border: none;
      padding: 0;
      display: flex;
      justify-content: space-between;
      align-items: flex-start;
      gap: 10px;
      text-align: left;
      cursor: pointer;
    }
    .bus-row {
      margin-top: 10px;
      padding-top: 10px;
      border-top: 1px solid #edf3f0;
      display: flex;
      flex-direction: column;
      gap: 6px;
    }
    .next-bus-btn {
      width: 100%;
      min-height: 44px;
      background: #f4f8f6;
      border: 1px solid var(--kb-border);
      border-radius: 11px;
      padding: 8px 10px;
      display: flex;
      justify-content: space-between;
      align-items: center;
      cursor: pointer;
      text-align: left;
    }
  `],
  template: `
    <ion-content>
      <app-kota-brand-header></app-kota-brand-header>

      <main class="wrap">
        <div class="sub-nav">
          <button type="button" class="back-btn pressable" (click)="goBack()" aria-label="Back to home">
            <ion-icon name="arrow-back-outline" style="font-size:22px; color:var(--kb-ink);" aria-hidden="true"></ion-icon>
            <h1>{{ lang.t('Nearby Bus Stops', 'नज़दीकी बस स्टॉप') }}</h1>
          </button>
          <button type="button" class="gps-btn pressable" (click)="refreshGps()" aria-label="Refresh GPS location">
            <ion-icon name="locate-outline" aria-hidden="true"></ion-icon>
          </button>
        </div>

        @if (appState.gpsStatus() === 'DENIED') {
          <app-state-feedback
            type="permission-denied"
            [compact]="true"
            [primaryLabel]="lang.t('Permissions', 'अनुमतियाँ')"
            (primaryAction)="openPermissions()">
          </app-state-feedback>
        } @else if (appState.gpsStatus() === 'UNAVAILABLE') {
          <app-state-feedback
            type="gps-unavailable"
            [compact]="true"
            [primaryLabel]="lang.t('Retry GPS', 'पुनः प्रयास')"
            (primaryAction)="refreshGps()">
          </app-state-feedback>
        }

        <div class="seg-bar" role="tablist" aria-label="View mode">
          <button type="button" class="seg-btn" [class.active]="viewMode() === 'list'" (click)="viewMode.set('list')">
            <ion-icon name="list-outline" aria-hidden="true"></ion-icon>
            <span>{{ lang.t('List View', 'सूची व्यू') }} ({{ stops().length }})</span>
          </button>
          <button type="button" class="seg-btn" [class.active]="viewMode() === 'map'" (click)="viewMode.set('map')">
            <ion-icon name="map-outline" aria-hidden="true"></ion-icon>
            <span>{{ lang.t('Map View', 'मैप व्यू') }}</span>
          </button>
        </div>

        @if (viewMode() === 'map') {
          <app-kota-map
            [height]="340"
            [centerLat]="appState.userLat()"
            [centerLng]="appState.userLng()"
            [zoom]="13"
            [userLocation]="{ lat: appState.userLat(), lng: appState.userLng() }"
            [stops]="mapStops()"
            (stopClick)="openStop($event)">
          </app-kota-map>
          <p style="font-size:12px; color:var(--kb-muted); text-align:center; margin:10px 0 14px;">
            {{ lang.t('Tap any green stop pin on the map to view arriving buses.', 'आने वाली बसें देखने के लिए किसी भी स्टॉप पिन पर टैप करें।') }}
          </p>
        }

        @if (loading()) {
          <div style="display:flex; flex-direction:column; gap:10px;">
            <div class="kb-skeleton" style="height:104px;"></div>
            <div class="kb-skeleton" style="height:104px;"></div>
          </div>
        } @else {
          @for (s of stops(); track s.id) {
            <div class="stop-card">
              <button type="button" class="stop-top pressable" (click)="openStop(s.id)">
                <div style="min-width:0;">
                  <div style="font-size:15px; font-weight:800; color:var(--kb-ink);">
                    {{ lang.t(s.name_en, s.name_hi) }}
                  </div>
                  <div style="font-size:12px; color:var(--kb-muted); margin-top:2px;">
                    {{ s.area }} • {{ s.code }}
                  </div>
                </div>
                <div class="tabular" style="text-align:right; flex-shrink:0;">
                  <span class="kb-pill kb-pill-mint">
                    <ion-icon name="walk-outline" aria-hidden="true"></ion-icon>
                    {{ ((s.distanceM || 250) / 1000).toFixed(1) }} km • {{ s.walkMin || 4 }}m
                  </span>
                </div>
              </button>

              @if (s.incomingBuses?.length) {
                <div class="bus-row">
                  @for (b of s.incomingBuses!.slice(0, 2); track b.tripId) {
                    <button type="button" class="next-bus-btn pressable" (click)="openBus(b.tripId)">
                      <div style="display:flex; align-items:center; gap:8px; min-width:0;">
                        <span class="kb-pill kb-pill-mint" style="padding:3px 8px;">Bus {{ b.busNumber }}</span>
                        <span style="font-size:12px; font-weight:700; color:var(--kb-ink); white-space:nowrap; overflow:hidden; text-overflow:ellipsis;">
                          {{ b.routeNameEn }}
                        </span>
                      </div>
                      <span class="tabular" style="font-size:13px; font-weight:800; color:var(--kb-amber-text); flex-shrink:0;">
                        {{ b.etaMinutes === 0 ? 'Now' : b.etaMinutes + ' min' }}
                      </span>
                    </button>
                  }
                </div>
              } @else {
                <div style="font-size:12px; color:var(--kb-muted); margin-top:8px;">
                  {{ lang.t('Tap to see all serving routes & scheduled timetable.', 'सभी रूट और समय-सारणी देखने के लिए टैप करें।') }}
                </div>
              }
            </div>
          }
        }
      </main>
    </ion-content>
  `,
})
export class NearbyStopsPage implements OnInit {
  private api = inject(ApiService);
  private router = inject(Router);
  lang = inject(LangService);
  appState = inject(AppStateService);

  viewMode = signal<'list' | 'map'>('list');
  loading = signal(true);
  stops = signal<KotaStop[]>([]);

  mapStops = computed<MapStopPin[]>(() =>
    this.stops().map((s) => ({
      stopId: s.id,
      name: s.name_en,
      lat: s.lat,
      lng: s.lng,
      isMajor: Boolean(s.is_major_hub),
    }))
  );

  constructor() {
    addIcons({ arrowBackOutline, mapOutline, listOutline, locateOutline, walkOutline, busOutline, chevronForwardOutline });
  }

  ngOnInit(): void {
    this.load();
  }

  load(): void {
    this.loading.set(true);
    this.api.getNearbyStops(this.appState.userLat(), this.appState.userLng(), 6000).subscribe({
      next: (list) => {
        this.stops.set(list);
        this.loading.set(false);
      },
      error: () => this.loading.set(false),
    });
  }

  async refreshGps(): Promise<void> {
    await this.appState.detectLiveGps();
    this.load();
  }

  goBack(): void {
    this.router.navigate(['/tabs/home']);
  }

  openStop(stopId: string): void {
    this.router.navigate(['/stop', stopId]);
  }

  openBus(tripId: string): void {
    this.router.navigate(['/bus', tripId]);
  }

  openPermissions(): void {
    this.router.navigate(['/permissions']);
  }
}
