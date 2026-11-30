import { ChangeDetectionStrategy, Component, OnInit, computed, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Router } from '@angular/router';
import { IonContent, IonIcon } from '@ionic/angular/standalone';
import { addIcons } from 'ionicons';
import {
  arrowBackOutline,
  searchOutline,
  busOutline,
  timeOutline,
  calendarOutline,
  gitBranchOutline,
  navigateOutline,
} from 'ionicons/icons';
import { ApiService } from '../../core/api.service';
import { LangService } from '../../core/lang.service';
import { AppStateService } from '../../core/app-state.service';
import { RouteSummary } from '../../core/models';
import { KotaBrandHeaderComponent } from '../../shared/kota-brand-header.component';
import { StateFeedbackComponent } from '../../shared/state-feedback.component';

@Component({
  selector: 'app-routes',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [CommonModule, FormsModule, IonContent, IonIcon, KotaBrandHeaderComponent, StateFeedbackComponent],
  styles: [`
    .wrap { padding: 12px 16px 32px; background: var(--kb-canvas); min-height: calc(100% - 62px); }
    .sub-nav { display: flex; align-items: center; gap: 8px; margin-bottom: 12px; }
    .back-btn { background: transparent; border: none; min-height: 44px; display: inline-flex; align-items: center; gap: 8px; cursor: pointer; padding: 0; }
    .back-btn h1 { margin: 0; font-size: 18px; font-weight: 800; color: var(--kb-ink); }

    .search-box {
      position: relative;
      margin-bottom: 12px;
    }
    .search-box ion-icon {
      position: absolute;
      left: 14px;
      top: 50%;
      transform: translateY(-50%);
      font-size: 19px;
      color: var(--kb-brand);
      pointer-events: none;
    }
    .search-input {
      width: 100%;
      min-height: 48px;
      padding: 10px 14px 10px 42px;
      border-radius: 14px;
      border: 1.6px solid var(--kb-brand);
      background: var(--kb-surface);
      font-size: 15px;
      font-weight: 600;
      color: var(--kb-ink);
      box-sizing: border-box;
    }

    .sec-lbl {
      font-size: 11px;
      font-weight: 800;
      color: var(--kb-muted);
      text-transform: uppercase;
      letter-spacing: 0.05em;
      margin: 10px 0 8px;
      display: flex;
      align-items: center;
      gap: 5px;
    }
    .recent-chips { display: flex; flex-wrap: wrap; gap: 8px; margin-bottom: 12px; }
    .r-chip {
      min-height: 36px;
      padding: 5px 12px;
      border-radius: 999px;
      border: 1px solid var(--kb-border);
      background: var(--kb-surface);
      color: var(--kb-ink);
      font-size: 12px;
      font-weight: 700;
      cursor: pointer;
    }
    .r-chip.active { background: var(--kb-brand); color: #ffffff; border-color: var(--kb-brand); }

    .route-card {
      background: var(--kb-surface);
      border: 1px solid var(--kb-border);
      border-radius: 16px;
      padding: 14px;
      margin-bottom: 12px;
      box-shadow: var(--kb-shadow-sm);
    }
    .rc-head { display: flex; align-items: center; justify-content: space-between; gap: 10px; }
    .rc-num {
      padding: 6px 12px;
      border-radius: 11px;
      color: #ffffff;
      font-size: 14px;
      font-weight: 800;
      display: inline-flex;
      align-items: center;
      gap: 6px;
    }
    .rc-title { font-size: 14.5px; font-weight: 800; color: var(--kb-ink); margin-top: 8px; }
    .rc-meta { font-size: 12px; color: var(--kb-muted); margin-top: 3px; }
    .rc-actions { display: flex; gap: 8px; margin-top: 12px; }
    .btn-primary {
      flex: 1;
      min-height: 42px;
      border: none;
      border-radius: 11px;
      background: var(--kb-brand);
      color: #ffffff;
      font-size: 12px;
      font-weight: 800;
      display: inline-flex;
      align-items: center;
      justify-content: center;
      gap: 5px;
      cursor: pointer;
    }
    .btn-sec {
      flex: 1;
      min-height: 42px;
      border: 1px solid var(--kb-border);
      border-radius: 11px;
      background: #f4f8f6;
      color: var(--kb-ink);
      font-size: 12px;
      font-weight: 700;
      display: inline-flex;
      align-items: center;
      justify-content: center;
      gap: 5px;
      cursor: pointer;
    }
  `],
  template: `
    <ion-content>
      <app-kota-brand-header></app-kota-brand-header>

      <main class="wrap">
        <div class="sub-nav">
          <button type="button" class="back-btn pressable" (click)="goBack()" aria-label="Back to home">
            <ion-icon name="arrow-back-outline" style="font-size:22px; color:var(--kb-ink);" aria-hidden="true"></ion-icon>
            <h1>{{ lang.t('Search Bus No. & All Routes', 'बस नंबर व सभी रूट') }}</h1>
          </button>
        </div>

        <div class="search-box">
          <ion-icon name="search-outline" aria-hidden="true"></ion-icon>
          <input
            class="search-input"
            type="search"
            [ngModel]="query()"
            (ngModelChange)="onQueryChange($event)"
            [placeholder]="lang.t('Search bus no. (101, 105, 108) or route...', 'बस नंबर (101, 105, 108) या रूट खोजें...')"
            aria-label="Search by bus number or route name"
          />
        </div>

        <div class="sec-lbl">
          <ion-icon name="time-outline" aria-hidden="true"></ion-icon>
          <span>{{ lang.t('Recent Bus Searches', 'हाल की बस खोजें') }}</span>
        </div>
        <div class="recent-chips">
          <button type="button" class="r-chip" [class.active]="query() === ''" (click)="query.set('')">
            {{ lang.t('All Routes', 'सभी रूट') }}
          </button>
          @for (rb of appState.recentBusSearches(); track rb) {
            <button type="button" class="r-chip" [class.active]="query() === rb" (click)="pickRecent(rb)">
              Bus {{ rb }}
            </button>
          }
        </div>

        @if (loading()) {
          <div style="display:flex; flex-direction:column; gap:10px;">
            <div class="kb-skeleton" style="height:126px;"></div>
            <div class="kb-skeleton" style="height:126px;"></div>
          </div>
        } @else if (filteredRoutes().length === 0) {
          <app-state-feedback
            type="no-bus"
            [title]="lang.t('No Matching Route Found', 'कोई रूट नहीं मिला')"
            [message]="lang.t('Try searching bus numbers 101, 105, or 108, or clear your search filter.', '101, 105 या 108 खोजें या फिल्टर साफ़ करें।')"
            [primaryLabel]="lang.t('Show All Routes', 'सभी रूट दिखाएं')"
            (primaryAction)="query.set('')">
          </app-state-feedback>
        } @else {
          @for (r of filteredRoutes(); track r.id) {
            <div class="route-card">
              <div class="rc-head">
                <div style="display:flex; align-items:center; gap:7px;">
                  <span class="rc-num" [style.background]="r.color || '#007554'">
                    <ion-icon name="bus-outline" aria-hidden="true"></ion-icon>
                    Bus {{ r.bus_number }}
                  </span>
                  <span class="kb-pill kb-pill-slate">{{ r.direction }}</span>
                </div>
                <span class="kb-pill" [ngClass]="r.activeTrips.length ? 'kb-pill-mint' : 'kb-pill-warn'">
                  {{ r.activeTrips.length ? (r.activeTrips.length + ' Live') : 'Scheduled' }}
                </span>
              </div>

              <div class="rc-title">{{ lang.t(r.name_en, r.name_hi) }}</div>
              <div class="rc-meta tabular">
                {{ r.first_bus }} – {{ r.last_bus }} • Every {{ r.frequency_min }} min • ~{{ r.avg_duration_min }} min trip
              </div>

              <div class="rc-actions">
                @if (r.activeTrips.length > 0) {
                  <button type="button" class="btn-primary pressable" (click)="openBus(r.activeTrips[0].tripId, r.bus_number)">
                    <ion-icon name="navigate-outline" aria-hidden="true"></ion-icon>
                    <span>{{ lang.t('Live Bus', 'लाइव बस') }}</span>
                  </button>
                }
                <button type="button" class="btn-sec pressable" (click)="openStops(r)">
                  <ion-icon name="git-branch-outline" aria-hidden="true"></ion-icon>
                  <span>{{ lang.t('All Stops', 'सभी स्टॉप') }}</span>
                </button>
                <button type="button" class="btn-sec pressable" (click)="openTimetable(r.id, r.bus_number)">
                  <ion-icon name="calendar-outline" aria-hidden="true"></ion-icon>
                  <span>{{ lang.t('Timetable', 'टाइमटेबल') }}</span>
                </button>
              </div>
            </div>
          }
        }
      </main>
    </ion-content>
  `,
})
export class RoutesPage implements OnInit {
  private api = inject(ApiService);
  private router = inject(Router);
  lang = inject(LangService);
  appState = inject(AppStateService);

  loading = signal(true);
  routes = signal<RouteSummary[]>([]);
  query = signal('');

  filteredRoutes = computed(() => {
    const q = this.query().trim().toLowerCase();
    if (!q) return this.routes();
    return this.routes().filter(
      (r) =>
        r.bus_number.toLowerCase().includes(q) ||
        r.code.toLowerCase().includes(q) ||
        r.name_en.toLowerCase().includes(q) ||
        (r.name_hi || '').toLowerCase().includes(q)
    );
  });

  constructor() {
    addIcons({ arrowBackOutline, searchOutline, busOutline, timeOutline, calendarOutline, gitBranchOutline, navigateOutline });
  }

  ngOnInit(): void {
    this.api.getRoutes().subscribe({
      next: (list) => {
        this.routes.set(list);
        this.loading.set(false);
      },
      error: () => this.loading.set(false),
    });
  }

  onQueryChange(val: string): void {
    this.query.set(val);
  }

  pickRecent(busNo: string): void {
    this.query.set(busNo);
  }

  goBack(): void {
    this.router.navigate(['/tabs/home']);
  }

  openBus(tripId: string, busNo: string): void {
    this.appState.addRecentBusSearch(busNo);
    this.router.navigate(['/bus', tripId]);
  }

  openStops(r: RouteSummary): void {
    this.appState.addRecentBusSearch(r.bus_number);
    if (r.activeTrips.length > 0) {
      this.router.navigate(['/route-stops', r.activeTrips[0].tripId]);
    } else {
      this.router.navigate(['/route-stops/route', r.id]);
    }
  }

  openTimetable(routeId: string, busNo: string): void {
    this.appState.addRecentBusSearch(busNo);
    this.router.navigate(['/timetable', routeId]);
  }
}
