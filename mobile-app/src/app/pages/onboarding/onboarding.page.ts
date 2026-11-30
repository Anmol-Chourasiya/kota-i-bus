import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { Router } from '@angular/router';
import { IonContent, IonIcon } from '@ionic/angular/standalone';
import { addIcons } from 'ionicons';
import {
  navigateOutline,
  timeOutline,
  gitBranchOutline,
  arrowForwardOutline,
  busOutline,
  flashOutline,
  notificationsOutline,
} from 'ionicons/icons';
import { LangService } from '../../core/lang.service';
import { AppStateService } from '../../core/app-state.service';

interface OnboardingSlide {
  icon: string;
  accent: string;
  badgeEn: string;
  badgeHi: string;
  titleEn: string;
  titleHi: string;
  descEn: string;
  descHi: string;
  highlightsEn: string[];
  highlightsHi: string[];
}

const SLIDES: OnboardingSlide[] = [
  {
    icon: 'navigate-outline',
    accent: '#007554',
    badgeEn: 'LIVE GPS RADAR',
    badgeHi: 'लाइव जीपीएस रडार',
    titleEn: 'Live Bus Tracking',
    titleHi: 'लाइव बस ट्रैकिंग',
    descEn: 'Watch every Kota electric city bus move live on the map — see Moving, Idle, Charging, and Offline fleet status at a glance.',
    descHi: 'कोटा की सभी इलेक्ट्रिक बसों को मैप पर लाइव देखें — चलती, रुकी, चार्जिंग और ऑफलाइन बसों की ताज़ा स्थिति।',
    highlightsEn: ['Real-time GPS updates every few seconds', 'Filter Moving, Idle, Charging & Offline buses'],
    highlightsHi: ['हर कुछ सेकंड में लाइव जीपीएस अपडेट', 'मूविंग, आइडल, चार्जिंग व ऑफलाइन फिल्टर'],
  },
  {
    icon: 'time-outline',
    accent: '#ea8a1a',
    badgeEn: 'SMART ETA ENGINE',
    badgeHi: 'सटीक आगमन समय',
    titleEn: 'Accurate Arrival Time',
    titleHi: 'सटीक आगमन समय',
    descEn: 'Know exactly when Bus 101, 105, or 108 reaches your stop, check full route timetables, and set arrival or get-off alerts.',
    descHi: 'जानें आपकी बस स्टॉप पर कितने मिनट में पहुंचेगी, पूरा टाइमटेबल देखें और आगमन व गेट-ऑफ अलर्ट सेट करें।',
    highlightsEn: ['Live stop-by-stop countdown & clock times', 'Arrival reminders + "Aapka stop aane wala hai" alerts'],
    highlightsHi: ['स्टॉप-वाइज लाइव काउंटडाउन व समय', 'आगमन अलर्ट और गंतव्य स्टॉप रिमाइंडर'],
  },
  {
    icon: 'git-branch-outline',
    accent: '#0284c7',
    badgeEn: 'DOOR-TO-DOOR KOTA',
    badgeHi: 'आसान यात्रा प्लानिंग',
    titleEn: 'Easy Journey Planning',
    titleHi: 'आसान यात्रा प्लानिंग',
    descEn: 'Search any Kota coaching hub, hostel, or station to get direct electric buses and smart 1-transfer interchange options.',
    descHi: 'तलवंडी, एलन, कुन्हाड़ी, कोरल पार्क या रेलवे स्टेशन के लिए सीधी और 1-इंटरचेंज बसें तुरंत खोजें।',
    highlightsEn: ['Direct + 1-change routes across Kota hubs', 'Save favourite stops & track active journeys'],
    highlightsHi: ['सीधी और इंटरचेंज बसों के विकल्प', 'पसंदीदा स्टॉप सेव करें व सक्रिय यात्रा ट्रैक करें'],
  },
];

@Component({
  selector: 'app-onboarding',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [IonContent, IonIcon],
  styles: [`
    .shell {
      min-height: 100%;
      background: var(--kb-canvas);
      padding: calc(18px + env(safe-area-inset-top, 0px)) 20px calc(26px + env(safe-area-inset-bottom, 0px));
      display: flex;
      flex-direction: column;
      justify-content: space-between;
    }
    .top-bar {
      display: flex;
      justify-content: space-between;
      align-items: center;
    }
    .step-chip {
      font-size: 12px;
      font-weight: 800;
      color: var(--kb-brand);
      background: var(--kb-mint);
      padding: 6px 12px;
      border-radius: 999px;
    }
    .skip-btn {
      min-height: 44px;
      padding: 0 10px;
      background: transparent;
      border: none;
      color: var(--kb-muted);
      font-size: 14px;
      font-weight: 700;
      cursor: pointer;
    }
    .slide-card {
      background: var(--kb-surface);
      border: 1px solid var(--kb-border);
      border-radius: 24px;
      padding: 28px 20px 24px;
      text-align: center;
      box-shadow: var(--kb-shadow-md);
      margin: 18px 0;
    }
    .illus-circle {
      width: 112px;
      height: 112px;
      border-radius: 32px;
      margin: 0 auto 20px;
      display: flex;
      align-items: center;
      justify-content: center;
      color: #ffffff;
      font-size: 52px;
      box-shadow: 0 14px 32px rgba(0, 117, 84, 0.22);
    }
    .badge-kicker {
      display: inline-block;
      font-size: 11px;
      font-weight: 800;
      letter-spacing: 0.06em;
      color: var(--kb-brand-hover);
      background: var(--kb-mint);
      padding: 4px 11px;
      border-radius: 999px;
      margin-bottom: 10px;
    }
    h1 {
      margin: 0 0 10px;
      font-size: 24px;
      font-weight: 800;
      color: var(--kb-ink);
      letter-spacing: -0.02em;
    }
    .desc {
      margin: 0 0 18px;
      font-size: 14px;
      line-height: 1.55;
      color: var(--kb-muted);
    }
    .highlights {
      display: flex;
      flex-direction: column;
      gap: 8px;
      text-align: left;
    }
    .hl-row {
      background: #f4f8f6;
      border: 1px solid var(--kb-border);
      border-radius: 12px;
      padding: 10px 12px;
      display: flex;
      align-items: center;
      gap: 10px;
      font-size: 13px;
      font-weight: 700;
      color: var(--kb-ink);
    }
    .dots {
      display: flex;
      justify-content: center;
      gap: 8px;
      margin-bottom: 16px;
    }
    .dot {
      width: 8px;
      height: 8px;
      border-radius: 999px;
      background: #cbd5e1;
      border: none;
      padding: 0;
      cursor: pointer;
    }
    .dot.active {
      width: 28px;
      background: var(--kb-brand);
    }
    .cta-btn {
      width: 100%;
      min-height: 52px;
      border: none;
      border-radius: 14px;
      background: linear-gradient(135deg, #008962 0%, #006e4f 100%);
      color: #ffffff;
      font-size: 16px;
      font-weight: 800;
      display: flex;
      align-items: center;
      justify-content: center;
      gap: 8px;
      cursor: pointer;
      box-shadow: 0 8px 20px rgba(0, 117, 84, 0.25);
    }
  `],
  template: `
    <ion-content [fullscreen]="true">
      <main class="shell">
        <div class="top-bar">
          <span class="step-chip tabular">{{ index() + 1 }} / {{ slides.length }}</span>
          <button type="button" class="skip-btn pressable" (click)="finish()">
            {{ lang.t('Skip', 'स्किप करें') }}
          </button>
        </div>

        <section class="slide-card" aria-live="polite">
          <div class="illus-circle" [style.background]="current().accent" aria-hidden="true">
            <ion-icon [name]="current().icon"></ion-icon>
          </div>
          <span class="badge-kicker">{{ lang.t(current().badgeEn, current().badgeHi) }}</span>
          <h1>{{ lang.t(current().titleEn, current().titleHi) }}</h1>
          <p class="desc">{{ lang.t(current().descEn, current().descHi) }}</p>

          <div class="highlights">
            @for (hl of currentHighlights(); track hl) {
              <div class="hl-row">
                <ion-icon name="flash-outline" style="color:var(--kb-brand); font-size:17px; flex-shrink:0;" aria-hidden="true"></ion-icon>
                <span>{{ hl }}</span>
              </div>
            }
          </div>
        </section>

        <div>
          <div class="dots" role="tablist" aria-label="Onboarding slides">
            @for (s of slides; track s.titleEn; let i = $index) {
              <button
                type="button"
                class="dot"
                [class.active]="index() === i"
                [attr.aria-selected]="index() === i"
                [attr.aria-label]="'Slide ' + (i + 1)"
                (click)="index.set(i)"
              ></button>
            }
          </div>

          <button type="button" class="cta-btn pressable" (click)="next()">
            <span>
              {{ index() === slides.length - 1 ? lang.t('Get Started', 'शुरू करें') : lang.t('Next', 'आगे बढ़ें') }}
            </span>
            <ion-icon name="arrow-forward-outline" aria-hidden="true"></ion-icon>
          </button>
        </div>
      </main>
    </ion-content>
  `,
})
export class OnboardingPage {
  private router = inject(Router);
  private appState = inject(AppStateService);
  lang = inject(LangService);

  slides = SLIDES;
  index = signal(0);

  constructor() {
    addIcons({
      navigateOutline,
      timeOutline,
      gitBranchOutline,
      arrowForwardOutline,
      busOutline,
      flashOutline,
      notificationsOutline,
    });
  }

  current(): OnboardingSlide {
    return this.slides[this.index()];
  }

  currentHighlights(): string[] {
    return this.lang.lang() === 'hi' ? this.current().highlightsHi : this.current().highlightsEn;
  }

  next(): void {
    if (this.index() < this.slides.length - 1) {
      this.index.update((v) => v + 1);
    } else {
      this.finish();
    }
  }

  finish(): void {
    this.appState.markOnboarded();
    if (!this.appState.permissionsAsked()) {
      this.router.navigateByUrl('/permissions', { replaceUrl: true });
    } else {
      this.router.navigateByUrl('/tabs/home', { replaceUrl: true });
    }
  }
}
