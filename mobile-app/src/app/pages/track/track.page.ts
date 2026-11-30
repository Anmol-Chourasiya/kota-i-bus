import { ChangeDetectionStrategy, Component, OnInit, OnDestroy, inject, signal, effect, computed } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router } from '@angular/router';
import {
  IonHeader,
  IonToolbar,
  IonTitle,
  IonContent,
  IonButtons,
  IonButton,
  IonIcon,
  IonModal,
  IonItem,
  IonLabel,
  IonSelect,
  IonSelectOption,
  IonTextarea,
  IonInput,
  IonToast,
} from '@ionic/angular/standalone';
import { addIcons } from 'ionicons';
import {
  arrowBackOutline,
  checkmarkCircle,
  notificationsOutline,
  starOutline,
  warningOutline,
  location,
  flag,
  gitBranchOutline,
  informationCircleOutline,
  flash,
  constructOutline,
  calendarOutline,
  navigateCircleOutline,
  listOutline,
} from 'ionicons/icons';
import { ApiService } from '../../core/api.service';
import { SocketService } from '../../core/socket.service';
import { LangService } from '../../core/lang.service';
import { ActiveJourneyService } from '../../core/active-journey.service';
import { LiveTripSnapshot, TimelineStop } from '../../core/models';
import { KotaBrandHeaderComponent } from '../../shared/kota-brand-header.component';
import { ElectricBusSvgComponent } from '../../shared/electric-bus-svg.component';
import { KotaMapComponent, MapBusPin, MapStopPin } from '../../shared/kota-map.component';

@Component({
  selector: 'app-track',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    CommonModule,
    FormsModule,
    IonHeader,
    IonToolbar,
    IonTitle,
    IonContent,
    IonButtons,
    IonButton,
    IonIcon,
    IonModal,
    IonItem,
    IonLabel,
    IonSelect,
    IonSelectOption,
    IonTextarea,
    IonInput,
    IonToast,
    KotaBrandHeaderComponent,
    ElectricBusSvgComponent,
    KotaMapComponent,
  ],
  styles: [`
    .page-body {
      padding: 10px 16px 28px;
      background: var(--kb-canvas);
      min-height: calc(100% - 62px);
    }

    /* Sub-Navigation: ← Bus 101 */
    .sub-nav {
      display: flex;
      align-items: center;
      justify-content: space-between;
      margin-bottom: 10px;
    }
    .back-btn {
      background: transparent;
      border: none;
      padding: 4px 8px 4px 0;
      min-height: 44px;
      display: inline-flex;
      align-items: center;
      gap: 10px;
      cursor: pointer;
    }
    .back-btn h1 { margin: 0; font-size: 19px; font-weight: 800; color: var(--kb-ink); }
    .sub-actions { display: flex; gap: 8px; }
    .mini-ico-btn {
      width: 44px;
      height: 44px;
      border-radius: 12px;
      background: var(--kb-surface);
      border: 1px solid var(--kb-border);
      display: flex;
      align-items: center;
      justify-content: center;
      color: var(--kb-brand-hover);
      font-size: 19px;
      cursor: pointer;
    }

    /* Electric Bus Hero Card */
    .bus-hero-card {
      background: var(--kb-surface);
      border: 1px solid var(--kb-border);
      border-radius: 16px;
      padding: 12px 14px;
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 10px;
      margin-bottom: 12px;
      box-shadow: var(--kb-shadow-sm);
    }
    .bus-hero-left { display: flex; align-items: center; gap: 10px; min-width: 0; }
    .bus-title { font-size: 17px; font-weight: 800; color: var(--kb-ink); }
    .elec-pill {
      display: inline-flex;
      align-items: center;
      gap: 4px;
      background: var(--kb-mint);
      color: var(--kb-brand-hover);
      font-size: 11px;
      font-weight: 700;
      padding: 3px 8px;
      border-radius: 999px;
      margin: 3px 0;
    }
    .bus-route-line { font-size: 12px; color: var(--kb-muted); font-weight: 600; }

    /* Split 2-Column ETA Summary Card */
    .split-eta-card {
      background: var(--kb-surface);
      border: 1px solid var(--kb-border);
      border-radius: 16px;
      padding: 13px 12px;
      display: grid;
      grid-template-columns: 1fr 1px 1fr;
      align-items: center;
      gap: 10px;
      margin: 12px 0 14px;
      box-shadow: var(--kb-shadow-sm);
    }
    .split-divider { width: 1px; height: 44px; background: var(--kb-border); }
    .eta-col { display: flex; align-items: flex-start; gap: 8px; min-width: 0; }
    .eta-k { font-size: 11px; color: var(--kb-muted); font-weight: 600; }
    .eta-stop { font-size: 14px; font-weight: 800; color: var(--kb-ink); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
    .eta-val { font-size: 13px; color: #334155; font-weight: 600; }
    .eta-val strong { color: var(--kb-amber-text); font-weight: 800; font-size: 15px; }

    /* Journey Progress Timeline Card */
    .progress-card {
      background: var(--kb-surface);
      border: 1px solid var(--kb-border);
      border-radius: 16px;
      padding: 14px;
      margin-bottom: 16px;
      box-shadow: var(--kb-shadow-sm);
    }
    .progress-head {
      display: flex;
      align-items: center;
      justify-content: space-between;
      margin-bottom: 10px;
      gap: 8px;
    }
    .progress-title {
      display: inline-flex;
      align-items: center;
      gap: 7px;
      font-size: 15px;
      font-weight: 800;
      color: var(--kb-ink);
      margin: 0;
    }

    .tl-row {
      width: 100%;
      min-height: 44px;
      background: transparent;
      border: none;
      display: flex;
      align-items: center;
      justify-content: space-between;
      padding: 6px 6px;
      border-radius: 10px;
      cursor: pointer;
      text-align: left;
    }
    .tl-row.selected { background: var(--kb-mint); }
    .tl-left { display: flex; align-items: center; gap: 12px; min-width: 0; }
    .tl-spine {
      position: relative;
      width: 20px;
      display: flex;
      flex-direction: column;
      align-items: center;
    }
    .tl-line {
      position: absolute;
      top: 18px;
      width: 2.5px;
      height: 28px;
      background: #cbd5e1;
    }
    .tl-line.done { background: var(--kb-brand); }
    .tl-ring-next {
      width: 16px;
      height: 16px;
      border-radius: 50%;
      border: 3.5px solid var(--kb-brand);
      background: #ffffff;
    }
    .tl-ring-up {
      width: 14px;
      height: 14px;
      border-radius: 50%;
      border: 2.5px solid #94a3b8;
      background: #ffffff;
    }
    .tl-stop-name { font-size: 14px; font-weight: 700; color: var(--kb-ink); }
    .tl-stop-name.departed { color: #334155; font-weight: 600; }
    .tl-eta { font-size: 13px; font-weight: 800; color: var(--kb-amber-text); flex-shrink: 0; }
    .tl-eta.dash { color: #94a3b8; font-weight: 600; }

    /* Signature Full-Width Emerald CTA Button (52px height) */
    .cta-alert-btn {
      width: 100%;
      min-height: 52px;
      padding: 14px 16px;
      border: none;
      border-radius: 14px;
      background: linear-gradient(135deg, #008962 0%, #006e4f 100%);
      color: #ffffff;
      font-size: 16px;
      font-weight: 800;
      display: flex;
      align-items: center;
      justify-content: center;
      gap: 9px;
      cursor: pointer;
      box-shadow: 0 8px 20px rgba(0, 117, 84, 0.28);
    }
    .cta-caption {
      text-align: center;
      font-size: 12px;
      color: var(--kb-muted);
      margin-top: 8px;
    }

    .warn-strip {
      background: #fef3c7;
      border: 1px solid #fde68a;
      color: #92400e;
      font-size: 12px;
      font-weight: 700;
      padding: 9px 12px;
      border-radius: 12px;
      margin-bottom: 10px;
      display: flex;
      align-items: center;
      gap: 8px;
    }
  `],
  template: `
    <ion-content [fullscreen]="true">
      <app-kota-brand-header></app-kota-brand-header>

      <main class="page-body">
        @if (!trip()) {
          <div style="display:flex; flex-direction:column; gap:12px; padding-top:8px;">
            <div class="kb-skeleton" style="height:82px;"></div>
            <div class="kb-skeleton" style="height:208px;"></div>
            <div class="kb-skeleton" style="height:74px;"></div>
            <div class="kb-skeleton" style="height:220px;"></div>
          </div>
        } @else {
          @if (trip(); as t) {
            <!-- Sub-Header: ← Bus 101 -->
            <div class="sub-nav">
              <button type="button" class="back-btn pressable" (click)="goBack()" aria-label="Back to Kota live map">
                <ion-icon name="arrow-back-outline" style="font-size:22px; color:var(--kb-ink);" aria-hidden="true"></ion-icon>
                <h1>Bus {{ t.busNumber }}</h1>
              </button>
              <div class="sub-actions">
                <button type="button" class="mini-ico-btn pressable" (click)="saveRouteFavorite()" aria-label="Save bus route to favourites">
                  <ion-icon name="star-outline" aria-hidden="true"></ion-icon>
                </button>
                <button type="button" class="mini-ico-btn pressable" style="color:var(--kb-danger);" (click)="complaintModalOpen.set(true)" aria-label="Report an issue with this bus">
                  <ion-icon name="warning-outline" aria-hidden="true"></ion-icon>
                </button>
              </div>
            </div>

            <!-- Electric Bus Hero Card -->
            <div class="bus-hero-card">
              <div class="bus-hero-left">
                <app-electric-bus-svg aria-hidden="true"></app-electric-bus-svg>
                <div style="min-width:0;">
                  <div class="bus-title">Bus {{ t.busNumber }}</div>
                  <div class="elec-pill">
                    <ion-icon name="flash" aria-hidden="true"></ion-icon>
                    <span>{{ t.busType }}</span>
                  </div>
                  <div class="bus-route-line">{{ t.originName.split(' ')[0] }} → {{ t.destinationName }}</div>
                </div>
              </div>
              <span class="kb-pill"
                    [ngClass]="t.status === 'BREAKDOWN' ? 'kb-pill-danger' : (t.delayMinutes >= 4 ? 'kb-pill-warn' : 'kb-pill-mint')">
                @if (t.delayMinutes < 4 && t.status !== 'BREAKDOWN') {
                  <ion-icon name="checkmark-circle" aria-hidden="true"></ion-icon>
                }
                <span>{{ t.busStatusLabel }}</span>
              </span>
            </div>

            @if (t.manualOverrideNote) {
              <div class="warn-strip" role="status">
                <ion-icon name="construct-outline" style="font-size:17px; flex-shrink:0;" aria-hidden="true"></ion-icon>
                <span>{{ t.manualOverrideNote }}</span>
              </div>
            }

            <!-- Quick Screen Navigation Pills (Complete Stops / Timetable / Start Journey) -->
            <div style="display:flex; gap:8px; margin:0 0 12px; overflow-x:auto;">
              <button type="button" class="pressable" (click)="openRouteStops(t.tripId)"
                      style="min-height:38px; padding:6px 12px; border-radius:999px; border:1px solid var(--kb-border); background:#fff; color:var(--kb-ink); font-size:12px; font-weight:800; display:inline-flex; align-items:center; gap:5px; white-space:nowrap; cursor:pointer;">
                <ion-icon name="list-outline" style="color:var(--kb-brand);" aria-hidden="true"></ion-icon>
                <span>{{ lang.t('Complete Route', 'पूरा रूट') }}</span>
              </button>
              <button type="button" class="pressable" (click)="openTimetable(t.routeId)"
                      style="min-height:38px; padding:6px 12px; border-radius:999px; border:1px solid var(--kb-border); background:#fff; color:var(--kb-ink); font-size:12px; font-weight:800; display:inline-flex; align-items:center; gap:5px; white-space:nowrap; cursor:pointer;">
                <ion-icon name="calendar-outline" style="color:var(--kb-brand);" aria-hidden="true"></ion-icon>
                <span>{{ lang.t('Timetable', 'टाइमटेबल') }}</span>
              </button>
              <button type="button" class="pressable" (click)="startJourneyFromTrack(t)"
                      style="min-height:38px; padding:6px 12px; border-radius:999px; border:1px solid var(--kb-mint-border); background:var(--kb-mint); color:var(--kb-brand-hover); font-size:12px; font-weight:800; display:inline-flex; align-items:center; gap:5px; white-space:nowrap; cursor:pointer;">
                <ion-icon name="navigate-circle-outline" aria-hidden="true"></ion-icon>
                <span>{{ lang.t('Start Journey', 'यात्रा शुरू करें') }}</span>
              </button>
            </div>

            <!-- Live Google Maps / Fallback Route Map -->
            <app-kota-map
              [height]="240"
              [centerLat]="t.lat || 25.175"
              [centerLng]="t.lng || 75.855"
              [zoom]="13"
              [fitPolyline]="true"
              [polylines]="mapPolylines()"
              [stops]="mapStops()"
              [buses]="mapBus()"
              (stopClick)="selectStopById($event)">
            </app-kota-map>

            <!-- Split Next Stop / Destination ETA Card -->
            <div class="split-eta-card" aria-live="polite">
              <div class="eta-col">
                <ion-icon name="location" style="font-size:20px; color:var(--kb-brand); margin-top:2px; flex-shrink:0;" aria-hidden="true"></ion-icon>
                <div style="min-width:0;">
                  <div class="eta-k">{{ selectedStop() ? lang.t('Your Stop', 'आपका स्टॉप') : lang.t('Next Stop', 'अगला स्टॉप') }}</div>
                  <div class="eta-stop">{{ selectedStop() ? selectedStop()!.nameEn : (t.nextStop?.nameEn || 'Terminal') }}</div>
                  <div class="eta-val tabular">
                    in <strong>{{ selectedStop() ? selectedStop()!.etaMinutes : (t.nextStop?.etaMinutes ?? 0) }} min</strong>
                  </div>
                </div>
              </div>

              <div class="split-divider" aria-hidden="true"></div>

              <div class="eta-col">
                <ion-icon name="flag" style="font-size:18px; color:var(--kb-brand); margin-top:2px; flex-shrink:0;" aria-hidden="true"></ion-icon>
                <div style="min-width:0;">
                  <div class="eta-k">{{ lang.t('Destination ETA', 'गंतव्य समय') }}</div>
                  <div class="eta-stop">{{ t.destinationName }}</div>
                  <div class="eta-val tabular">
                    in <strong>{{ t.finalArrivalMinutes }} min</strong>
                  </div>
                </div>
              </div>
            </div>

            <!-- Journey Progress Linear Timeline -->
            <section class="progress-card" aria-label="Bus journey stop progress">
              <div class="progress-head">
                <h2 class="progress-title">
                  <ion-icon name="git-branch-outline" style="color:var(--kb-brand); font-size:19px;" aria-hidden="true"></ion-icon>
                  <span>{{ lang.t('Journey Progress', 'यात्रा प्रगति') }}</span>
                </h2>
                <span class="kb-pill tabular" [ngClass]="'kb-pill-occ-' + t.occupancy">
                  {{ t.occupancy }} • {{ t.speedKmh }} km/h
                </span>
              </div>

              @for (stop of t.timeline; track stop.stopId; let last = $last) {
                <button type="button"
                        class="tl-row pressable"
                        [class.selected]="selectedStopId() === stop.stopId"
                        [attr.aria-pressed]="selectedStopId() === stop.stopId"
                        (click)="selectStop(stop)">
                  <div class="tl-left">
                    <div class="tl-spine" aria-hidden="true">
                      @if (stop.status === 'DEPARTED') {
                        <ion-icon name="checkmark-circle" style="font-size:19px; color:var(--kb-brand); z-index:2; background:#fff;"></ion-icon>
                      } @else if (stop.status === 'AT_STOP' || isNextUpcoming(t, stop)) {
                        <div class="tl-ring-next" style="z-index:2;"></div>
                      } @else {
                        <div class="tl-ring-up" style="z-index:2;"></div>
                      }
                      @if (!last) {
                        <div class="tl-line" [class.done]="stop.status === 'DEPARTED'"></div>
                      }
                    </div>
                    <span class="tl-stop-name" [class.departed]="stop.status === 'DEPARTED'">
                      {{ lang.t(stop.nameEn, stop.nameHi) }}
                    </span>
                  </div>

                  <span class="tl-eta tabular" [class.dash]="stop.status === 'DEPARTED'">
                    @if (stop.status === 'DEPARTED') { — }
                    @else if (stop.status === 'AT_STOP') { Now }
                    @else { {{ stop.etaMinutes }} min }
                  </span>
                </button>
              }
            </section>

            <!-- Signature Full-Width Set Arrival Alert CTA -->
            <button type="button" class="cta-alert-btn pressable" (click)="alertModalOpen.set(true)">
              <ion-icon name="notifications-outline" style="font-size:21px;" aria-hidden="true"></ion-icon>
              <span>{{ lang.t('Set Arrival Alert', 'आगमन अलर्ट सेट करें') }}</span>
            </button>
            <div class="cta-caption">
              {{ lang.t('Get a notification when the bus is 10 minutes away from your stop.', 'बस आपके स्टॉप से 10 मिनट दूर होने पर सूचना पाएं।') }}
            </div>

            <div class="disclaimer-box">
              <ion-icon name="information-circle-outline" style="font-size:18px; color:var(--kb-muted); flex-shrink:0;" aria-hidden="true"></ion-icon>
              <span>
                <strong>Note:</strong> Route names, buses, and times are sample UI data for the Kota Live Bus Tracker POC only, not verified official Kota service.
              </span>
            </div>
          }
        }
      </main>

      <!-- Arrival Alert Modal -->
      <ion-modal [isOpen]="alertModalOpen()" (didDismiss)="alertModalOpen.set(false)">
        <ng-template>
          <ion-header>
            <ion-toolbar color="primary">
              <ion-title>Set Arrival Alert</ion-title>
              <ion-buttons slot="end"><ion-button (click)="alertModalOpen.set(false)">Close</ion-button></ion-buttons>
            </ion-toolbar>
          </ion-header>
          <ion-content class="ion-padding">
            <ion-item>
              <ion-label position="stacked">Select Your Stop</ion-label>
              <ion-select [(ngModel)]="alertStopId">
                @for (s of upcomingStops(); track s.stopId) {
                  <ion-select-option [value]="s.stopId">{{ s.nameEn }} (in {{ s.etaMinutes }} min)</ion-select-option>
                }
              </ion-select>
            </ion-item>
            <ion-item>
              <ion-label position="stacked">Notify When Bus Is Away</ion-label>
              <ion-select [(ngModel)]="alertLeadMin">
                <ion-select-option [value]="5">5 Minutes</ion-select-option>
                <ion-select-option [value]="10">10 Minutes</ion-select-option>
                <ion-select-option [value]="15">15 Minutes</ion-select-option>
              </ion-select>
            </ion-item>
            <ion-button expand="block" color="primary" style="margin-top:20px; --border-radius:12px;" (click)="armAlert()">
              Activate Arrival Alert
            </ion-button>
          </ion-content>
        </ng-template>
      </ion-modal>

      <!-- Report Issue Modal -->
      <ion-modal [isOpen]="complaintModalOpen()" (didDismiss)="complaintModalOpen.set(false)">
        <ng-template>
          <ion-header>
            <ion-toolbar color="danger">
              <ion-title>Report Bus Issue</ion-title>
              <ion-buttons slot="end"><ion-button (click)="complaintModalOpen.set(false)">Close</ion-button></ion-buttons>
            </ion-toolbar>
          </ion-header>
          <ion-content class="ion-padding">
            <ion-item>
              <ion-label position="stacked">Issue Category</ion-label>
              <ion-select [(ngModel)]="complaintCategory">
                <ion-select-option value="SKIPPED_STOP">Bus did not stop</ion-select-option>
                <ion-select-option value="SEVERE_DELAY">Bus severely late</ion-select-option>
                <ion-select-option value="WRONG_GPS">GPS location inaccurate</ion-select-option>
                <ion-select-option value="CLEANLINESS_AC">AC / Cleanliness issue</ion-select-option>
              </ion-select>
            </ion-item>
            <ion-item>
              <ion-label position="stacked">Your Name (Optional)</ion-label>
              <ion-input [(ngModel)]="complaintName" placeholder="Kota Commuter"></ion-input>
            </ion-item>
            <ion-item>
              <ion-label position="stacked">Details *</ion-label>
              <ion-textarea [(ngModel)]="complaintDesc" rows="4" placeholder="Describe the issue..."></ion-textarea>
            </ion-item>
            @if (complaintErr()) {
              <p role="alert" style="color:var(--kb-danger); font-size:12px; font-weight:700; margin:8px 4px;">
                {{ complaintErr() }}
              </p>
            }
            <ion-button expand="block" color="danger" style="margin-top:16px;" (click)="submitComplaint()">
              Submit to Kota Control Room
            </ion-button>
          </ion-content>
        </ng-template>
      </ion-modal>

      <ion-toast [isOpen]="toastMsg() !== ''" [message]="toastMsg()" [duration]="3200" (didDismiss)="toastMsg.set('')"></ion-toast>
    </ion-content>
  `,
})
export class TrackPage implements OnInit, OnDestroy {
  private route = inject(ActivatedRoute);
  private router = inject(Router);
  private api = inject(ApiService);
  private socket = inject(SocketService);
  private journeySvc = inject(ActiveJourneyService);
  lang = inject(LangService);

  tripId = '';
  trip = signal<LiveTripSnapshot | null>(null);
  selectedStopId = signal('');
  toastMsg = signal('');

  alertModalOpen = signal(false);
  alertStopId = '';
  alertLeadMin = 10;

  complaintModalOpen = signal(false);
  complaintCategory = 'SKIPPED_STOP';
  complaintName = '';
  complaintDesc = '';
  complaintErr = signal('');

  mapPolylines = computed(() => {
    const t = this.trip();
    return t?.polyline?.length ? [{ coords: t.polyline, color: '#008962' }] : [];
  });

  mapStops = computed<MapStopPin[]>(() => {
    const tl = this.trip()?.timeline || [];
    return tl.map((s, idx) => ({
      stopId: s.stopId,
      name: s.nameEn,
      lat: s.lat,
      lng: s.lng,
      isDestination: idx === tl.length - 1,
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
        subtitle: t.vehicleState === 'IDLE' ? 'Idle' : (t.freshness === 'LIVE' ? 'Live' : t.freshness),
        highlight: true,
        vehicleState: t.vehicleState || 'MOVING',
      },
    ];
  });

  constructor() {
    addIcons({
      arrowBackOutline,
      checkmarkCircle,
      notificationsOutline,
      starOutline,
      warningOutline,
      location,
      flag,
      gitBranchOutline,
      informationCircleOutline,
      flash,
      constructOutline,
      calendarOutline,
      navigateCircleOutline,
      listOutline,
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
      if (this.tripId && this.tripId !== nextId) {
        this.socket.unsubscribeTrip(this.tripId);
      }
      this.tripId = nextId;
      this.api.getTripLive(this.tripId).subscribe((snap) => {
        this.trip.set(snap);
        const next = snap.timeline.find((s) => s.status === 'UPCOMING');
        if (next) this.alertStopId = next.stopId;
      });
      this.socket.subscribeTrip(this.tripId);
    });
  }

  ngOnDestroy(): void {
    this.socket.unsubscribeTrip(this.tripId);
  }

  goBack(): void {
    this.router.navigate(['/tabs/home']);
  }

  openRouteStops(tripId: string): void {
    this.router.navigate(['/route-stops', tripId]);
  }

  openTimetable(routeId: string): void {
    this.router.navigate(['/timetable', routeId]);
  }

  startJourneyFromTrack(t: LiveTripSnapshot): void {
    const board = this.selectedStop() || t.timeline.find((s) => s.status !== 'DEPARTED') || t.timeline[0];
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

  selectedStop(): TimelineStop | undefined {
    return this.trip()?.timeline.find((s) => s.stopId === this.selectedStopId());
  }

  upcomingStops(): TimelineStop[] {
    return (this.trip()?.timeline || []).filter((s) => s.status === 'UPCOMING');
  }

  isNextUpcoming(t: LiveTripSnapshot, stop: TimelineStop): boolean {
    return t.nextStop?.stopId === stop.stopId;
  }

  selectStop(stop: TimelineStop): void {
    if (stop.status === 'UPCOMING') {
      this.selectedStopId.set(stop.stopId);
      this.alertStopId = stop.stopId;
    }
  }

  selectStopById(stopId: string): void {
    const s = this.trip()?.timeline.find((x) => x.stopId === stopId);
    if (s) this.selectStop(s);
  }

  saveRouteFavorite(): void {
    const t = this.trip();
    if (!t) return;
    this.api.addFavorite('ROUTE', t.routeId, `Bus ${t.busNumber}: ${t.routeNameEn}`).subscribe(() => {
      this.toastMsg.set('Saved to Favourites.');
    });
  }

  armAlert(): void {
    const t = this.trip();
    if (!t || !this.alertStopId) return;
    this.api
      .createArrivalAlert({
        tripId: t.tripId,
        routeId: t.routeId,
        stopId: this.alertStopId,
        leadMinutes: this.alertLeadMin,
      })
      .subscribe(() => {
        this.alertModalOpen.set(false);
        this.toastMsg.set(`Arrival Alert set for ${this.alertLeadMin} min before arrival.`);
      });
  }

  submitComplaint(): void {
    const t = this.trip();
    if (!t) return;
    if (!this.complaintDesc.trim()) {
      this.complaintErr.set('Please enter brief details about the issue before submitting.');
      return;
    }
    this.complaintErr.set('');
    this.api
      .submitComplaint({
        busId: t.busId,
        busNumber: t.busNumber,
        routeId: t.routeId,
        category: this.complaintCategory,
        description: this.complaintDesc,
        passengerName: this.complaintName || 'Kota Commuter',
      })
      .subscribe((res) => {
        this.complaintModalOpen.set(false);
        this.complaintDesc = '';
        this.toastMsg.set(`Complaint submitted. Ticket: ${res.ticket_no}`);
      });
  }
}
