import { ChangeDetectionStrategy, Component, OnDestroy, OnInit, effect, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ActivatedRoute, Router } from '@angular/router';
import { IonContent, IonIcon } from '@ionic/angular/standalone';
import { addIcons } from 'ionicons';
import {
  arrowBackOutline,
  checkmarkCircle,
  calendarOutline,
  navigateOutline,
  timeOutline,
} from 'ionicons/icons';
import { ApiService } from '../../core/api.service';
import { SocketService } from '../../core/socket.service';
import { LangService } from '../../core/lang.service';
import { LiveTripSnapshot, TimelineStop } from '../../core/models';
import { KotaBrandHeaderComponent } from '../../shared/kota-brand-header.component';

@Component({
  selector: 'app-route-stops',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [CommonModule, IonContent, IonIcon, KotaBrandHeaderComponent],
  styles: [`
    .wrap { padding: 12px 16px 32px; background: var(--kb-canvas); min-height: calc(100% - 62px); }
    .sub-nav { display: flex; align-items: center; justify-content: space-between; margin-bottom: 12px; gap: 8px; }
    .back-btn { background: transparent; border: none; min-height: 44px; display: inline-flex; align-items: center; gap: 8px; cursor: pointer; padding: 0; }
    .back-btn h1 { margin: 0; font-size: 18px; font-weight: 800; color: var(--kb-ink); }
    .pill-link {
      min-height: 36px;
      padding: 6px 12px;
      border-radius: 999px;
      border: 1px solid var(--kb-mint-border);
      background: var(--kb-mint);
      color: var(--kb-brand-hover);
      font-size: 12px;
      font-weight: 800;
      display: inline-flex;
      align-items: center;
      gap: 5px;
      cursor: pointer;
    }

    .summary-card {
      background: linear-gradient(135deg, #007554 0%, #055c42 100%);
      color: #ffffff;
      border-radius: 16px;
      padding: 15px 16px;
      margin-bottom: 14px;
    }
    .legend {
      display: flex;
      gap: 12px;
      flex-wrap: wrap;
      font-size: 11.5px;
      font-weight: 700;
      color: var(--kb-muted);
      margin-bottom: 10px;
    }
    .leg-item { display: inline-flex; align-items: center; gap: 5px; }
    .leg-dot { width: 10px; height: 10px; border-radius: 50%; display: inline-block; }

    .stops-card {
      background: var(--kb-surface);
      border: 1px solid var(--kb-border);
      border-radius: 18px;
      padding: 14px 12px;
      box-shadow: var(--kb-shadow-sm);
    }
    .stop-row {
      width: 100%;
      background: transparent;
      border: none;
      display: flex;
      align-items: stretch;
      justify-content: space-between;
      gap: 12px;
      padding: 8px 6px;
      min-height: 58px;
      text-align: left;
      cursor: pointer;
      border-radius: 12px;
    }
    .stop-row.current { background: var(--kb-mint); }
    .spine-col {
      width: 24px;
      display: flex;
      flex-direction: column;
      align-items: center;
      flex-shrink: 0;
      padding-top: 4px;
    }
    .line-seg {
      width: 3px;
      flex: 1;
      min-height: 22px;
      background: #cbd5e1;
      margin-top: 3px;
      border-radius: 99px;
    }
    .line-seg.done { background: var(--kb-brand); }
    .ring-cur {
      width: 17px;
      height: 17px;
      border-radius: 50%;
      border: 4px solid var(--kb-brand);
      background: #ffffff;
      box-shadow: 0 0 0 4px rgba(0, 117, 84, 0.18);
    }
    .ring-up {
      width: 14px;
      height: 14px;
      border-radius: 50%;
      border: 2.5px solid #94a3b8;
      background: #ffffff;
    }
    .stop-main { flex: 1; min-width: 0; }
    .stop-title { font-size: 14.5px; font-weight: 800; color: var(--kb-ink); }
    .stop-title.dep { color: #475569; font-weight: 600; }
    .stop-sub { font-size: 11.5px; color: var(--kb-muted); margin-top: 2px; }
    .time-col { text-align: right; flex-shrink: 0; }
    .eta-txt { font-size: 13.5px; font-weight: 800; color: var(--kb-amber-text); }
    .clock-txt { font-size: 11px; font-weight: 700; color: var(--kb-muted); margin-top: 2px; }
  `],
  template: `
    <ion-content>
      <app-kota-brand-header></app-kota-brand-header>

      <main class="wrap">
        <div class="sub-nav">
          <button type="button" class="back-btn pressable" (click)="goBack()" aria-label="Back">
            <ion-icon name="arrow-back-outline" style="font-size:22px; color:var(--kb-ink);" aria-hidden="true"></ion-icon>
            <h1>{{ lang.t('Complete Route & Stops', 'पूरा रूट व सभी स्टॉप') }}</h1>
          </button>
          @if (routeId()) {
            <button type="button" class="pill-link pressable" (click)="openTimetable()">
              <ion-icon name="calendar-outline" aria-hidden="true"></ion-icon>
              <span>{{ lang.t('Schedule', 'समय-सारणी') }}</span>
            </button>
          }
        </div>

        <div class="summary-card">
          <div style="display:flex; justify-content:space-between; align-items:center; gap:8px;">
            <span class="kb-pill" style="background:rgba(255,255,255,0.20); color:#ffffff;">
              Bus {{ busNumber() }}
            </span>
            <span class="tabular" style="font-size:12px; font-weight:700; opacity:0.9;">
              {{ stops().length }} {{ lang.t('Stops Total', 'कुल स्टॉप') }}
            </span>
          </div>
          <div style="font-size:17px; font-weight:800; margin-top:8px;">{{ routeTitle() }}</div>
          @if (trip(); as t) {
            <div style="font-size:12px; opacity:0.9; margin-top:4px;">
              {{ t.currentLocationLabel }} • {{ t.busStatusLabel }}
            </div>
          }
        </div>

        <div class="legend">
          <span class="leg-item"><span class="leg-dot" style="background:var(--kb-brand);"></span>{{ lang.t('Departed', 'छूट चुका') }}</span>
          <span class="leg-item"><span class="leg-dot" style="border:3px solid var(--kb-brand); background:#fff;"></span>{{ lang.t('Current / Next', 'वर्तमान / अगला') }}</span>
          <span class="leg-item"><span class="leg-dot" style="border:2px solid #94a3b8; background:#fff;"></span>{{ lang.t('Upcoming', 'आगामी') }}</span>
        </div>

        <section class="stops-card" aria-label="All route stops">
          @for (s of stops(); track s.stopId; let last = $last) {
            <button
              type="button"
              class="stop-row pressable"
              [class.current]="s.status === 'AT_STOP' || isNext(s)"
              (click)="openStop(s.stopId)"
            >
              <div class="spine-col" aria-hidden="true">
                @if (s.status === 'DEPARTED') {
                  <ion-icon name="checkmark-circle" style="font-size:19px; color:var(--kb-brand);"></ion-icon>
                } @else if (s.status === 'AT_STOP' || isNext(s)) {
                  <div class="ring-cur"></div>
                } @else {
                  <div class="ring-up"></div>
                }
                @if (!last) {
                  <div class="line-seg" [class.done]="s.status === 'DEPARTED'"></div>
                }
              </div>

              <div class="stop-main">
                <div class="stop-title" [class.dep]="s.status === 'DEPARTED'">
                  {{ s.sequence }}. {{ lang.t(s.nameEn, s.nameHi) }}
                </div>
                <div class="stop-sub">
                  {{ s.area }} • {{ s.status === 'DEPARTED' ? lang.t('Departed', 'निकल चुकी') : (s.status === 'AT_STOP' ? lang.t('Bus at stop now', 'बस स्टॉप पर है') : lang.t('Upcoming stop', 'आगामी स्टॉप')) }}
                </div>
              </div>

              <div class="time-col tabular">
                @if (s.status === 'DEPARTED') {
                  <div class="eta-txt" style="color:#64748b;">{{ lang.t('Passed', 'छूटा') }}</div>
                  <div class="clock-txt">{{ formatClock(s.actualTime) || '—' }}</div>
                } @else if (s.status === 'AT_STOP') {
                  <div class="eta-txt" style="color:var(--kb-brand);">Now</div>
                  <div class="clock-txt">{{ formatClock(s.expectedArrivalIso) }}</div>
                } @else {
                  <div class="eta-txt">{{ s.etaMinutes > 0 ? (s.etaMinutes + ' min') : ('+' + s.sequence * 4 + 'm') }}</div>
                  <div class="clock-txt">{{ formatClock(s.expectedArrivalIso) || 'Scheduled' }}</div>
                }
              </div>
            </button>
          }
        </section>

        @if (tripId()) {
          <button
            type="button"
            class="pressable"
            (click)="openLiveMap()"
            style="width:100%; min-height:48px; margin-top:14px; border:none; border-radius:14px; background:var(--kb-brand); color:#fff; font-size:15px; font-weight:800; display:flex; align-items:center; justify-content:center; gap:8px; cursor:pointer;"
          >
            <ion-icon name="navigate-outline" aria-hidden="true"></ion-icon>
            <span>{{ lang.t('Open Live Tracking Map', 'लाइव ट्रैकिंग मैप खोलें') }}</span>
          </button>
        }
      </main>
    </ion-content>
  `,
})
export class RouteStopsPage implements OnInit, OnDestroy {
  private route = inject(ActivatedRoute);
  private router = inject(Router);
  private api = inject(ApiService);
  private socket = inject(SocketService);
  lang = inject(LangService);

  tripId = signal('');
  routeId = signal('');
  busNumber = signal('');
  routeTitle = signal('');
  trip = signal<LiveTripSnapshot | null>(null);
  stops = signal<TimelineStop[]>([]);

  constructor() {
    addIcons({ arrowBackOutline, checkmarkCircle, calendarOutline, navigateOutline, timeOutline });

    effect(() => {
      const live = this.socket.activeTrip();
      if (live && live.tripId === this.tripId()) {
        this.trip.set(live);
        this.stops.set(live.timeline);
      }
    });
  }

  ngOnInit(): void {
    this.route.paramMap.subscribe((params) => {
      const tid = params.get('tripId');
      const rid = params.get('routeId');
      if (tid) {
        this.tripId.set(tid);
        this.api.getTripLive(tid).subscribe((snap) => {
          this.trip.set(snap);
          this.routeId.set(snap.routeId);
          this.busNumber.set(snap.busNumber);
          this.routeTitle.set(this.lang.t(snap.routeNameEn, snap.routeNameHi || snap.routeNameEn));
          this.stops.set(snap.timeline);
        });
        this.socket.subscribeTrip(tid);
      } else if (rid) {
        this.routeId.set(rid);
        this.api.getRouteDetail(rid).subscribe((res) => {
          const r = res.route;
          this.busNumber.set(r.bus_number);
          this.routeTitle.set(this.lang.t(r.name_en, r.name_hi));
          const now = Date.now();
          this.stops.set(
            (r.stops || []).map((s: any) => ({
              stopId: s.id,
              code: s.code,
              nameEn: s.name_en,
              nameHi: s.name_hi,
              area: s.area,
              lat: s.lat,
              lng: s.lng,
              sequence: s.stop_sequence,
              distanceFromStartM: s.distance_from_start_m,
              status: 'UPCOMING',
              actualTime: null,
              etaSec: (s.expected_offset_min || 0) * 60,
              etaMinutes: s.expected_offset_min || 0,
              expectedArrivalIso: new Date(now + (s.expected_offset_min || 0) * 60000).toISOString(),
            }))
          );
        });
      }
    });
  }

  ngOnDestroy(): void {
    if (this.tripId()) this.socket.unsubscribeTrip(this.tripId());
  }

  isNext(s: TimelineStop): boolean {
    return this.trip()?.nextStop?.stopId === s.stopId;
  }

  formatClock(iso: string | null): string {
    if (!iso) return '';
    try {
      return new Date(iso).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
    } catch {
      return '';
    }
  }

  goBack(): void {
    if (this.tripId()) this.router.navigate(['/track', this.tripId()]);
    else this.router.navigate(['/routes']);
  }

  openStop(stopId: string): void {
    this.router.navigate(['/stop', stopId]);
  }

  openTimetable(): void {
    if (this.routeId()) this.router.navigate(['/timetable', this.routeId()]);
  }

  openLiveMap(): void {
    if (this.tripId()) this.router.navigate(['/track', this.tripId()]);
  }
}
