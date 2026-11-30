import { ChangeDetectionStrategy, Component, OnInit, computed, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { Router } from '@angular/router';
import { IonContent, IonIcon } from '@ionic/angular/standalone';
import { addIcons } from 'ionicons';
import {
  trashOutline,
  notificationsOutline,
  starOutline,
  busOutline,
  locationOutline,
  repeatOutline,
  navigateCircleOutline,
  chevronForwardOutline,
} from 'ionicons/icons';
import { ApiService } from '../../core/api.service';
import { LangService } from '../../core/lang.service';
import { AppStateService } from '../../core/app-state.service';
import { ActiveJourneyService } from '../../core/active-journey.service';
import { KotaBrandHeaderComponent } from '../../shared/kota-brand-header.component';

@Component({
  selector: 'app-favorites',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [CommonModule, IonContent, IonIcon, KotaBrandHeaderComponent],
  styles: [`
    .wrap { padding: 14px 16px 32px; background: var(--kb-canvas); min-height: calc(100% - 62px); }
    h1 { margin: 2px 0 12px; font-size: 19px; font-weight: 800; color: var(--kb-ink); }
    .active-banner {
      width: 100%;
      background: linear-gradient(135deg, #007554 0%, #055c42 100%);
      color: #ffffff;
      border: none;
      border-radius: 15px;
      padding: 12px 14px;
      display: flex;
      align-items: center;
      justify-content: space-between;
      margin-bottom: 14px;
      cursor: pointer;
      text-align: left;
    }
    .sec {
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
    .item-card {
      background: var(--kb-surface);
      border: 1px solid var(--kb-border);
      border-radius: 14px;
      padding: 12px 14px;
      margin-bottom: 10px;
      display: flex;
      justify-content: space-between;
      align-items: center;
      gap: 10px;
      box-shadow: var(--kb-shadow-sm);
    }
    .item-main {
      background: transparent;
      border: none;
      padding: 0;
      text-align: left;
      flex: 1;
      min-width: 0;
      cursor: pointer;
    }
    .del-btn {
      background: #fef2f2;
      color: var(--kb-danger);
      border: none;
      width: 44px;
      height: 44px;
      border-radius: 12px;
      display: flex;
      align-items: center;
      justify-content: center;
      font-size: 18px;
      cursor: pointer;
      flex-shrink: 0;
    }
    .empty-box {
      background: var(--kb-surface);
      border: 1.5px dashed #cbd5e1;
      border-radius: 14px;
      padding: 16px;
      text-align: center;
      font-size: 13px;
      color: var(--kb-muted);
    }
  `],
  template: `
    <ion-content>
      <app-kota-brand-header></app-kota-brand-header>

      <main class="wrap">
        <h1>{{ lang.t('Favourite Routes & Stops', 'पसंदीदा रूट और स्टॉप') }}</h1>

        @if (journeySvc.activeJourney(); as aj) {
          <button type="button" class="active-banner pressable" (click)="openActiveJourney()">
            <div>
              <div style="font-size:11px; font-weight:700; opacity:0.88;">{{ lang.t('ACTIVE JOURNEY IN PROGRESS', 'सक्रिय यात्रा जारी') }}</div>
              <div style="font-size:14px; font-weight:800; margin-top:2px;">Bus {{ aj.busNumber }} • {{ aj.boardingStopName }} → {{ aj.destinationStopName }}</div>
            </div>
            <ion-icon name="chevron-forward-outline" style="font-size:20px;" aria-hidden="true"></ion-icon>
          </button>
        }

        <!-- Frequently Used Journeys -->
        <div class="sec">
          <ion-icon name="repeat-outline" style="color:var(--kb-brand);" aria-hidden="true"></ion-icon>
          <span>{{ lang.t('Frequently Used Journeys', 'नियमित यात्राएँ') }}</span>
        </div>

        @for (j of appState.frequentJourneys(); track j.fromStopId + j.toStopId) {
          <div class="item-card">
            <button type="button" class="item-main pressable" (click)="openJourney(j.fromStopId, j.toStopId)">
              <div style="font-weight:800; font-size:14px; color:var(--kb-ink);">
                {{ j.fromName }} → {{ j.toName }}
              </div>
              <div class="tabular" style="font-size:12px; color:var(--kb-muted); margin-top:3px;">
                {{ lang.t('Used', 'उपयोग किया गया') }} {{ j.count }}x • {{ lang.t('Tap for matching buses', 'उपलब्ध बसें देखें') }}
              </div>
            </button>
            <ion-icon name="chevron-forward-outline" style="color:#94a3b8; flex-shrink:0;" aria-hidden="true"></ion-icon>
          </div>
        }

        <!-- Saved Routes -->
        <div class="sec">
          <ion-icon name="bus-outline" style="color:var(--kb-brand);" aria-hidden="true"></ion-icon>
          <span>{{ lang.t('Saved Routes', 'सेव किए गए रूट') }} ({{ savedRoutes().length }})</span>
        </div>

        @if (!savedRoutes().length) {
          <div class="empty-box">
            {{ lang.t('Tap the star icon on any Bus Details or Live Tracking screen to save a route.', 'रूट सेव करने के लिए किसी भी बस स्क्रीन पर स्टार आइकन टैप करें।') }}
          </div>
        } @else {
          @for (f of savedRoutes(); track f.id) {
            <div class="item-card">
              <button type="button" class="item-main pressable" (click)="openFav(f)">
                <span class="kb-pill kb-pill-mint">ROUTE</span>
                <div style="font-weight:800; font-size:14px; color:var(--kb-ink); margin-top:5px;">{{ f.label }}</div>
              </button>
              <button type="button" class="del-btn pressable" (click)="removeFav(f.id)" [attr.aria-label]="'Remove favourite ' + f.label">
                <ion-icon name="trash-outline" aria-hidden="true"></ion-icon>
              </button>
            </div>
          }
        }

        <!-- Favourite Stops -->
        <div class="sec">
          <ion-icon name="location-outline" style="color:var(--kb-brand);" aria-hidden="true"></ion-icon>
          <span>{{ lang.t('Favourite Bus Stops', 'पसंदीदा बस स्टॉप') }} ({{ savedStops().length }})</span>
        </div>

        @if (!savedStops().length) {
          <div class="empty-box">
            {{ lang.t('Save your regular hostel or coaching stop for 1-tap morning checks.', 'सुबह जल्दी बस देखने के लिए अपने नियमित स्टॉप को सेव करें।') }}
          </div>
        } @else {
          @for (f of savedStops(); track f.id) {
            <div class="item-card">
              <button type="button" class="item-main pressable" (click)="openFav(f)">
                <span class="kb-pill kb-pill-info">STOP</span>
                <div style="font-weight:800; font-size:14px; color:var(--kb-ink); margin-top:5px;">{{ f.label }}</div>
              </button>
              <button type="button" class="del-btn pressable" (click)="removeFav(f.id)" [attr.aria-label]="'Remove favourite ' + f.label">
                <ion-icon name="trash-outline" aria-hidden="true"></ion-icon>
              </button>
            </div>
          }
        }

        <!-- Armed Arrival Alerts -->
        <div class="sec">
          <ion-icon name="notifications-outline" style="color:var(--kb-brand);" aria-hidden="true"></ion-icon>
          <span>{{ lang.t('Armed Arrival Alerts', 'बस आगमन अलर्ट') }}</span>
        </div>

        @if (!alerts().length) {
          <div class="empty-box">
            {{ lang.t('Open any live bus and tap Set Arrival Alert to get notified before it arrives.', 'किसी भी लाइव बस पर आगमन अलर्ट सेट करें।') }}
          </div>
        } @else {
          @for (a of alerts(); track a.id) {
            <div class="item-card">
              <div>
                <div style="font-weight:800; font-size:14px; color:var(--kb-ink);">
                  Bus {{ a.bus_number }} → {{ a.stop_name }}
                </div>
                <div class="tabular" style="font-size:12px; color:var(--kb-muted); margin-top:2px;">
                  Alert {{ a.lead_minutes }} min before arrival
                </div>
                <span class="kb-pill" [ngClass]="a.status === 'TRIGGERED' ? 'kb-pill-mint' : 'kb-pill-warn'" style="margin-top:6px;">
                  {{ a.status }}
                </span>
              </div>
              <button type="button" class="del-btn pressable" (click)="removeAlert(a.id)" aria-label="Delete arrival alert">
                <ion-icon name="trash-outline" aria-hidden="true"></ion-icon>
              </button>
            </div>
          }
        }
      </main>
    </ion-content>
  `,
})
export class FavoritesPage implements OnInit {
  private api = inject(ApiService);
  private router = inject(Router);
  lang = inject(LangService);
  appState = inject(AppStateService);
  journeySvc = inject(ActiveJourneyService);

  favorites = signal<any[]>([]);
  alerts = signal<any[]>([]);

  savedRoutes = computed(() => this.favorites().filter((f) => f.fav_type === 'ROUTE'));
  savedStops = computed(() => this.favorites().filter((f) => f.fav_type === 'STOP'));

  constructor() {
    addIcons({
      trashOutline,
      notificationsOutline,
      starOutline,
      busOutline,
      locationOutline,
      repeatOutline,
      navigateCircleOutline,
      chevronForwardOutline,
    });
  }

  ngOnInit(): void {
    this.load();
  }

  ionViewWillEnter(): void {
    this.load();
  }

  load(): void {
    this.api.getFavorites().subscribe({ next: (d) => this.favorites.set(d), error: () => {} });
    this.api.getArrivalAlerts().subscribe({ next: (d) => this.alerts.set(d), error: () => {} });
  }

  openActiveJourney(): void {
    this.router.navigate(['/active-journey']);
  }

  openJourney(fromStopId: string, toStopId: string): void {
    this.router.navigate(['/available-buses'], { queryParams: { from: fromStopId, to: toStopId } });
  }

  openFav(f: any): void {
    if (f.fav_type === 'STOP') this.router.navigate(['/stop', f.ref_id]);
    else this.router.navigate(['/timetable', f.ref_id]);
  }

  removeFav(id: string): void {
    this.api.deleteFavorite(id).subscribe(() => this.load());
  }

  removeAlert(id: string): void {
    this.api.deleteArrivalAlert(id).subscribe(() => this.load());
  }
}
