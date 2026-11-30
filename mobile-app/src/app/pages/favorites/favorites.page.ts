import { ChangeDetectionStrategy, Component, OnInit, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { Router } from '@angular/router';
import { IonContent, IonIcon } from '@ionic/angular/standalone';
import { addIcons } from 'ionicons';
import { trashOutline, notificationsOutline, starOutline } from 'ionicons/icons';
import { ApiService } from '../../core/api.service';
import { LangService } from '../../core/lang.service';
import { KotaBrandHeaderComponent } from '../../shared/kota-brand-header.component';

@Component({
  selector: 'app-favorites',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [CommonModule, IonContent, IonIcon, KotaBrandHeaderComponent],
  styles: [`
    .wrap { padding: 14px 16px 32px; background: var(--kb-canvas); min-height: calc(100% - 62px); }
    h1 { margin: 2px 0 12px; font-size: 19px; font-weight: 800; color: var(--kb-ink); }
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
      box-shadow: var(--kb-shadow-sm);
    }
    .item-main {
      background: transparent;
      border: none;
      padding: 0;
      text-align: left;
      flex: 1;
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
      padding: 18px;
      text-align: center;
      font-size: 13px;
      color: var(--kb-muted);
    }
  `],
  template: `
    <ion-content>
      <app-kota-brand-header></app-kota-brand-header>

      <main class="wrap">
        <h1>{{ lang.t('Saved & Arrival Alerts', 'सेव्ड और आगमन अलर्ट्स') }}</h1>

        <div class="sec">
          <ion-icon name="star-outline" style="color:var(--kb-brand);" aria-hidden="true"></ion-icon>
          <span>{{ lang.t('Favourite Stops & Routes', 'पसंदीदा स्टॉप व रूट') }}</span>
        </div>

        @if (!favorites().length) {
          <div class="empty-box">
            {{ lang.t('Save your regular hostel or coaching stop for 1-tap morning checks.', 'अपने नियमित स्टॉप या रूट को यहाँ 1-टैप के लिए सेव करें।') }}
          </div>
        } @else {
          @for (f of favorites(); track f.id) {
            <div class="item-card">
              <button type="button" class="item-main pressable" (click)="openFav(f)">
                <span class="kb-pill kb-pill-mint">{{ f.fav_type }}</span>
                <div style="font-weight:800; font-size:14px; color:var(--kb-ink); margin-top:5px;">{{ f.label }}</div>
              </button>
              <button type="button" class="del-btn pressable" (click)="removeFav(f.id)" [attr.aria-label]="'Remove favourite ' + f.label">
                <ion-icon name="trash-outline" aria-hidden="true"></ion-icon>
              </button>
            </div>
          }
        }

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

  favorites = signal<any[]>([]);
  alerts = signal<any[]>([]);

  constructor() {
    addIcons({ trashOutline, notificationsOutline, starOutline });
  }

  ngOnInit(): void {
    this.load();
  }

  ionViewWillEnter(): void {
    this.load();
  }

  load(): void {
    this.api.getFavorites().subscribe((d) => this.favorites.set(d));
    this.api.getArrivalAlerts().subscribe((d) => this.alerts.set(d));
  }

  openFav(f: any): void {
    if (f.fav_type === 'STOP') this.router.navigate(['/stop', f.ref_id]);
    else this.router.navigate(['/tabs/search']);
  }

  removeFav(id: string): void {
    this.api.deleteFavorite(id).subscribe(() => this.load());
  }

  removeAlert(id: string): void {
    this.api.deleteArrivalAlert(id).subscribe(() => this.load());
  }
}
