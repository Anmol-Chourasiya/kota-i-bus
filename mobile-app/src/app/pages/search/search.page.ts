import { ChangeDetectionStrategy, Component, OnInit, inject, signal, computed } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router } from '@angular/router';
import {
  IonHeader,
  IonToolbar,
  IonTitle,
  IonContent,
  IonIcon,
  IonModal,
  IonButtons,
  IonButton,
} from '@ionic/angular/standalone';
import { addIcons } from 'ionicons';
import {
  swapVerticalOutline,
  closeOutline,
  busOutline,
  gitCompareOutline,
  chevronForwardOutline,
  timeOutline,
  locationOutline,
  searchOutline,
  calendarOutline,
  navigateCircleOutline,
} from 'ionicons/icons';
import { ApiService } from '../../core/api.service';
import { LangService } from '../../core/lang.service';
import { AppStateService } from '../../core/app-state.service';
import { ActiveJourneyService } from '../../core/active-journey.service';
import { KotaStop } from '../../core/models';
import { KotaBrandHeaderComponent } from '../../shared/kota-brand-header.component';
import { StateFeedbackComponent } from '../../shared/state-feedback.component';

@Component({
  selector: 'app-search',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    CommonModule,
    FormsModule,
    IonHeader,
    IonToolbar,
    IonTitle,
    IonContent,
    IonIcon,
    IonModal,
    IonButtons,
    IonButton,
    KotaBrandHeaderComponent,
    StateFeedbackComponent,
  ],
  styles: [`
    .page-wrap { padding: 14px 16px 32px; background: var(--kb-canvas); min-height: calc(100% - 62px); }
    .top-bar { display: flex; justify-content: space-between; align-items: center; gap: 8px; margin-bottom: 12px; }
    .top-heading { font-size: 18px; font-weight: 800; color: var(--kb-ink); margin: 0; }
    .bus-search-link {
      min-height: 36px;
      padding: 6px 11px;
      border-radius: 999px;
      border: 1px solid var(--kb-mint-border);
      background: var(--kb-mint);
      color: var(--kb-brand-hover);
      font-size: 11.5px;
      font-weight: 800;
      display: inline-flex;
      align-items: center;
      gap: 5px;
      cursor: pointer;
    }

    .connector-card {
      background: var(--kb-surface);
      border-radius: 18px;
      padding: 14px;
      border: 1px solid var(--kb-border);
      box-shadow: var(--kb-shadow-sm);
      display: flex;
      align-items: center;
      gap: 10px;
    }
    .pin-rail { display: flex; flex-direction: column; align-items: center; gap: 3px; padding: 6px 0; }
    .dot-from { width: 10px; height: 10px; border-radius: 50%; background: var(--kb-brand); box-shadow: 0 0 0 3px var(--kb-mint); }
    .rail-dashes { width: 2px; height: 30px; border-left: 2px dashed #cbd5e1; }
    .dot-to { width: 10px; height: 10px; border-radius: 3px; background: #dc2626; box-shadow: 0 0 0 3px #fee2e2; }

    .field-stack { flex: 1; display: flex; flex-direction: column; gap: 8px; min-width: 0; }
    .stop-picker-btn {
      width: 100%;
      min-height: 48px;
      background: #f4f8f6;
      border: 1px solid var(--kb-border);
      border-radius: 12px;
      padding: 8px 12px;
      text-align: left;
      cursor: pointer;
    }
    .stop-picker-btn .lbl { font-size: 10px; font-weight: 700; color: var(--kb-muted); text-transform: uppercase; }
    .stop-picker-btn .val { font-size: 14px; font-weight: 800; color: var(--kb-ink); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; margin-top: 1px; }

    .swap-btn {
      width: 44px;
      height: 44px;
      border-radius: 50%;
      background: var(--kb-brand);
      color: #ffffff;
      border: none;
      display: flex;
      align-items: center;
      justify-content: center;
      font-size: 19px;
      cursor: pointer;
      flex-shrink: 0;
    }

    .find-cta {
      width: 100%;
      min-height: 46px;
      margin-top: 10px;
      border-radius: 13px;
      border: none;
      background: linear-gradient(135deg, #008962 0%, #006e4f 100%);
      color: #ffffff;
      font-size: 14px;
      font-weight: 800;
      display: flex;
      align-items: center;
      justify-content: center;
      gap: 7px;
      cursor: pointer;
    }

    .preset-strip { display: flex; flex-wrap: wrap; gap: 8px; padding: 12px 0 4px; }
    .preset-pill {
      min-height: 36px;
      background: var(--kb-surface);
      border: 1px solid var(--kb-border);
      border-radius: 999px;
      padding: 6px 12px;
      font-size: 12px;
      font-weight: 700;
      color: #334155;
      cursor: pointer;
    }
    .preset-pill.active { background: var(--kb-brand); color: #ffffff; border-color: var(--kb-brand); }

    .sec-lbl {
      font-size: 12px;
      font-weight: 800;
      color: var(--kb-muted);
      text-transform: uppercase;
      letter-spacing: 0.04em;
      margin: 16px 0 8px;
      display: flex;
      align-items: center;
      gap: 6px;
    }

    .ride-card {
      background: var(--kb-surface);
      border: 1px solid var(--kb-border);
      border-radius: 16px;
      padding: 14px;
      margin-bottom: 12px;
      box-shadow: var(--kb-shadow-sm);
    }
    .ride-main { display: flex; align-items: center; gap: 12px; }
    .bus-icon-box {
      width: 48px;
      height: 48px;
      border-radius: 13px;
      background: var(--kb-mint);
      color: var(--kb-brand-hover);
      display: flex;
      flex-direction: column;
      align-items: center;
      justify-content: center;
      font-weight: 800;
      flex-shrink: 0;
    }
    .ride-info { flex: 1; min-width: 0; }
    .ride-title { font-size: 14px; font-weight: 800; color: var(--kb-ink); }
    .ride-meta { font-size: 12px; color: var(--kb-muted); margin-top: 2px; }
    .ride-eta-col { text-align: right; flex-shrink: 0; }
    .ride-eta-big { font-size: 18px; font-weight: 800; color: var(--kb-amber-text); line-height: 1.1; }
    .ride-eta-sub { font-size: 11px; font-weight: 700; color: var(--kb-brand); margin-top: 2px; }

    .live-bus-option {
      width: 100%;
      margin-top: 10px;
      background: #f4f8f6;
      border: 1px solid var(--kb-border);
      border-radius: 12px;
      padding: 10px 12px;
    }
    .opt-actions {
      display: flex;
      gap: 8px;
      margin-top: 8px;
    }
    .track-cta {
      flex: 1;
      min-height: 40px;
      background: var(--kb-brand);
      color: #ffffff;
      font-size: 12px;
      font-weight: 800;
      padding: 6px 12px;
      border-radius: 10px;
      border: none;
      cursor: pointer;
    }
    .ghost-cta {
      flex: 1;
      min-height: 40px;
      background: var(--kb-surface);
      color: var(--kb-brand-hover);
      border: 1px solid var(--kb-mint-border);
      font-size: 12px;
      font-weight: 800;
      padding: 6px 12px;
      border-radius: 10px;
      cursor: pointer;
    }

    .inter-card {
      background: var(--kb-surface);
      border: 1.5px solid #cbd5e1;
      border-radius: 16px;
      padding: 14px;
      margin-bottom: 10px;
    }
    .leg-row { display: flex; align-items: center; gap: 6px; flex-wrap: wrap; margin: 10px 0; font-size: 12px; font-weight: 700; }
    .leg-badge { padding: 4px 10px; border-radius: 8px; background: var(--kb-brand); color: #ffffff; font-weight: 800; font-size: 12px; }

    .picker-search {
      width: 100%;
      min-height: 48px;
      padding: 12px 14px;
      border-radius: 12px;
      border: 1.5px solid var(--kb-brand);
      font-size: 16px;
      font-weight: 600;
      margin-bottom: 12px;
      background: var(--kb-surface);
    }
    .picker-sec {
      font-size: 11px;
      font-weight: 800;
      color: var(--kb-muted);
      text-transform: uppercase;
      letter-spacing: 0.05em;
      margin: 12px 0 6px;
      display: flex;
      align-items: center;
      gap: 5px;
    }
    .picker-row {
      width: 100%;
      min-height: 52px;
      background: transparent;
      border: none;
      border-bottom: 1px solid #edf3f0;
      padding: 10px 8px;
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

      <main class="page-wrap">
        <div class="top-bar">
          <h1 class="top-heading">{{ lang.t('Journey Planner', 'यात्रा प्लानर') }}</h1>
          <button type="button" class="bus-search-link pressable" (click)="openAllRoutes()">
            <ion-icon name="bus-outline" aria-hidden="true"></ion-icon>
            <span>{{ lang.t('Search Bus No.', 'बस नंबर खोजें') }}</span>
          </button>
        </div>

        <div class="connector-card">
          <div class="pin-rail" aria-hidden="true">
            <div class="dot-from"></div>
            <div class="rail-dashes"></div>
            <div class="dot-to"></div>
          </div>

          <div class="field-stack">
            <button type="button" class="stop-picker-btn pressable" (click)="openPicker('from')">
              <div class="lbl">{{ lang.t('From • Boarding Stop', 'कहाँ से • बोर्डिंग स्टॉप') }}</div>
              <div class="val">{{ stopName(fromStopId()) }}</div>
            </button>
            <button type="button" class="stop-picker-btn pressable" (click)="openPicker('to')">
              <div class="lbl">{{ lang.t('To • Destination Stop', 'कहाँ तक • गंतव्य स्टॉप') }}</div>
              <div class="val">{{ stopName(toStopId()) }}</div>
            </button>
          </div>

          <button type="button" class="swap-btn pressable" (click)="swapStops()" aria-label="Swap boarding and destination stops">
            <ion-icon name="swap-vertical-outline" aria-hidden="true"></ion-icon>
          </button>
        </div>

        <button type="button" class="find-cta pressable" (click)="openAvailableBuses()">
          <ion-icon name="search-outline" aria-hidden="true"></ion-icon>
          <span>{{ lang.t('Show All Available Buses', 'उपलब्ध बसें देखें') }}</span>
        </button>

        <!-- 1-Tap Popular Kota Corridors -->
        <div class="preset-strip" role="group" aria-label="Popular Kota corridors">
          <button type="button" class="preset-pill pressable" [class.active]="fromStopId() === 'stp_talwandi' && toStopId() === 'stp_railway_stn'" (click)="applyPreset('stp_talwandi', 'stp_railway_stn')">
            Talwandi → Station
          </button>
          <button type="button" class="preset-pill pressable" [class.active]="fromStopId() === 'stp_landmark_city' && toStopId() === 'stp_railway_stn'" (click)="applyPreset('stp_landmark_city', 'stp_railway_stn')">
            Landmark → Station
          </button>
          <button type="button" class="preset-pill pressable" [class.active]="fromStopId() === 'stp_coral_park' && toStopId() === 'stp_talwandi'" (click)="applyPreset('stp_coral_park', 'stp_talwandi')">
            Coral Park → Talwandi
          </button>
          <button type="button" class="preset-pill pressable" [class.active]="fromStopId() === 'stp_coral_park' && toStopId() === 'stp_landmark_city'" (click)="applyPreset('stp_coral_park', 'stp_landmark_city')">
            Coral Park → Landmark (1-Change)
          </button>
        </div>

        @if (result(); as res) {
          <div class="sec-lbl">
            <ion-icon name="bus-outline" aria-hidden="true"></ion-icon>
            <span>{{ lang.t('Direct Electric Buses', 'सीधी इलेक्ट्रिक बसें') }} ({{ res.direct.length }})</span>
          </div>

          @if (res.direct.length === 0 && res.interchanges.length === 0) {
            <app-state-feedback
              type="no-bus"
              [primaryLabel]="lang.t('Browse All Routes', 'सभी रूट देखें')"
              (primaryAction)="openAllRoutes()">
            </app-state-feedback>
          }

          @if (res.direct.length === 0 && res.interchanges.length > 0) {
            <div style="background:#fff; border:1px dashed #cbd5e1; border-radius:14px; padding:14px; font-size:13px; color:var(--kb-muted);">
              {{ lang.t('No direct bus connects these two stops. See the 1-Transfer Interchange route below.', 'इन दोनों स्टॉप के बीच सीधी बस नहीं है — नीचे 1-इंटरचेंज रूट देखें।') }}
            </div>
          }

          @for (route of res.direct; track route.routeId) {
            <div class="ride-card">
              <div class="ride-main">
                <div class="bus-icon-box" aria-hidden="true">
                  <ion-icon name="bus-outline" style="font-size:18px;"></ion-icon>
                  <span style="font-size:12px;">{{ route.busNumber }}</span>
                </div>
                <div class="ride-info">
                  <div class="ride-title">{{ lang.t(route.routeNameEn, route.routeNameHi) }}</div>
                  <div class="ride-meta tabular">
                    {{ route.stopsCount }} stops • ~{{ route.rideMinutes }} min • Every {{ route.frequencyMin }}m
                  </div>
                </div>
                <div class="ride-eta-col tabular">
                  @if (route.isLive) {
                    <div class="ride-eta-big">{{ route.nextEtaMin === 0 ? 'Now' : route.nextEtaMin + ' min' }}</div>
                    <div class="ride-eta-sub">LIVE</div>
                  } @else {
                    <div class="ride-eta-sub" style="color:var(--kb-muted);">Scheduled</div>
                  }
                </div>
              </div>

              @for (bus of route.liveBuses; track bus.tripId) {
                <div class="live-bus-option">
                  <div style="display:flex; justify-content:space-between; align-items:center; gap:8px;">
                    <div style="font-size:13px; font-weight:800; color:var(--kb-ink); display:flex; align-items:center; gap:6px;">
                      <span>Bus {{ bus.busNumber }}</span>
                      <span class="kb-pill" [ngClass]="'kb-pill-occ-' + bus.occupancy">{{ bus.occupancy }}</span>
                    </div>
                    <span class="tabular" style="font-size:12px; font-weight:800; color:var(--kb-amber-text);">
                      {{ bus.etaToBoardMin === 0 ? 'Arriving Now' : 'In ' + bus.etaToBoardMin + ' min' }}
                    </span>
                  </div>
                  <div style="font-size:12px; color:var(--kb-muted); margin-top:3px;">
                    {{ bus.currentLocationLabel }}
                  </div>
                  <div class="opt-actions">
                    <button type="button" class="ghost-cta pressable" (click)="openBusDetails(bus.tripId)">
                      {{ lang.t('Bus Details', 'बस विवरण') }}
                    </button>
                    <button type="button" class="track-cta pressable" (click)="startMyJourney(route, bus)">
                      {{ lang.t('Start Journey', 'यात्रा शुरू करें') }}
                    </button>
                  </div>
                </div>
              }

              @if (!route.liveBuses.length) {
                <div style="display:flex; justify-content:space-between; align-items:center; gap:10px; margin-top:10px; padding-top:8px; border-top:1px dashed #e2e8f0;">
                  <span style="font-size:12px; color:var(--kb-muted);">
                    Next scheduled in ~{{ route.frequencyMin }} min.
                  </span>
                  <button type="button" class="ghost-cta pressable" style="flex:0 0 auto;" (click)="openTimetable(route.routeId)">
                    {{ lang.t('Timetable', 'समय-सारणी') }}
                  </button>
                </div>
              }
            </div>
          }

          @if (res.interchanges.length > 0) {
            <div class="sec-lbl" style="color:var(--kb-brand-hover);">
              <ion-icon name="git-compare-outline" aria-hidden="true"></ion-icon>
              <span>{{ lang.t('1-Transfer Interchange Options', '1-इंटरचेंज रूट विकल्प') }}</span>
            </div>

            @for (opt of res.interchanges; track opt.transferStop?.id + opt.leg1.routeId + opt.leg2.routeId) {
              <div class="inter-card">
                <div style="display:flex; justify-content:space-between; align-items:center;">
                  <span class="kb-pill kb-pill-mint tabular">~{{ opt.totalEstimatedMin }} min total</span>
                  <span style="font-size:12px; font-weight:700; color:var(--kb-brand-hover);">
                    Change at {{ opt.transferStop?.name_en }}
                  </span>
                </div>

                <div class="leg-row">
                  <span class="leg-badge">Bus {{ opt.leg1.busNumber }}</span>
                  <ion-icon name="chevron-forward-outline" aria-hidden="true"></ion-icon>
                  <span class="kb-pill kb-pill-warn">{{ opt.transferStop?.name_en }}</span>
                  <ion-icon name="chevron-forward-outline" aria-hidden="true"></ion-icon>
                  <span class="leg-badge" style="background:#0f172a;">Bus {{ opt.leg2.busNumber }}</span>
                </div>

                <div style="font-size:12px; color:var(--kb-muted); line-height:1.5;">
                  1. Take Bus {{ opt.leg1.busNumber }} to <strong>{{ opt.leg1.toStop }}</strong> (~{{ opt.leg1.rideMin }}m)<br />
                  2. Board Bus {{ opt.leg2.busNumber }} to <strong>{{ opt.leg2.toStop }}</strong> (~{{ opt.leg2.rideMin }}m)
                </div>

                @if (opt.leg1.liveTripId) {
                  <button type="button" class="track-cta pressable" style="width:100%; margin-top:10px; min-height:44px;" (click)="openBusDetails(opt.leg1.liveTripId)">
                    Track First Bus (Bus {{ opt.leg1.busNumber }}) Live
                  </button>
                }
              </div>
            }
          }
        }
      </main>

      <!-- Search Location Modal: Suggestions + Recent Searches + Nearby Stops -->
      <ion-modal [isOpen]="pickerTarget() !== null" (didDismiss)="pickerTarget.set(null)">
        <ng-template>
          <ion-header>
            <ion-toolbar>
              <ion-title style="font-weight:800;">
                {{ pickerTarget() === 'from' ? lang.t('Select Boarding Stop', 'बोर्डिंग स्टॉप चुनें') : lang.t('Select Destination', 'गंतव्य स्टॉप चुनें') }}
              </ion-title>
              <ion-buttons slot="end">
                <ion-button (click)="pickerTarget.set(null)" aria-label="Close stop picker">
                  <ion-icon name="close-outline" aria-hidden="true"></ion-icon>
                </ion-button>
              </ion-buttons>
            </ion-toolbar>
          </ion-header>
          <ion-content class="ion-padding">
            <label for="kota-stop-search" style="display:block; font-size:12px; font-weight:700; color:var(--kb-muted); margin-bottom:6px;">
              {{ lang.t('Search stop, coaching hub, or area', 'स्टॉप, कोचिंग हब या क्षेत्र खोजें') }}
            </label>
            <input id="kota-stop-search"
                   class="picker-search"
                   [ngModel]="pickerQuery()"
                   (ngModelChange)="pickerQuery.set($event)"
                   placeholder="Talwandi, Allen, Station, Kunhadi..." />

            @if (!pickerQuery().trim() && appState.recentStopSearches().length > 0) {
              <div class="picker-sec">
                <ion-icon name="time-outline" aria-hidden="true"></ion-icon>
                <span>{{ lang.t('Recent Searches', 'हाल की खोजें') }}</span>
              </div>
              @for (rs of appState.recentStopSearches(); track rs.id) {
                <button type="button" class="picker-row pressable" (click)="pickStopById(rs.id)">
                  <div>
                    <div style="font-size:14px; font-weight:800; color:var(--kb-ink);">{{ lang.t(rs.nameEn, rs.nameHi) }}</div>
                    <div style="font-size:12px; color:var(--kb-muted);">{{ rs.area }}</div>
                  </div>
                  <span class="kb-pill kb-pill-slate">Recent</span>
                </button>
              }
            }

            @if (!pickerQuery().trim() && nearbyStops().length > 0) {
              <div class="picker-sec">
                <ion-icon name="location-outline" aria-hidden="true"></ion-icon>
                <span>{{ lang.t('Nearby Stops', 'नज़दीकी स्टॉप') }}</span>
              </div>
              @for (ns of nearbyStops().slice(0, 3); track ns.id) {
                <button type="button" class="picker-row pressable" (click)="pickStop(ns)">
                  <div>
                    <div style="font-size:14px; font-weight:800; color:var(--kb-ink);">{{ lang.t(ns.name_en, ns.name_hi) }}</div>
                    <div style="font-size:12px; color:var(--kb-muted);">{{ ns.area }}</div>
                  </div>
                  <span class="kb-pill kb-pill-mint tabular">~{{ ((ns.distanceM || 300) / 1000).toFixed(1) }} km</span>
                </button>
              }
            }

            <div class="picker-sec">
              <ion-icon name="bus-outline" aria-hidden="true"></ion-icon>
              <span>{{ pickerQuery().trim() ? lang.t('Matching Suggestions', 'सुझाव') : lang.t('All Kota Stops', 'सभी कोटा स्टॉप') }}</span>
            </div>
            @for (s of filteredStops(); track s.id) {
              <button type="button" class="picker-row pressable" (click)="pickStop(s)">
                <div>
                  <div style="font-size:14px; font-weight:800; color:var(--kb-ink);">
                    {{ lang.t(s.name_en, s.name_hi) }}
                  </div>
                  <div style="font-size:12px; color:var(--kb-muted);">{{ s.area }} • {{ s.code }}</div>
                </div>
                @if (s.is_major_hub) {
                  <span class="kb-pill kb-pill-mint">Major Hub</span>
                }
              </button>
            }
          </ion-content>
        </ng-template>
      </ion-modal>
    </ion-content>
  `,
})
export class SearchPage implements OnInit {
  private api = inject(ApiService);
  private route = inject(ActivatedRoute);
  private router = inject(Router);
  lang = inject(LangService);
  appState = inject(AppStateService);
  private journeySvc = inject(ActiveJourneyService);

  stops = signal<KotaStop[]>([]);
  nearbyStops = signal<KotaStop[]>([]);
  fromStopId = signal('stp_talwandi');
  toStopId = signal('stp_railway_stn');
  result = signal<any>(null);

  pickerTarget = signal<'from' | 'to' | null>(null);
  pickerQuery = signal('');

  filteredStops = computed(() => {
    const q = this.pickerQuery().trim().toLowerCase();
    if (!q) return this.stops();
    return this.stops().filter(
      (s) =>
        s.name_en.toLowerCase().includes(q) ||
        s.name_hi.toLowerCase().includes(q) ||
        s.aliases.toLowerCase().includes(q) ||
        s.area.toLowerCase().includes(q)
    );
  });

  constructor() {
    addIcons({
      swapVerticalOutline,
      closeOutline,
      busOutline,
      gitCompareOutline,
      chevronForwardOutline,
      timeOutline,
      locationOutline,
      searchOutline,
      calendarOutline,
      navigateCircleOutline,
    });
  }

  ngOnInit(): void {
    this.route.queryParamMap.subscribe((params) => {
      const f = params.get('from');
      const t = params.get('to');
      if (f) this.fromStopId.set(f);
      if (t) this.toStopId.set(t);
      if (this.stops().length > 0) this.search();
    });

    this.api.getStops().subscribe((stops) => {
      this.stops.set(stops);
      this.search();
    });
    this.api.getNearbyStops(this.appState.userLat(), this.appState.userLng()).subscribe({
      next: (ns) => this.nearbyStops.set(ns),
      error: () => {},
    });
  }

  stopName(id: string): string {
    const s = this.stops().find((x) => x.id === id);
    return s ? this.lang.t(s.name_en, s.name_hi) : 'Select Kota Stop';
  }

  openPicker(target: 'from' | 'to'): void {
    this.pickerQuery.set('');
    this.pickerTarget.set(target);
  }

  pickStop(stop: KotaStop): void {
    this.appState.addRecentStop(stop);
    if (this.pickerTarget() === 'from') this.fromStopId.set(stop.id);
    else if (this.pickerTarget() === 'to') this.toStopId.set(stop.id);
    this.pickerTarget.set(null);
    this.search();
  }

  pickStopById(id: string): void {
    const found = this.stops().find((s) => s.id === id);
    if (found) this.pickStop(found);
  }

  swapStops(): void {
    const f = this.fromStopId();
    this.fromStopId.set(this.toStopId());
    this.toStopId.set(f);
    this.search();
  }

  applyPreset(from: string, to: string): void {
    this.fromStopId.set(from);
    this.toStopId.set(to);
    this.search();
  }

  search(): void {
    if (!this.fromStopId() || !this.toStopId() || this.fromStopId() === this.toStopId()) return;
    this.api.planJourney(this.fromStopId(), this.toStopId()).subscribe((res) => {
      this.result.set(res);
      if (res?.fromStop && res?.toStop) {
        this.appState.recordJourneySearch(res.fromStop.id, res.fromStop.name_en, res.toStop.id, res.toStop.name_en);
      }
    });
  }

  openAvailableBuses(): void {
    this.router.navigate(['/available-buses'], {
      queryParams: { from: this.fromStopId(), to: this.toStopId() },
    });
  }

  openAllRoutes(): void {
    this.router.navigate(['/routes']);
  }

  openBusDetails(tripId: string): void {
    this.router.navigate(['/bus', tripId]);
  }

  openTimetable(routeId: string): void {
    this.router.navigate(['/timetable', routeId]);
  }

  startMyJourney(route: any, bus: any): void {
    this.journeySvc.startJourney({
      tripId: bus.tripId,
      busNumber: bus.busNumber,
      busType: bus.busType || 'Electric AC',
      routeId: route.routeId,
      routeNameEn: route.routeNameEn,
      routeNameHi: route.routeNameHi,
      boardingStopId: this.fromStopId(),
      boardingStopName: this.stopName(this.fromStopId()),
      destinationStopId: this.toStopId(),
      destinationStopName: this.stopName(this.toStopId()),
    });
    this.router.navigate(['/active-journey']);
  }
}
