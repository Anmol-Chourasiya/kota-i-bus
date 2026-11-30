import { ChangeDetectionStrategy, Component, OnDestroy, OnInit, effect, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ActivatedRoute, Router } from '@angular/router';
import { IonContent, IonIcon, IonToast } from '@ionic/angular/standalone';
import { addIcons } from 'ionicons';
import {
  arrowBackOutline,
  navigateOutline,
  gitBranchOutline,
  calendarOutline,
  starOutline,
  flashOutline,
  locationOutline,
  flagOutline,
  speedometerOutline,
  batteryChargingOutline,
  peopleOutline,
  navigateCircleOutline,
} from 'ionicons/icons';
import { ApiService } from '../../core/api.service';
import { SocketService } from '../../core/socket.service';
import { LangService } from '../../core/lang.service';
import { ActiveJourneyService } from '../../core/active-journey.service';
import { LiveTripSnapshot } from '../../core/models';
import { KotaBrandHeaderComponent } from '../../shared/kota-brand-header.component';
import { ElectricBusSvgComponent } from '../../shared/electric-bus-svg.component';

@Component({
  selector: 'app-bus-details',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [CommonModule, IonContent, IonIcon, IonToast, KotaBrandHeaderComponent, ElectricBusSvgComponent],
  styles: [`
    .wrap { padding: 12px 16px 32px; background: var(--kb-canvas); min-height: calc(100% - 62px); }
    .sub-nav { display: flex; align-items: center; justify-content: space-between; margin-bottom: 12px; }
    .back-btn { background: transparent; border: none; min-height: 44px; display: inline-flex; align-items: center; gap: 8px; cursor: pointer; padding: 0; }
    .back-btn h1 { margin: 0; font-size: 18px; font-weight: 800; color: var(--kb-ink); }
    .fav-btn {
      width: 44px;
      height: 44px;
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

    .hero-card {
      background: linear-gradient(145deg, #007554 0%, #055c42 100%);
      color: #ffffff;
      border-radius: 20px;
      padding: 18px;
      margin-bottom: 14px;
      box-shadow: 0 10px 24px rgba(0, 117, 84, 0.24);
    }
    .hero-top { display: flex; align-items: center; justify-content: space-between; gap: 12px; }
    .bus-no { font-size: 24px; font-weight: 800; line-height: 1.1; }
    .reg-line { font-size: 12px; opacity: 0.88; font-weight: 600; margin-top: 3px; }
    .route-box {
      margin-top: 14px;
      padding-top: 12px;
      border-top: 1px solid rgba(255, 255, 255, 0.20);
      display: grid;
      grid-template-columns: 1fr auto 1fr;
      align-items: center;
      gap: 8px;
    }
    .ep-lbl { font-size: 10px; opacity: 0.78; text-transform: uppercase; font-weight: 700; }
    .ep-val { font-size: 13.5px; font-weight: 800; margin-top: 2px; }

    .info-card {
      background: var(--kb-surface);
      border: 1px solid var(--kb-border);
      border-radius: 16px;
      padding: 14px;
      margin-bottom: 12px;
      box-shadow: var(--kb-shadow-sm);
    }
    .info-row {
      display: flex;
      align-items: flex-start;
      gap: 11px;
      padding: 8px 0;
      border-bottom: 1px solid #edf3f0;
    }
    .info-row:last-child { border-bottom: none; padding-bottom: 0; }
    .info-row:first-child { padding-top: 0; }
    .ir-ico {
      width: 34px;
      height: 34px;
      border-radius: 10px;
      background: var(--kb-mint);
      color: var(--kb-brand);
      display: flex;
      align-items: center;
      justify-content: center;
      font-size: 18px;
      flex-shrink: 0;
    }
    .ir-k { font-size: 11px; font-weight: 700; color: var(--kb-muted); text-transform: uppercase; }
    .ir-v { font-size: 14px; font-weight: 800; color: var(--kb-ink); margin-top: 2px; }

    .metrics-grid {
      display: grid;
      grid-template-columns: repeat(3, 1fr);
      gap: 8px;
      margin-bottom: 16px;
    }
    .m-tile {
      background: var(--kb-surface);
      border: 1px solid var(--kb-border);
      border-radius: 14px;
      padding: 12px 8px;
      text-align: center;
      box-shadow: var(--kb-shadow-sm);
    }
    .m-val { font-size: 16px; font-weight: 800; color: var(--kb-ink); margin-top: 4px; }
    .m-lbl { font-size: 10.5px; font-weight: 700; color: var(--kb-muted); margin-top: 2px; }

    .cta-primary {
      width: 100%;
      min-height: 52px;
      border: none;
      border-radius: 14px;
      background: linear-gradient(135deg, #008962 0%, #006e4f 100%);
      color: #ffffff;
      font-size: 16px;
      font-weight: 800;
      display: flex;
      align-items: center;
      justify-content: center;
      gap: 8px;
      cursor: pointer;
      box-shadow: 0 8px 20px rgba(0, 117, 84, 0.28);
      margin-bottom: 10px;
    }
    .secondary-grid {
      display: grid;
      grid-template-columns: 1fr 1fr;
      gap: 8px;
      margin-bottom: 10px;
    }
    .cta-sec {
      min-height: 46px;
      border: 1px solid var(--kb-border);
      border-radius: 13px;
      background: var(--kb-surface);
      color: var(--kb-ink);
      font-size: 13px;
      font-weight: 800;
      display: inline-flex;
      align-items: center;
      justify-content: center;
      gap: 6px;
      cursor: pointer;
      padding: 0 10px;
    }
  `],
  template: `
    <ion-content>
      <app-kota-brand-header></app-kota-brand-header>

      <main class="wrap">
        <div class="sub-nav">
          <button type="button" class="back-btn pressable" (click)="goBack()" aria-label="Back">
            <ion-icon name="arrow-back-outline" style="font-size:22px; color:var(--kb-ink);" aria-hidden="true"></ion-icon>
            <h1>{{ lang.t('Bus Details', 'बस विवरण') }}</h1>
          </button>
          <button type="button" class="fav-btn pressable" (click)="saveFav()" aria-label="Save bus route to favourites">
            <ion-icon name="star-outline" aria-hidden="true"></ion-icon>
          </button>
        </div>

        @if (!trip()) {
          <div style="display:flex; flex-direction:column; gap:12px;">
            <div class="kb-skeleton" style="height:150px;"></div>
            <div class="kb-skeleton" style="height:140px;"></div>
            <div class="kb-skeleton" style="height:54px;"></div>
          </div>
        } @else {
          @if (trip(); as t) {
          <section class="hero-card">
            <div class="hero-top">
              <div>
                <div style="display:flex; align-items:center; gap:8px; flex-wrap:wrap;">
                  <span class="bus-no">Bus {{ t.busNumber }}</span>
                  <span class="kb-pill" style="background:rgba(255,255,255,0.20); color:#ffffff;">
                    {{ t.vehicleState || 'MOVING' }}
                  </span>
                </div>
                <div class="reg-line">{{ t.busType }} • {{ t.regNo || 'Kota Electric' }}</div>
              </div>
              <app-electric-bus-svg aria-hidden="true"></app-electric-bus-svg>
            </div>

            <div class="route-box">
              <div>
                <div class="ep-lbl">{{ lang.t('Starting Point', 'प्रारंभिक स्टॉप') }}</div>
                <div class="ep-val">{{ t.originName }}</div>
              </div>
              <div style="font-size:18px; opacity:0.8;" aria-hidden="true">→</div>
              <div style="text-align:right;">
                <div class="ep-lbl">{{ lang.t('Destination', 'गंतव्य') }}</div>
                <div class="ep-val">{{ t.destinationName }}</div>
              </div>
            </div>
          </section>

          <section class="info-card">
            <div class="info-row">
              <div class="ir-ico" aria-hidden="true"><ion-icon name="location-outline"></ion-icon></div>
              <div>
                <div class="ir-k">{{ lang.t('Current Live Location', 'वर्तमान लाइव लोकेशन') }}</div>
                <div class="ir-v">{{ t.currentLocationLabel }}</div>
              </div>
            </div>
            <div class="info-row">
              <div class="ir-ico" style="background:#fef3c7; color:#b45309;" aria-hidden="true"><ion-icon name="flag-outline"></ion-icon></div>
              <div>
                <div class="ir-k">{{ lang.t('Next Stop & ETA', 'अगला स्टॉप व आगमन समय') }}</div>
                <div class="ir-v tabular">
                  {{ t.nextStop?.nameEn || t.destinationName }} •
                  <span style="color:var(--kb-amber-text);">
                    {{ (t.nextStop?.etaMinutes ?? 0) === 0 ? 'Arriving Now' : (t.nextStop?.etaMinutes + ' min') }}
                  </span>
                </div>
              </div>
            </div>
            <div class="info-row">
              <div class="ir-ico" style="background:#e0f2fe; color:#0284c7;" aria-hidden="true"><ion-icon name="flash-outline"></ion-icon></div>
              <div>
                <div class="ir-k">{{ lang.t('Service Status & Progress', 'सेवा स्थिति व प्रगति') }}</div>
                <div class="ir-v tabular">{{ t.busStatusLabel }} • {{ t.progressPct }}% complete • Dest. ETA {{ t.finalArrivalMinutes }} min</div>
              </div>
            </div>
          </section>

          <div class="metrics-grid tabular">
            <div class="m-tile">
              <ion-icon name="speedometer-outline" style="font-size:20px; color:var(--kb-brand);" aria-hidden="true"></ion-icon>
              <div class="m-val">{{ t.speedKmh }} km/h</div>
              <div class="m-lbl">{{ lang.t('Live Speed', 'गति') }}</div>
            </div>
            <div class="m-tile">
              <ion-icon name="battery-charging-outline" style="font-size:20px; color:#0284c7;" aria-hidden="true"></ion-icon>
              <div class="m-val">{{ t.batteryPct ?? 82 }}%</div>
              <div class="m-lbl">{{ lang.t('EV Battery', 'बैटरी') }}</div>
            </div>
            <div class="m-tile">
              <ion-icon name="people-outline" style="font-size:20px; color:#b45309;" aria-hidden="true"></ion-icon>
              <div class="m-val">{{ t.occupancy }}</div>
              <div class="m-lbl">{{ lang.t('Crowd', 'भीड़') }}</div>
            </div>
          </div>

          <button type="button" class="cta-primary pressable" (click)="trackBus(t.tripId)">
            <ion-icon name="navigate-outline" style="font-size:20px;" aria-hidden="true"></ion-icon>
            <span>{{ lang.t('Track This Bus', 'इस बस को लाइव ट्रैक करें') }}</span>
          </button>

          <div class="secondary-grid">
            <button type="button" class="cta-sec pressable" (click)="openAllStops(t.tripId)">
              <ion-icon name="git-branch-outline" style="color:var(--kb-brand);" aria-hidden="true"></ion-icon>
              <span>{{ lang.t('Route & Stops', 'रूट व स्टॉप') }}</span>
            </button>
            <button type="button" class="cta-sec pressable" (click)="openTimetable(t.routeId)">
              <ion-icon name="calendar-outline" style="color:var(--kb-brand);" aria-hidden="true"></ion-icon>
              <span>{{ lang.t('Timetable', 'टाइमटेबल') }}</span>
            </button>
          </div>

          <button type="button" class="cta-sec pressable" style="width:100%; border-color:var(--kb-mint-border); background:var(--kb-mint); color:var(--kb-brand-hover);" (click)="startActiveJourney(t)">
            <ion-icon name="navigate-circle-outline" style="font-size:20px;" aria-hidden="true"></ion-icon>
            <span>{{ lang.t('Start My Active Journey on This Bus', 'इस बस से मेरी सक्रिय यात्रा शुरू करें') }}</span>
          </button>
          }
        }
      </main>

      <ion-toast [isOpen]="toast() !== ''" [message]="toast()" [duration]="2600" (didDismiss)="toast.set('')"></ion-toast>
    </ion-content>
  `,
})
export class BusDetailsPage implements OnInit, OnDestroy {
  private route = inject(ActivatedRoute);
  private router = inject(Router);
  private api = inject(ApiService);
  private socket = inject(SocketService);
  private journeySvc = inject(ActiveJourneyService);
  lang = inject(LangService);

  tripId = '';
  trip = signal<LiveTripSnapshot | null>(null);
  toast = signal('');

  constructor() {
    addIcons({
      arrowBackOutline,
      navigateOutline,
      gitBranchOutline,
      calendarOutline,
      starOutline,
      flashOutline,
      locationOutline,
      flagOutline,
      speedometerOutline,
      batteryChargingOutline,
      peopleOutline,
      navigateCircleOutline,
    });

    effect(() => {
      const live = this.socket.activeTrip();
      if (live && live.tripId === this.tripId) {
        this.trip.set(live);
      }
    });
  }

  ngOnInit(): void {
    this.route.paramMap.subscribe((params) => {
      const nextId = params.get('tripId') || '';
      if (this.tripId && this.tripId !== nextId) this.socket.unsubscribeTrip(this.tripId);
      this.tripId = nextId;
      this.api.getTripLive(this.tripId).subscribe((snap) => this.trip.set(snap));
      this.socket.subscribeTrip(this.tripId);
    });
  }

  ngOnDestroy(): void {
    if (this.tripId) this.socket.unsubscribeTrip(this.tripId);
  }

  goBack(): void {
    this.router.navigate(['/tabs/home']);
  }

  trackBus(tripId: string): void {
    this.router.navigate(['/track', tripId]);
  }

  openAllStops(tripId: string): void {
    this.router.navigate(['/route-stops', tripId]);
  }

  openTimetable(routeId: string): void {
    this.router.navigate(['/timetable', routeId]);
  }

  saveFav(): void {
    const t = this.trip();
    if (!t) return;
    this.api.addFavorite('ROUTE', t.routeId, `Bus ${t.busNumber}: ${t.routeNameEn}`).subscribe(() => {
      this.toast.set(this.lang.t('Route saved to Favourites.', 'रूट पसंदीदा में सेव किया गया।'));
    });
  }

  startActiveJourney(t: LiveTripSnapshot): void {
    const board = t.timeline.find((s) => s.status !== 'DEPARTED') || t.timeline[0];
    const dest = t.timeline[t.timeline.length - 1];
    this.journeySvc.startJourney({
      tripId: t.tripId,
      busNumber: t.busNumber,
      busType: t.busType,
      routeId: t.routeId,
      routeNameEn: t.routeNameEn,
      routeNameHi: t.routeNameHi,
      boardingStopId: board?.stopId || '',
      boardingStopName: board?.nameEn || t.originName,
      destinationStopId: dest?.stopId || '',
      destinationStopName: dest?.nameEn || t.destinationName,
    });
    this.router.navigate(['/active-journey']);
  }
}
