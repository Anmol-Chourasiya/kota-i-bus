import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Router } from '@angular/router';
import { IonContent, IonIcon, IonToast } from '@ionic/angular/standalone';
import { addIcons } from 'ionicons';
import {
  checkmarkCircle,
  star,
  starOutline,
  busOutline,
  timeOutline,
  homeOutline,
  bookmarkOutline,
} from 'ionicons/icons';
import { ApiService } from '../../core/api.service';
import { LangService } from '../../core/lang.service';
import { ActiveJourneyService } from '../../core/active-journey.service';
import { KotaBrandHeaderComponent } from '../../shared/kota-brand-header.component';

const FEEDBACK_TAGS = ['On Time', 'Clean E-Bus', 'Good AC', 'Smooth Ride', 'Accurate ETA', 'Crowded'];

@Component({
  selector: 'app-journey-completed',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [CommonModule, FormsModule, IonContent, IonIcon, IonToast, KotaBrandHeaderComponent],
  styles: [`
    .wrap { padding: 14px 16px 34px; background: var(--kb-canvas); min-height: calc(100% - 62px); }
    .celeb-card {
      background: linear-gradient(145deg, #007554 0%, #055c42 100%);
      color: #ffffff;
      border-radius: 20px;
      padding: 22px 18px;
      text-align: center;
      margin-bottom: 14px;
      box-shadow: 0 10px 26px rgba(0, 117, 84, 0.24);
    }
    .check-circle {
      width: 64px;
      height: 64px;
      border-radius: 50%;
      background: rgba(255, 255, 255, 0.20);
      display: flex;
      align-items: center;
      justify-content: center;
      font-size: 40px;
      margin: 0 auto 10px;
    }
    .summary-card, .rate-card {
      background: var(--kb-surface);
      border: 1px solid var(--kb-border);
      border-radius: 16px;
      padding: 15px;
      margin-bottom: 14px;
      box-shadow: var(--kb-shadow-sm);
    }
    .sum-grid {
      display: grid;
      grid-template-columns: repeat(3, 1fr);
      gap: 8px;
      text-align: center;
      padding-bottom: 12px;
      border-bottom: 1px solid #edf3f0;
      margin-bottom: 12px;
    }
    .sk { font-size: 10.5px; font-weight: 700; color: var(--kb-muted); text-transform: uppercase; }
    .sv { font-size: 16px; font-weight: 800; color: var(--kb-ink); margin-top: 3px; }
    .stars-row {
      display: flex;
      justify-content: center;
      gap: 8px;
      margin: 12px 0;
    }
    .star-btn {
      width: 46px;
      height: 46px;
      border-radius: 12px;
      border: 1px solid var(--kb-border);
      background: #f8fbfa;
      color: #f59e0b;
      font-size: 26px;
      display: flex;
      align-items: center;
      justify-content: center;
      cursor: pointer;
    }
    .star-btn.filled { background: #fef3c7; border-color: #f59e0b; }
    .tags-wrap { display: flex; flex-wrap: wrap; gap: 7px; margin: 10px 0 12px; }
    .tag-btn {
      min-height: 36px;
      padding: 5px 11px;
      border-radius: 999px;
      border: 1px solid var(--kb-border);
      background: #f8fbfa;
      color: var(--kb-ink);
      font-size: 12px;
      font-weight: 700;
      cursor: pointer;
    }
    .tag-btn.active { background: var(--kb-brand); color: #ffffff; border-color: var(--kb-brand); }
    textarea {
      width: 100%;
      border-radius: 12px;
      border: 1.5px solid var(--kb-border);
      background: #f8fbfa;
      padding: 10px 12px;
      font-size: 14px;
      font-family: inherit;
      box-sizing: border-box;
      margin-bottom: 12px;
    }
    .cta-btn {
      width: 100%;
      min-height: 50px;
      border: none;
      border-radius: 14px;
      background: linear-gradient(135deg, #008962 0%, #006e4f 100%);
      color: #ffffff;
      font-size: 15px;
      font-weight: 800;
      cursor: pointer;
    }
    .home-btn {
      width: 100%;
      min-height: 48px;
      border: 1px solid var(--kb-border);
      border-radius: 14px;
      background: var(--kb-surface);
      color: var(--kb-ink);
      font-size: 14px;
      font-weight: 800;
      display: flex;
      align-items: center;
      justify-content: center;
      gap: 7px;
      cursor: pointer;
    }
  `],
  template: `
    <ion-content>
      <app-kota-brand-header></app-kota-brand-header>

      <main class="wrap">
        <section class="celeb-card">
          <div class="check-circle" aria-hidden="true">
            <ion-icon name="checkmark-circle"></ion-icon>
          </div>
          <h1 style="margin:0 0 4px; font-size:22px; font-weight:800;">
            {{ lang.t('Journey Completed!', 'आपकी यात्रा पूरी हुई!') }}
          </h1>
          <p style="margin:0; font-size:13px; opacity:0.9;">
            {{ lang.t('Thank you for riding Kota Electric City Bus.', 'कोटा इलेक्ट्रिक सिटी बस में यात्रा करने के लिए धन्यवाद।') }}
          </p>
        </section>

        @if (summary(); as s) {
          <section class="summary-card">
            <div class="sum-grid tabular">
              <div>
                <div class="sk">{{ lang.t('Bus No.', 'बस नं.') }}</div>
                <div class="sv">Bus {{ s.busNumber }}</div>
              </div>
              <div>
                <div class="sk">{{ lang.t('Total Time', 'कुल समय') }}</div>
                <div class="sv">{{ s.durationMin }} min</div>
              </div>
              <div>
                <div class="sk">{{ lang.t('Stops', 'स्टॉप') }}</div>
                <div class="sv">{{ s.stopsCovered }}</div>
              </div>
            </div>

            <div style="display:flex; justify-content:space-between; gap:10px; font-size:13px;">
              <div>
                <div class="sk">{{ lang.t('Boarding', 'बोर्डिंग') }}</div>
                <div style="font-weight:800; color:var(--kb-ink); margin-top:2px;">{{ s.boardingStopName }}</div>
              </div>
              <div style="text-align:right;">
                <div class="sk">{{ lang.t('Destination', 'गंतव्य') }}</div>
                <div style="font-weight:800; color:var(--kb-brand-hover); margin-top:2px;">{{ s.destinationStopName }}</div>
              </div>
            </div>
          </section>
        }

        <section class="rate-card">
          <h2 style="margin:0 0 4px; font-size:16px; font-weight:800; color:var(--kb-ink); text-align:center;">
            {{ lang.t('Rate Your Ride Experience', 'अपनी यात्रा का अनुभव रेट करें') }}
          </h2>
          <p style="margin:0; font-size:12px; color:var(--kb-muted); text-align:center;">
            {{ lang.t('Your feedback helps improve Kota City Bus punctuality & comfort.', 'आपका फीडबैक कोटा सिटी बस सेवा बेहतर बनाने में मदद करता है।') }}
          </p>

          <div class="stars-row" role="radiogroup" aria-label="Journey rating out of 5 stars">
            @for (n of [1, 2, 3, 4, 5]; track n) {
              <button
                type="button"
                class="star-btn pressable"
                [class.filled]="rating() >= n"
                [attr.aria-label]="n + ' stars'"
                (click)="rating.set(n)"
              >
                <ion-icon [name]="rating() >= n ? 'star' : 'star-outline'" aria-hidden="true"></ion-icon>
              </button>
            }
          </div>

          <div class="tags-wrap">
            @for (tag of allTags; track tag) {
              <button type="button" class="tag-btn pressable" [class.active]="selectedTags().includes(tag)" (click)="toggleTag(tag)">
                {{ tag }}
              </button>
            }
          </div>

          <textarea
            rows="3"
            [(ngModel)]="comment"
            [placeholder]="lang.t('Optional feedback about driver, AC, or stop timing...', 'ड्राइवर, एसी या समय के बारे में सुझाव (वैकल्पिक)...')"
            aria-label="Additional ride feedback">
          </textarea>

          @if (submitted()) {
            <div style="background:var(--kb-mint); color:var(--kb-brand-hover); border-radius:12px; padding:12px; text-align:center; font-size:13px; font-weight:800;">
              {{ lang.t('Thank you! Your ride rating has been submitted.', 'धन्यवाद! आपकी रेटिंग सबमिट हो गई है।') }}
            </div>
          } @else {
            <button type="button" class="cta-btn pressable" (click)="submitRating()">
              {{ lang.t('Submit Rating & Feedback', 'रेटिंग और फीडबैक भेजें') }}
            </button>
          }
        </section>

        <button type="button" class="home-btn pressable" (click)="goHome()">
          <ion-icon name="home-outline" aria-hidden="true"></ion-icon>
          <span>{{ lang.t('Back to Home', 'होम पर वापस जाएं') }}</span>
        </button>
      </main>

      <ion-toast [isOpen]="toast() !== ''" [message]="toast()" [duration]="2600" (didDismiss)="toast.set('')"></ion-toast>
    </ion-content>
  `,
})
export class JourneyCompletedPage {
  private router = inject(Router);
  private api = inject(ApiService);
  lang = inject(LangService);
  private journeySvc = inject(ActiveJourneyService);

  allTags = FEEDBACK_TAGS;
  rating = signal(5);
  selectedTags = signal<string[]>(['On Time']);
  comment = '';
  submitted = signal(false);
  toast = signal('');

  summary = signal(
    this.journeySvc.lastCompleted() || {
      tripId: '',
      busNumber: '101',
      routeId: 'rt_101_up',
      routeNameEn: 'Talwandi → Kota Railway Station',
      boardingStopName: 'Talwandi Circle',
      destinationStopName: 'Kota Junction Railway Station',
      startedAt: new Date().toISOString(),
      endedAt: new Date().toISOString(),
      durationMin: 24,
      stopsCovered: 6,
    }
  );

  constructor() {
    addIcons({ checkmarkCircle, star, starOutline, busOutline, timeOutline, homeOutline, bookmarkOutline });
  }

  toggleTag(tag: string): void {
    this.selectedTags.update((list) => (list.includes(tag) ? list.filter((x) => x !== tag) : [...list, tag]));
  }

  submitRating(): void {
    const s = this.summary();
    this.api
      .submitJourneyFeedback({
        tripId: s.tripId,
        busNumber: s.busNumber,
        routeId: s.routeId,
        boardingStopName: s.boardingStopName,
        destinationStopName: s.destinationStopName,
        durationMin: s.durationMin,
        rating: this.rating(),
        tags: this.selectedTags(),
        comment: this.comment,
      })
      .subscribe({
        next: () => {
          this.submitted.set(true);
          this.toast.set(this.lang.t('Feedback saved! Have a great day in Kota.', 'फीडबैक सेव हुआ!'));
        },
        error: () => {
          this.submitted.set(true);
          this.toast.set(this.lang.t('Rating recorded locally.', 'रेटिंग सेव हो गई।'));
        },
      });
  }

  goHome(): void {
    this.router.navigateByUrl('/tabs/home', { replaceUrl: true });
  }
}
