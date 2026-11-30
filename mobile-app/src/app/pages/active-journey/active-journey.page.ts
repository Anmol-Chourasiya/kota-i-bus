import { ChangeDetectionStrategy, Component, OnDestroy, OnInit, computed, effect, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { Router } from '@angular/router';
import { IonContent, IonIcon } from '@ionic/angular/standalone';
import { addIcons } from 'ionicons';
import {
  arrowBackOutline,
  busOutline,
  flagOutline,
  locationOutline,
  notificationsOutline,
  checkmarkDoneOutline,
  closeCircleOutline,
  navigateOutline,
  gitBranchOutline,
} from 'ionicons/icons';
import { ApiService } from '../../core/api.service';
import { SocketService } from '../../core/socket.service';
import { LangService } from '../../core/lang.service';
import { ActiveJourneyService } from '../../core/active-journey.service';
import { LiveTripSnapshot } from '../../core/models';
import { KotaBrandHeaderComponent } from '../../shared/kota-brand-header.component';
import { KotaMapComponent, MapBusPin, MapStopPin } from '../../shared/kota-map.component';

@Component({
  selector: 'app-active-journey',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [CommonModule, IonContent, IonIcon, KotaBrandHeaderComponent, KotaMapComponent],
  styles: [`
    .wrap { padding: 12px 16px 32px; background: var(--kb-canvas); min-height: calc(100% - 62px); }
    .sub-nav { display: flex; align-items: center; justify-content: space-between; margin-bottom: 12px; }
    .back-btn { background: transparent; border: none; min-height: 44px; display: inline-flex; align-items: center; gap: 8px; cursor: pointer; padding: 0; }
    .back-btn h1 { margin: 0; font-size: 18px; font-weight: 800; color: var(--kb-ink); }

    .hero-card {
      background: linear-gradient(145deg, #007554 0%, #055c42 100%);
      color: #ffffff;
      border-radius: 18px;
      padding: 16px;
      margin-bottom: 12px;
      box-shadow: 0 10px 24px rgba(0, 117, 84, 0.24);
    }
    .prog-bar {
      height: 8px;
      border-radius: 999px;
      background: rgba(255, 255, 255, 0.24);
      overflow: hidden;
      margin: 12px 0 8px;
    }
    .prog-fill {
      height: 100%;
      background: #fbbf24;
      border-radius: 999px;
      transition: width 0.35s ease;
    }
    .stop-pair {
      display: grid;
      grid-template-columns: 1fr 1fr;
      gap: 10px;
      background: var(--kb-surface);
      border: 1px solid var(--kb-border);
      border-radius: 16px;
      padding: 13px;
      margin: 12px 0;
      box-shadow: var(--kb-shadow-sm);
    }
    .sp-k { font-size: 10.5px; font-weight: 700; color: var(--kb-muted); text-transform: uppercase; }
    .sp-v { font-size: 14px; font-weight: 800; color: var(--kb-ink); margin-top: 2px; }

    .alert-card {
      background: #fffbeb;
      border: 1.5px solid #fde68a;
      border-radius: 16px;
      padding: 14px;
      margin-bottom: 14px;
    }
    .stops-chips { display: flex; gap: 8px; margin-top: 10px; }
    .sc-btn {
      flex: 1;
      min-height: 40px;
      border-radius: 10px;
      border: 1px solid #f59e0b;
      background: #ffffff;
      color: #92400e;
      font-size: 12px;
      font-weight: 800;
      cursor: pointer;
    }
    .sc-btn.active { background: #d97706; color: #ffffff; border-color: #d97706; }

    .btn-complete {
      width: 100%;
      min-height: 52px;
      border: none;
      border-radius: 14px;
      background: linear-gradient(135deg, #008962 0%, #006e4f 100%);
      color: #ffffff;
      font-size: 15.5px;
      font-weight: 800;
      display: flex;
      align-items: center;
      justify-content: center;
      gap: 8px;
      cursor: pointer;
      box-shadow: 0 8px 20px rgba(0, 117, 84, 0.25);
      margin-bottom: 10px;
    }
    .btn-row { display: grid; grid-template-columns: 1fr 1fr; gap: 8px; }
    .btn-sec {
      min-height: 44px;
      border: 1px solid var(--kb-border);
      border-radius: 12px;
      background: var(--kb-surface);
      color: var(--kb-ink);
      font-size: 13px;
      font-weight: 800;
      display: inline-flex;
      align-items: center;
      justify-content: center;
      gap: 6px;
      cursor: pointer;
    }
    .empty-card {
      background: var(--kb-surface);
      border: 1px solid var(--kb-border);
      border-radius: 18px;
      padding: 28px 20px;
      text-align: center;
      box-shadow: var(--kb-shadow-sm);
    }
  `],
  template: `
    <ion-content>
      <app-kota-brand-header></app-kota-brand-header>

      <main class="wrap">
        <div class="sub-nav">
          <button type="button" class="back-btn pressable" (click)="goHome()" aria-label="Back to home">
            <ion-icon name="arrow-back-outline" style="font-size:22px; color:var(--kb-ink);" aria-hidden="true"></ion-icon>
            <h1>{{ lang.t('My Active Journey', 'मेरी सक्रिय यात्रा') }}</h1>
          </button>
        </div>

        @if (!journeySvc.activeJourney()) {
          <div class="empty-card">
            <div style="width:58px; height:58px; border-radius:16px; background:var(--kb-mint); color:var(--kb-brand); display:flex; align-items:center; justify-content:center; font-size:28px; margin:0 auto 12px;">
              <ion-icon name="bus-outline" aria-hidden="true"></ion-icon>
            </div>
            <h2 style="margin:0 0 6px; font-size:17px; font-weight:800; color:var(--kb-ink);">
              {{ lang.t('No Active Journey Running', 'कोई सक्रिय यात्रा नहीं चल रही') }}
            </h2>
            <p style="margin:0 0 18px; font-size:13px; color:var(--kb-muted); line-height:1.5;">
              {{ lang.t('Plan a route or pick any live Kota electric bus to track progress and receive get-off stop alerts.', 'यात्रा प्रगति और स्टॉप अलर्ट पाने के लिए कोई रूट प्लान करें या लाइव बस चुनें।') }}
            </p>
            <button type="button" class="btn-complete pressable" style="margin-bottom:0;" (click)="openPlanner()">
              <ion-icon name="git-branch-outline" aria-hidden="true"></ion-icon>
              <span>{{ lang.t('Plan a Journey', 'यात्रा प्लान करें') }}</span>
            </button>
          </div>
        } @else {
          @if (journeySvc.activeJourney(); as aj) {
          <section class="hero-card">
            <div style="display:flex; justify-content:space-between; align-items:center; gap:8px;">
              <span class="kb-pill" style="background:rgba(255,255,255,0.20); color:#ffffff;">
                Bus {{ aj.busNumber }} • {{ aj.busType }}
              </span>
              <span class="tabular" style="font-size:13px; font-weight:800; color:#fde68a;">
                {{ remainingStops() }} {{ lang.t('stops left', 'स्टॉप शेष') }}
              </span>
            </div>

            <div style="font-size:16px; font-weight:800; margin-top:8px;">
              {{ aj.boardingStopName }} → {{ aj.destinationStopName }}
            </div>

            <div class="prog-bar" aria-hidden="true">
              <div class="prog-fill" [style.width.%]="progressPct()"></div>
            </div>

            <div class="tabular" style="display:flex; justify-content:space-between; font-size:12px; opacity:0.92; font-weight:700;">
              <span>{{ trip()?.currentLocationLabel || 'Tracking live GPS...' }}</span>
              <span>ETA {{ etaToDestination() }} min</span>
            </div>
          </section>

          @if (trip(); as t) {
            <app-kota-map
              [height]="185"
              [centerLat]="t.lat || 25.174"
              [centerLng]="t.lng || 75.854"
              [zoom]="13"
              [fitPolyline]="true"
              [polylines]="mapPolylines()"
              [stops]="mapStops()"
              [buses]="mapBus()">
            </app-kota-map>
          }

          <div class="stop-pair">
            <div>
              <div class="sp-k">{{ lang.t('Boarding Stop', 'बोर्डिंग स्टॉप') }}</div>
              <div class="sp-v">{{ aj.boardingStopName }}</div>
            </div>
            <div>
              <div class="sp-k">{{ lang.t('Destination Stop', 'गंतव्य स्टॉप') }}</div>
              <div class="sp-v" style="color:var(--kb-brand-hover);">{{ aj.destinationStopName }}</div>
            </div>
          </div>

          <!-- Get-off / Destination Alert Controls -->
          <section class="alert-card">
            <div style="display:flex; justify-content:space-between; align-items:center; gap:8px;">
              <div style="display:flex; align-items:center; gap:8px;">
                <ion-icon name="notifications-outline" style="font-size:21px; color:#b45309;" aria-hidden="true"></ion-icon>
                <div>
                  <div style="font-size:14px; font-weight:800; color:#78350f;">
                    {{ lang.t('Get-off Stop Alert', 'स्टॉप आने का अलर्ट') }}
                  </div>
                  <div style="font-size:11.5px; color:#92400e;">
                    {{ lang.t('Alerts you before', 'इस स्टॉप से पहले अलर्ट:') }} {{ aj.destinationStopName }}
                  </div>
                </div>
              </div>
              <button
                type="button"
                class="pressable"
                (click)="openGetOffAlert()"
                style="min-height:36px; padding:5px 10px; border-radius:999px; border:1px solid #d97706; background:#fff; color:#92400e; font-size:11px; font-weight:800; cursor:pointer;"
              >
                {{ lang.t('Preview Alert', 'अलर्ट देखें') }}
              </button>
            </div>

            <div class="stops-chips tabular" role="group" aria-label="Alert threshold in stops">
              <button type="button" class="sc-btn" [class.active]="aj.alertStopsBefore === 1" (click)="setAlertStops(1)">
                1 {{ lang.t('Stop Before', 'स्टॉप पहले') }}
              </button>
              <button type="button" class="sc-btn" [class.active]="aj.alertStopsBefore === 2" (click)="setAlertStops(2)">
                2 {{ lang.t('Stops Before', 'स्टॉप पहले') }}
              </button>
              <button type="button" class="sc-btn" [class.active]="aj.alertStopsBefore === 3" (click)="setAlertStops(3)">
                3 {{ lang.t('Stops Before', 'स्टॉप पहले') }}
              </button>
            </div>
          </section>

          <button type="button" class="btn-complete pressable" (click)="completeNow()">
            <ion-icon name="checkmark-done-outline" style="font-size:20px;" aria-hidden="true"></ion-icon>
            <span>{{ lang.t('Complete Journey', 'यात्रा पूरी करें') }}</span>
          </button>

          <div class="btn-row">
            <button type="button" class="btn-sec pressable" (click)="openLiveTrack(aj.tripId)">
              <ion-icon name="navigate-outline" style="color:var(--kb-brand);" aria-hidden="true"></ion-icon>
              <span>{{ lang.t('Full Live Map', 'पूरा लाइव मैप') }}</span>
            </button>
            <button type="button" class="btn-sec pressable" style="color:var(--kb-danger); border-color:#fecaca;" (click)="cancelJourney()">
              <ion-icon name="close-circle-outline" aria-hidden="true"></ion-icon>
              <span>{{ lang.t('Cancel', 'रद्द करें') }}</span>
            </button>
          </div>
          }
        }
      </main>
    </ion-content>
  `,
})
export class ActiveJourneyPage implements OnInit, OnDestroy {
  private api = inject(ApiService);
  private socket = inject(SocketService);
  private router = inject(Router);
  lang = inject(LangService);
  journeySvc = inject(ActiveJourneyService);

  trip = signal<LiveTripSnapshot | null>(null);
  private subscribedTripId = '';

  remainingStops = computed(() => {
    const aj = this.journeySvc.activeJourney();
    const t = this.trip();
    if (!aj || !t) return 3;
    const destIdx = t.timeline.findIndex((s) => s.stopId === aj.destinationStopId);
    const up = t.timeline.filter((s, idx) => s.status === 'UPCOMING' && (destIdx < 0 || idx <= destIdx));
    return Math.max(1, up.length);
  });

  etaToDestination = computed(() => {
    const aj = this.journeySvc.activeJourney();
    const t = this.trip();
    if (!aj || !t) return 12;
    const dest = t.timeline.find((s) => s.stopId === aj.destinationStopId);
    return dest?.etaMinutes || t.finalArrivalMinutes || 8;
  });

  progressPct = computed(() => {
    const t = this.trip();
    return t ? Math.max(15, t.progressPct) : 35;
  });

  mapPolylines = computed(() => {
    const t = this.trip();
    return t?.polyline?.length ? [{ coords: t.polyline, color: '#008962' }] : [];
  });

  mapStops = computed<MapStopPin[]>(() => {
    const aj = this.journeySvc.activeJourney();
    const tl = this.trip()?.timeline || [];
    return tl.map((s) => ({
      stopId: s.stopId,
      name: s.nameEn,
      lat: s.lat,
      lng: s.lng,
      isDestination: s.stopId === aj?.destinationStopId,
      isCurrent: s.status === 'AT_STOP',
    }));
  });

  mapBus = computed<MapBusPin[]>(() => {
    const t = this.trip();
    if (!t || !t.lat || !t.lng) return [];
    return [
      {
        tripId: t.tripId,
        busNumber: t.busNumber,
        lat: t.lat,
        lng: t.lng,
        subtitle: 'On Board',
        highlight: true,
        vehicleState: t.vehicleState || 'MOVING',
      },
    ];
  });

  constructor() {
    addIcons({
      arrowBackOutline,
      busOutline,
      flagOutline,
      locationOutline,
      notificationsOutline,
      checkmarkDoneOutline,
      closeCircleOutline,
      navigateOutline,
      gitBranchOutline,
    });

    effect(() => {
      const live = this.socket.activeTrip();
      const aj = this.journeySvc.activeJourney();
      if (live && aj && live.tripId === aj.tripId) {
        this.trip.set(live);
        if (aj.getOffAlertEnabled && !aj.getOffAlertTriggered && this.remainingStops() <= aj.alertStopsBefore) {
          this.journeySvc.markGetOffTriggered();
          this.router.navigate(['/get-off-alert']);
        }
      }
    });
  }

  ngOnInit(): void {
    const aj = this.journeySvc.activeJourney();
    if (aj?.tripId) {
      this.subscribedTripId = aj.tripId;
      this.api.getTripLive(aj.tripId).subscribe({
        next: (snap) => this.trip.set(snap),
        error: () => {},
      });
      this.socket.subscribeTrip(aj.tripId);
    }
  }

  ngOnDestroy(): void {
    if (this.subscribedTripId) this.socket.unsubscribeTrip(this.subscribedTripId);
  }

  setAlertStops(n: number): void {
    this.journeySvc.updateGetOffConfig(true, n);
  }

  openGetOffAlert(): void {
    this.router.navigate(['/get-off-alert']);
  }

  completeNow(): void {
    const totalStops = this.trip()?.timeline.length || 5;
    const covered = Math.max(1, totalStops - this.remainingStops());
    this.journeySvc.completeJourney(covered);
    this.router.navigate(['/journey-completed']);
  }

  cancelJourney(): void {
    this.journeySvc.cancelJourney();
    this.router.navigate(['/tabs/home']);
  }

  openLiveTrack(tripId: string): void {
    this.router.navigate(['/track', tripId]);
  }

  openPlanner(): void {
    this.router.navigate(['/tabs/search']);
  }

  goHome(): void {
    this.router.navigate(['/tabs/home']);
  }
}
