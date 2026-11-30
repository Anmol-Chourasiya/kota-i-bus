import { ChangeDetectionStrategy, Component, OnInit, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ActivatedRoute, Router } from '@angular/router';
import { IonContent, IonIcon, IonToast } from '@ionic/angular/standalone';
import { addIcons } from 'ionicons';
import { arrowBackOutline, starOutline, busOutline, calendarOutline, chevronForwardOutline } from 'ionicons/icons';
import { ApiService } from '../../core/api.service';
import { LangService } from '../../core/lang.service';
import { KotaBrandHeaderComponent } from '../../shared/kota-brand-header.component';
import { KotaMapComponent } from '../../shared/kota-map.component';
import { StateFeedbackComponent } from '../../shared/state-feedback.component';

@Component({
  selector: 'app-stop-board',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [CommonModule, IonContent, IonIcon, IonToast, KotaBrandHeaderComponent, KotaMapComponent, StateFeedbackComponent],
  styles: [`
    .wrap { padding: 12px 16px 28px; background: var(--kb-canvas); min-height: calc(100% - 62px); }
    .sub-nav { display: flex; align-items: center; justify-content: space-between; margin-bottom: 12px; }
    .back-btn { background: transparent; border: none; min-height: 44px; display: inline-flex; align-items: center; gap: 8px; cursor: pointer; padding: 0; }
    .back-btn h1 { margin: 0; font-size: 18px; font-weight: 800; color: var(--kb-ink); }
    .save-btn { width: 44px; height: 44px; border-radius: 12px; background: var(--kb-surface); border: 1px solid var(--kb-border); display: flex; align-items: center; justify-content: center; color: var(--kb-brand); font-size: 19px; cursor: pointer; }
    .stop-hero {
      background: linear-gradient(135deg, #007554 0%, #055c42 100%);
      color: #ffffff;
      border-radius: 16px;
      padding: 16px;
      margin-bottom: 12px;
    }
    .sec-h { font-size: 12px; font-weight: 800; color: var(--kb-muted); text-transform: uppercase; letter-spacing: 0.04em; margin: 14px 0 8px; }
    .arr-card {
      width: 100%;
      min-height: 64px;
      background: var(--kb-surface);
      border: 1px solid var(--kb-border);
      border-radius: 14px;
      padding: 12px 14px;
      margin-bottom: 10px;
      display: flex;
      justify-content: space-between;
      align-items: center;
      cursor: pointer;
      text-align: left;
      box-shadow: var(--kb-shadow-sm);
    }
  `],
  template: `
    <ion-content>
      <app-kota-brand-header></app-kota-brand-header>

      <main class="wrap">
        <div class="sub-nav">
          <button type="button" class="back-btn pressable" (click)="goBack()" aria-label="Back to home">
            <ion-icon name="arrow-back-outline" style="font-size:22px; color:var(--kb-ink);" aria-hidden="true"></ion-icon>
            <h1>{{ lang.t('Bus Stop Details', 'बस स्टॉप विवरण') }}</h1>
          </button>
          <button type="button" class="save-btn pressable" (click)="saveStop()" aria-label="Save bus stop to favourites">
            <ion-icon name="star-outline" aria-hidden="true"></ion-icon>
          </button>
        </div>

        @if (board(); as b) {
          <div class="stop-hero">
            <span class="kb-pill" style="background:rgba(255,255,255,0.18); color:#ffffff;">{{ b.stop.code }}</span>
            <h2 style="margin:8px 0 2px; font-size:20px; font-weight:800;">
              {{ lang.t(b.stop.name_en, b.stop.name_hi) }}
            </h2>
            <div style="font-size:12px; opacity:0.9;">{{ b.stop.area }} • Kota Electric Bus Stop</div>
          </div>

          <app-kota-map
            [height]="150"
            [centerLat]="b.stop.lat"
            [centerLng]="b.stop.lng"
            [zoom]="15"
            [stops]="[{ stopId: b.stop.id, name: b.stop.name_en, lat: b.stop.lat, lng: b.stop.lng, isCurrent: true }]">
          </app-kota-map>

          <h3 class="sec-h">{{ lang.t('Live Incoming Buses', 'आने वाली लाइव बसें') }} ({{ b.liveArrivals.length }})</h3>

          @for (bus of b.liveArrivals; track bus.tripId) {
            <button type="button" class="arr-card pressable" (click)="openBus(bus.tripId)">
              <div style="min-width:0; padding-right:10px;">
                <div style="display:flex; align-items:center; gap:7px;">
                  <span class="kb-pill kb-pill-mint">
                    <ion-icon name="bus-outline" aria-hidden="true"></ion-icon>
                    Bus {{ bus.busNumber }}
                  </span>
                  <span class="kb-pill" [ngClass]="'kb-pill-occ-' + bus.occupancy">{{ bus.occupancy }}</span>
                </div>
                <div style="font-size:13px; font-weight:700; color:var(--kb-ink); margin-top:5px;">{{ bus.routeNameEn }}</div>
                <div style="font-size:12px; color:var(--kb-muted); margin-top:2px;">{{ bus.currentLocationLabel }}</div>
              </div>
              <div class="tabular" style="text-align:right; flex-shrink:0;">
                <div style="font-size:19px; font-weight:800; color:var(--kb-amber-text);">
                  {{ bus.etaMinutes === 0 ? 'Now' : bus.etaMinutes + ' min' }}
                </div>
                <span style="font-size:11px; font-weight:700; color:var(--kb-brand);">{{ lang.t('Details', 'विवरण') }}</span>
              </div>
            </button>
          }

          @if (!b.liveArrivals.length) {
            <app-state-feedback
              type="no-bus"
              [compact]="true"
              [primaryLabel]="b.servingRoutes?.length ? lang.t('View Timetable', 'समय-सारणी देखें') : ''"
              (primaryAction)="b.servingRoutes?.length && openTimetable(b.servingRoutes[0].id)">
            </app-state-feedback>
          }

          <h3 class="sec-h">{{ lang.t('All Routes Serving This Stop', 'इस स्टॉप से गुजरने वाले सभी रूट') }}</h3>
          @for (r of b.servingRoutes; track r.id) {
            <button type="button" class="arr-card pressable" (click)="openTimetable(r.id)">
              <div>
                <strong style="color:var(--kb-brand-hover);">Bus {{ r.bus_number }} ({{ r.code }})</strong>
                <div style="font-size:13px; font-weight:700; color:var(--kb-ink);">{{ r.name_en }}</div>
                <div class="tabular" style="font-size:12px; color:var(--kb-muted); margin-top:2px;">
                  {{ r.first_bus }} – {{ r.last_bus }} • Every {{ r.frequency_min }} min
                </div>
              </div>
              <div style="display:inline-flex; align-items:center; gap:4px; color:var(--kb-brand); font-size:12px; font-weight:800; flex-shrink:0;">
                <ion-icon name="calendar-outline" aria-hidden="true"></ion-icon>
                <span>{{ lang.t('Schedule', 'समय') }}</span>
                <ion-icon name="chevron-forward-outline" aria-hidden="true"></ion-icon>
              </div>
            </button>
          }
        }
      </main>

      <ion-toast [isOpen]="toast() !== ''" [message]="toast()" [duration]="2600" (didDismiss)="toast.set('')"></ion-toast>
    </ion-content>
  `,
})
export class StopBoardPage implements OnInit {
  private route = inject(ActivatedRoute);
  private router = inject(Router);
  private api = inject(ApiService);
  lang = inject(LangService);

  board = signal<any>(null);
  toast = signal('');

  constructor() {
    addIcons({ arrowBackOutline, starOutline, busOutline, calendarOutline, chevronForwardOutline });
  }

  ngOnInit(): void {
    this.route.paramMap.subscribe((params) => {
      const id = params.get('stopId') || '';
      if (id) this.api.getStopBoard(id).subscribe((data) => this.board.set(data));
    });
  }

  goBack(): void {
    this.router.navigate(['/tabs/home']);
  }

  openBus(tripId: string): void {
    this.router.navigate(['/bus', tripId]);
  }

  openTimetable(routeId: string): void {
    this.router.navigate(['/timetable', routeId]);
  }

  saveStop(): void {
    const stop = this.board()?.stop;
    if (!stop) return;
    this.api.addFavorite('STOP', stop.id, stop.name_en).subscribe(() => {
      this.toast.set(this.lang.t('Stop saved to Favourites.', 'स्टॉप पसंदीदा में सेव किया गया।'));
    });
  }
}
