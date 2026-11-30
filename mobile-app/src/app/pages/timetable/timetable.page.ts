import { ChangeDetectionStrategy, Component, OnInit, computed, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ActivatedRoute, Router } from '@angular/router';
import { IonContent, IonIcon } from '@ionic/angular/standalone';
import { addIcons } from 'ionicons';
import {
  arrowBackOutline,
  timeOutline,
  swapHorizontalOutline,
  busOutline,
  calendarOutline,
  sunnyOutline,
  partlySunnyOutline,
  moonOutline,
} from 'ionicons/icons';
import { ApiService } from '../../core/api.service';
import { LangService } from '../../core/lang.service';
import { RouteTimetable } from '../../core/models';
import { KotaBrandHeaderComponent } from '../../shared/kota-brand-header.component';

type PeriodFilter = 'ALL' | 'MORNING' | 'AFTERNOON' | 'EVENING';

@Component({
  selector: 'app-timetable',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [CommonModule, IonContent, IonIcon, KotaBrandHeaderComponent],
  styles: [`
    .wrap { padding: 12px 16px 32px; background: var(--kb-canvas); min-height: calc(100% - 62px); }
    .sub-nav { display: flex; align-items: center; justify-content: space-between; margin-bottom: 12px; gap: 8px; }
    .back-btn { background: transparent; border: none; min-height: 44px; display: inline-flex; align-items: center; gap: 8px; cursor: pointer; padding: 0; }
    .back-btn h1 { margin: 0; font-size: 18px; font-weight: 800; color: var(--kb-ink); }
    .flip-btn {
      min-height: 38px;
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

    .hero {
      background: linear-gradient(135deg, #007554 0%, #055c42 100%);
      color: #ffffff;
      border-radius: 18px;
      padding: 16px;
      margin-bottom: 14px;
    }
    .kpi-grid {
      display: grid;
      grid-template-columns: repeat(3, 1fr);
      gap: 8px;
      margin-top: 12px;
    }
    .kpi-box {
      background: rgba(255, 255, 255, 0.14);
      border-radius: 12px;
      padding: 9px 8px;
      text-align: center;
    }
    .kpi-k { font-size: 10px; opacity: 0.85; font-weight: 700; text-transform: uppercase; }
    .kpi-v { font-size: 14px; font-weight: 800; margin-top: 3px; }

    .sec-h {
      font-size: 12px;
      font-weight: 800;
      color: var(--kb-muted);
      text-transform: uppercase;
      letter-spacing: 0.04em;
      margin: 16px 0 8px;
    }
    .period-tabs { display: flex; gap: 6px; margin-bottom: 10px; overflow-x: auto; }
    .p-tab {
      min-height: 36px;
      padding: 5px 12px;
      border-radius: 999px;
      border: 1px solid var(--kb-border);
      background: var(--kb-surface);
      color: var(--kb-muted);
      font-size: 12px;
      font-weight: 800;
      cursor: pointer;
      white-space: nowrap;
    }
    .p-tab.active { background: var(--kb-brand); color: #ffffff; border-color: var(--kb-brand); }

    .slot-grid {
      display: grid;
      grid-template-columns: repeat(4, 1fr);
      gap: 7px;
      background: var(--kb-surface);
      border: 1px solid var(--kb-border);
      border-radius: 16px;
      padding: 12px;
      box-shadow: var(--kb-shadow-sm);
    }
    .slot-chip {
      padding: 7px 4px;
      border-radius: 10px;
      border: 1px solid #e2ece8;
      background: #f8fbfa;
      text-align: center;
      font-size: 11.5px;
      font-weight: 700;
      color: var(--kb-ink);
    }
    .slot-chip.past { opacity: 0.48; }
    .slot-chip.next {
      background: var(--kb-brand);
      color: #ffffff;
      border-color: var(--kb-brand);
      box-shadow: 0 3px 10px rgba(0, 117, 84, 0.28);
    }

    .stop-card {
      background: var(--kb-surface);
      border: 1px solid var(--kb-border);
      border-radius: 16px;
      overflow: hidden;
      box-shadow: var(--kb-shadow-sm);
    }
    .stop-row {
      padding: 12px 13px;
      border-bottom: 1px solid #edf3f0;
      display: flex;
      justify-content: space-between;
      align-items: center;
      gap: 10px;
    }
    .stop-row:last-child { border-bottom: none; }
    .next-times {
      display: flex;
      flex-wrap: wrap;
      justify-content: flex-end;
      gap: 4px;
      max-width: 50%;
    }
    .t-pill {
      padding: 3px 7px;
      border-radius: 8px;
      background: var(--kb-mint);
      color: var(--kb-brand-hover);
      font-size: 10.5px;
      font-weight: 800;
    }
  `],
  template: `
    <ion-content>
      <app-kota-brand-header></app-kota-brand-header>

      <main class="wrap">
        <div class="sub-nav">
          <button type="button" class="back-btn pressable" (click)="goBack()" aria-label="Back">
            <ion-icon name="arrow-back-outline" style="font-size:22px; color:var(--kb-ink);" aria-hidden="true"></ion-icon>
            <h1>{{ lang.t('Bus Timetable', 'बस समय-सारणी') }}</h1>
          </button>
          @if (tt()?.route?.pairRouteId) {
            <button type="button" class="flip-btn pressable" (click)="switchDirection()">
              <ion-icon name="swap-horizontal-outline" aria-hidden="true"></ion-icon>
              <span>{{ lang.t('Return Route', 'वापसी रूट') }}</span>
            </button>
          }
        </div>

        @if (loading()) {
          <div style="display:flex; flex-direction:column; gap:12px;">
            <div class="kb-skeleton" style="height:140px;"></div>
            <div class="kb-skeleton" style="height:180px;"></div>
          </div>
        } @else {
          @if (tt(); as data) {
          <section class="hero">
            <div style="display:flex; align-items:center; justify-content:space-between; gap:8px;">
              <span class="kb-pill" style="background:rgba(255,255,255,0.20); color:#ffffff;">
                Bus {{ data.route.busNumber }} ({{ data.route.direction }})
              </span>
              @if (data.nextDeparture) {
                <span class="tabular" style="font-size:12px; font-weight:800; color:#fde68a;">
                  Next: {{ data.nextDeparture.time12 }}
                </span>
              }
            </div>
            <h2 style="margin:8px 0 0; font-size:17px; font-weight:800;">
              {{ lang.t(data.route.nameEn, data.route.nameHi) }}
            </h2>

            <div class="kpi-grid tabular">
              <div class="kpi-box">
                <div class="kpi-k">{{ lang.t('First Bus', 'पहली बस') }}</div>
                <div class="kpi-v">{{ data.route.firstBus }}</div>
              </div>
              <div class="kpi-box">
                <div class="kpi-k">{{ lang.t('Last Bus', 'आखिरी बस') }}</div>
                <div class="kpi-v">{{ data.route.lastBus }}</div>
              </div>
              <div class="kpi-box">
                <div class="kpi-k">{{ lang.t('Frequency', 'अंतराल') }}</div>
                <div class="kpi-v">{{ data.route.frequencyMin }} min</div>
              </div>
            </div>
          </section>

          <div class="sec-h">{{ lang.t('Scheduled Departures From Origin', 'प्रारंभिक स्टॉप से प्रस्थान समय') }}</div>

          <div class="period-tabs" role="tablist">
            <button type="button" class="p-tab" [class.active]="period() === 'ALL'" (click)="period.set('ALL')">
              {{ lang.t('All', 'सभी') }} ({{ data.departures.length }})
            </button>
            <button type="button" class="p-tab" [class.active]="period() === 'MORNING'" (click)="period.set('MORNING')">
              {{ lang.t('Morning', 'सुबह') }}
            </button>
            <button type="button" class="p-tab" [class.active]="period() === 'AFTERNOON'" (click)="period.set('AFTERNOON')">
              {{ lang.t('Afternoon', 'दोपहर') }}
            </button>
            <button type="button" class="p-tab" [class.active]="period() === 'EVENING'" (click)="period.set('EVENING')">
              {{ lang.t('Evening', 'शाम') }}
            </button>
          </div>

          <div class="slot-grid tabular">
            @for (d of visibleDepartures(); track d.time24) {
              <div class="slot-chip" [class.past]="d.isPast" [class.next]="d.isNext">
                {{ d.time12 }}
              </div>
            }
          </div>

          <div class="sec-h">{{ lang.t('Stop-Wise Expected Schedule', 'स्टॉप-वाइज समय-सारणी') }}</div>
          <div class="stop-card">
            @for (st of data.stopTimetable; track st.stopId) {
              <div class="stop-row">
                <div style="min-width:0;">
                  <div style="font-size:13.5px; font-weight:800; color:var(--kb-ink);">
                    {{ st.sequence }}. {{ lang.t(st.nameEn, st.nameHi) }}
                  </div>
                  <div class="tabular" style="font-size:11px; color:var(--kb-muted); margin-top:2px;">
                    +{{ st.offsetMin }} min • {{ st.firstBusAtStop }} – {{ st.lastBusAtStop }}
                  </div>
                </div>
                <div class="next-times tabular">
                  @for (tm of st.nextTimes.slice(0, 3); track tm) {
                    <span class="t-pill">{{ tm }}</span>
                  }
                </div>
              </div>
            }
          </div>
          }
        }
      </main>
    </ion-content>
  `,
})
export class TimetablePage implements OnInit {
  private route = inject(ActivatedRoute);
  private router = inject(Router);
  private api = inject(ApiService);
  lang = inject(LangService);

  loading = signal(true);
  tt = signal<RouteTimetable | null>(null);
  period = signal<PeriodFilter>('ALL');

  visibleDepartures = computed(() => {
    const list = this.tt()?.departures || [];
    const p = this.period();
    if (p === 'ALL') return list;
    return list.filter((d) => d.period === p);
  });

  constructor() {
    addIcons({
      arrowBackOutline,
      timeOutline,
      swapHorizontalOutline,
      busOutline,
      calendarOutline,
      sunnyOutline,
      partlySunnyOutline,
      moonOutline,
    });
  }

  ngOnInit(): void {
    this.route.paramMap.subscribe((params) => {
      const id = params.get('routeId') || 'rt_101_up';
      this.loadTimetable(id);
    });
  }

  private loadTimetable(routeId: string): void {
    this.loading.set(true);
    this.api.getRouteTimetable(routeId).subscribe({
      next: (data) => {
        this.tt.set(data);
        this.loading.set(false);
      },
      error: () => this.loading.set(false),
    });
  }

  switchDirection(): void {
    const pair = this.tt()?.route?.pairRouteId;
    if (pair) this.router.navigate(['/timetable', pair]);
  }

  goBack(): void {
    this.router.navigate(['/routes']);
  }
}
