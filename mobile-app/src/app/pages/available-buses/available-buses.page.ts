import { ChangeDetectionStrategy, Component, OnInit, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ActivatedRoute, Router } from '@angular/router';
import { IonContent, IonIcon } from '@ionic/angular/standalone';
import { addIcons } from 'ionicons';
import {
  arrowBackOutline,
  busOutline,
  gitCompareOutline,
  timeOutline,
  calendarOutline,
  chevronForwardOutline,
  navigateCircleOutline,
} from 'ionicons/icons';
import { ApiService } from '../../core/api.service';
import { LangService } from '../../core/lang.service';
import { ActiveJourneyService } from '../../core/active-journey.service';
import { KotaBrandHeaderComponent } from '../../shared/kota-brand-header.component';
import { StateFeedbackComponent } from '../../shared/state-feedback.component';

@Component({
  selector: 'app-available-buses',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [CommonModule, IonContent, IonIcon, KotaBrandHeaderComponent, StateFeedbackComponent],
  styles: [`
    .wrap { padding: 12px 16px 32px; background: var(--kb-canvas); min-height: calc(100% - 62px); }
    .sub-nav { display: flex; align-items: center; justify-content: space-between; margin-bottom: 12px; }
    .back-btn { background: transparent; border: none; min-height: 44px; display: inline-flex; align-items: center; gap: 8px; cursor: pointer; padding: 0; }
    .back-btn h1 { margin: 0; font-size: 18px; font-weight: 800; color: var(--kb-ink); }
    .route-banner {
      background: linear-gradient(135deg, #007554 0%, #055c42 100%);
      color: #ffffff;
      border-radius: 16px;
      padding: 14px 16px;
      margin-bottom: 14px;
    }
    .filter-row { display: flex; gap: 8px; margin-bottom: 14px; }
    .f-pill {
      min-height: 36px;
      padding: 6px 14px;
      border-radius: 999px;
      border: 1px solid var(--kb-border);
      background: var(--kb-surface);
      color: var(--kb-muted);
      font-size: 12px;
      font-weight: 800;
      cursor: pointer;
    }
    .f-pill.active { background: var(--kb-brand); color: #ffffff; border-color: var(--kb-brand); }
    .bus-card {
      background: var(--kb-surface);
      border: 1px solid var(--kb-border);
      border-radius: 16px;
      padding: 14px;
      margin-bottom: 12px;
      box-shadow: var(--kb-shadow-sm);
    }
    .card-top { display: flex; justify-content: space-between; align-items: flex-start; gap: 10px; }
    .bus-badge {
      display: inline-flex;
      align-items: center;
      gap: 6px;
      padding: 5px 11px;
      border-radius: 10px;
      background: var(--kb-mint);
      color: var(--kb-brand-hover);
      font-size: 14px;
      font-weight: 800;
    }
    .meta-grid {
      display: grid;
      grid-template-columns: repeat(3, 1fr);
      gap: 8px;
      background: #f4f8f6;
      border-radius: 12px;
      padding: 10px;
      margin: 12px 0;
      text-align: center;
    }
    .mk { font-size: 10px; font-weight: 700; color: var(--kb-muted); text-transform: uppercase; }
    .mv { font-size: 14px; font-weight: 800; color: var(--kb-ink); margin-top: 2px; }
    .btn-row { display: flex; gap: 8px; }
    .btn-main {
      flex: 1;
      min-height: 44px;
      border: none;
      border-radius: 12px;
      background: var(--kb-brand);
      color: #ffffff;
      font-size: 13px;
      font-weight: 800;
      cursor: pointer;
    }
    .btn-outline {
      flex: 1;
      min-height: 44px;
      border: 1px solid var(--kb-border);
      border-radius: 12px;
      background: var(--kb-surface);
      color: var(--kb-ink);
      font-size: 13px;
      font-weight: 700;
      cursor: pointer;
    }
  `],
  template: `
    <ion-content>
      <app-kota-brand-header></app-kota-brand-header>

      <main class="wrap">
        <div class="sub-nav">
          <button type="button" class="back-btn pressable" (click)="goBack()" aria-label="Back to journey search">
            <ion-icon name="arrow-back-outline" style="font-size:22px; color:var(--kb-ink);" aria-hidden="true"></ion-icon>
            <h1>{{ lang.t('Available Buses', 'उपलब्ध बसें') }}</h1>
          </button>
        </div>

        @if (loading()) {
          <div style="display:flex; flex-direction:column; gap:12px;">
            <div class="kb-skeleton" style="height:82px;"></div>
            <div class="kb-skeleton" style="height:140px;"></div>
            <div class="kb-skeleton" style="height:140px;"></div>
          </div>
        } @else {
          @if (plan(); as p) {
          <div class="route-banner">
            <div style="font-size:11px; font-weight:700; opacity:0.85; text-transform:uppercase;">
              {{ lang.t('Matching Kota Electric Buses', 'मिलान वाली कोटा इलेक्ट्रिक बसें') }}
            </div>
            <div style="font-size:16px; font-weight:800; margin-top:4px;">
              {{ p.fromStop?.name_en || fromId() }} → {{ p.toStop?.name_en || toId() }}
            </div>
          </div>

          <div class="filter-row" role="tablist">
            <button type="button" class="f-pill" [class.active]="tab() === 'all'" (click)="tab.set('all')">
              {{ lang.t('All', 'सभी') }} ({{ p.direct.length + p.interchanges.length }})
            </button>
            <button type="button" class="f-pill" [class.active]="tab() === 'direct'" (click)="tab.set('direct')">
              {{ lang.t('Direct', 'सीधी बस') }} ({{ p.direct.length }})
            </button>
            <button type="button" class="f-pill" [class.active]="tab() === 'connecting'" (click)="tab.set('connecting')">
              {{ lang.t('Connecting', 'कनेक्टिंग') }} ({{ p.interchanges.length }})
            </button>
          </div>

          @if (p.direct.length === 0 && p.interchanges.length === 0) {
            <app-state-feedback
              type="no-bus"
              [primaryLabel]="lang.t('Explore All Routes', 'सभी रूट देखें')"
              [secondaryLabel]="lang.t('Change Stops', 'स्टॉप बदलें')"
              (primaryAction)="openRoutes()"
              (secondaryAction)="goBack()">
            </app-state-feedback>
          }

          @if (tab() !== 'connecting') {
            @for (r of p.direct; track r.routeId) {
              <div class="bus-card">
                <div class="card-top">
                  <div>
                    <div style="display:flex; align-items:center; gap:6px; flex-wrap:wrap;">
                      <span class="bus-badge">
                        <ion-icon name="bus-outline" aria-hidden="true"></ion-icon>
                        Bus {{ r.busNumber }}
                      </span>
                      <span class="kb-pill kb-pill-mint">{{ lang.t('Direct Bus', 'सीधी बस') }}</span>
                    </div>
                    <div style="font-size:14px; font-weight:800; color:var(--kb-ink); margin-top:6px;">
                      {{ lang.t(r.routeNameEn, r.routeNameHi) }}
                    </div>
                  </div>
                  <div class="tabular" style="text-align:right;">
                    <div style="font-size:18px; font-weight:800; color:var(--kb-amber-text);">
                      {{ r.isLive ? (r.nextEtaMin === 0 ? 'Now' : r.nextEtaMin + ' min') : 'Sched.' }}
                    </div>
                    <div style="font-size:11px; font-weight:700; color:var(--kb-brand);">
                      {{ r.isLive ? 'LIVE GPS' : 'Every ' + r.frequencyMin + 'm' }}
                    </div>
                  </div>
                </div>

                <div class="meta-grid tabular">
                  <div>
                    <div class="mk">{{ lang.t('Duration', 'समय') }}</div>
                    <div class="mv">~{{ r.rideMinutes }} min</div>
                  </div>
                  <div>
                    <div class="mk">{{ lang.t('Stops', 'स्टॉप') }}</div>
                    <div class="mv">{{ r.stopsCount }}</div>
                  </div>
                  <div>
                    <div class="mk">{{ lang.t('Frequency', 'अंतराल') }}</div>
                    <div class="mv">{{ r.frequencyMin }} min</div>
                  </div>
                </div>

                @if (r.liveBuses.length > 0) {
                  <div class="btn-row">
                    <button type="button" class="btn-outline pressable" (click)="openBusDetails(r.liveBuses[0].tripId)">
                      {{ lang.t('Bus Details', 'बस विवरण') }}
                    </button>
                    <button type="button" class="btn-main pressable" (click)="startJourney(r, r.liveBuses[0])">
                      {{ lang.t('Start Journey', 'यात्रा शुरू करें') }}
                    </button>
                  </div>
                } @else {
                  <div class="btn-row">
                    <button type="button" class="btn-outline pressable" (click)="openTimetable(r.routeId)">
                      {{ lang.t('View Timetable', 'समय-सारणी देखें') }}
                    </button>
                  </div>
                }
              </div>
            }
          }

          @if (tab() !== 'direct') {
            @for (opt of p.interchanges; track opt.transferStop?.id + opt.leg1.routeId + opt.leg2.routeId) {
              <div class="bus-card" style="border-style:dashed; border-width:1.5px;">
                <div class="card-top">
                  <div style="display:flex; align-items:center; gap:6px; flex-wrap:wrap;">
                    <span class="bus-badge" style="background:#fef3c7; color:#92400e;">
                      <ion-icon name="git-compare-outline" aria-hidden="true"></ion-icon>
                      Bus {{ opt.leg1.busNumber }} → Bus {{ opt.leg2.busNumber }}
                    </span>
                    <span class="kb-pill kb-pill-warn">{{ lang.t('1 Interchange', '1 बदलाव') }}</span>
                  </div>
                  <div class="tabular" style="font-size:15px; font-weight:800; color:var(--kb-brand-hover);">
                    ~{{ opt.totalEstimatedMin }} min
                  </div>
                </div>

                <div style="font-size:13px; color:var(--kb-ink); font-weight:700; margin:10px 0 4px;">
                  {{ lang.t('Change bus at', 'यहाँ बस बदलें') }}: {{ opt.transferStop?.name_en }}
                </div>
                <div style="font-size:12px; color:var(--kb-muted); line-height:1.5; margin-bottom:12px;">
                  Leg 1: Bus {{ opt.leg1.busNumber }} ({{ opt.leg1.fromStop }} → {{ opt.leg1.toStop }}, ~{{ opt.leg1.rideMin }}m)<br />
                  Leg 2: Bus {{ opt.leg2.busNumber }} ({{ opt.leg2.fromStop }} → {{ opt.leg2.toStop }}, ~{{ opt.leg2.rideMin }}m)
                </div>

                <div class="btn-row">
                  @if (opt.leg1.liveTripId) {
                    <button type="button" class="btn-main pressable" (click)="openBusDetails(opt.leg1.liveTripId)">
                      {{ lang.t('Track Leg 1 Bus', 'पहली बस ट्रैक करें') }}
                    </button>
                  }
                  <button type="button" class="btn-outline pressable" (click)="openTimetable(opt.leg2.routeId)">
                    {{ lang.t('Leg 2 Schedule', 'दूसरी बस समय') }}
                  </button>
                </div>
              </div>
            }
          }
          }
        }
      </main>
    </ion-content>
  `,
})
export class AvailableBusesPage implements OnInit {
  private route = inject(ActivatedRoute);
  private router = inject(Router);
  private api = inject(ApiService);
  private journeySvc = inject(ActiveJourneyService);
  lang = inject(LangService);

  fromId = signal('stp_talwandi');
  toId = signal('stp_railway_stn');
  tab = signal<'all' | 'direct' | 'connecting'>('all');
  loading = signal(true);
  plan = signal<any>(null);

  constructor() {
    addIcons({
      arrowBackOutline,
      busOutline,
      gitCompareOutline,
      timeOutline,
      calendarOutline,
      chevronForwardOutline,
      navigateCircleOutline,
    });
  }

  ngOnInit(): void {
    this.route.queryParamMap.subscribe((q) => {
      const f = q.get('from') || 'stp_talwandi';
      const t = q.get('to') || 'stp_railway_stn';
      this.fromId.set(f);
      this.toId.set(t);
      this.loading.set(true);
      this.api.planJourney(f, t).subscribe({
        next: (res) => {
          this.plan.set(res);
          this.loading.set(false);
        },
        error: () => this.loading.set(false),
      });
    });
  }

  goBack(): void {
    this.router.navigate(['/tabs/search'], { queryParams: { from: this.fromId(), to: this.toId() } });
  }

  openRoutes(): void {
    this.router.navigate(['/routes']);
  }

  openBusDetails(tripId: string): void {
    this.router.navigate(['/bus', tripId]);
  }

  openTimetable(routeId: string): void {
    this.router.navigate(['/timetable', routeId]);
  }

  startJourney(route: any, bus: any): void {
    const p = this.plan();
    this.journeySvc.startJourney({
      tripId: bus.tripId,
      busNumber: bus.busNumber,
      busType: bus.busType || 'Electric AC',
      routeId: route.routeId,
      routeNameEn: route.routeNameEn,
      routeNameHi: route.routeNameHi,
      boardingStopId: p?.fromStop?.id || this.fromId(),
      boardingStopName: p?.fromStop?.name_en || 'Boarding Stop',
      destinationStopId: p?.toStop?.id || this.toId(),
      destinationStopName: p?.toStop?.name_en || 'Destination',
    });
    this.router.navigate(['/active-journey']);
  }
}
