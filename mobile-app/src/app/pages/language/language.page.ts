import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { ActivatedRoute, Router } from '@angular/router';
import { IonContent, IonIcon } from '@ionic/angular/standalone';
import { addIcons } from 'ionicons';
import { checkmarkCircle, languageOutline, arrowForwardOutline } from 'ionicons/icons';
import { LangService } from '../../core/lang.service';
import { AppStateService } from '../../core/app-state.service';

@Component({
  selector: 'app-language',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [IonContent, IonIcon],
  styles: [`
    .shell {
      min-height: 100%;
      background: var(--kb-canvas);
      padding: calc(28px + env(safe-area-inset-top, 0px)) 20px calc(28px + env(safe-area-inset-bottom, 0px));
      display: flex;
      flex-direction: column;
      justify-content: space-between;
    }
    .top-badge {
      width: 56px;
      height: 56px;
      border-radius: 16px;
      background: var(--kb-mint);
      color: var(--kb-brand);
      display: flex;
      align-items: center;
      justify-content: center;
      font-size: 28px;
      margin-bottom: 16px;
    }
    h1 {
      margin: 0 0 6px;
      font-size: 24px;
      font-weight: 800;
      color: var(--kb-ink);
      letter-spacing: -0.02em;
    }
    .sub {
      margin: 0 0 24px;
      font-size: 14px;
      color: var(--kb-muted);
      line-height: 1.5;
    }
    .lang-grid {
      display: flex;
      flex-direction: column;
      gap: 12px;
    }
    .lang-card {
      width: 100%;
      min-height: 82px;
      background: var(--kb-surface);
      border: 2px solid var(--kb-border);
      border-radius: 18px;
      padding: 16px;
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 12px;
      cursor: pointer;
      text-align: left;
      box-shadow: var(--kb-shadow-sm);
    }
    .lang-card.selected {
      border-color: var(--kb-brand);
      background: var(--kb-mint);
    }
    .lang-glyph {
      width: 48px;
      height: 48px;
      border-radius: 14px;
      background: #f1f5f9;
      color: var(--kb-ink);
      display: flex;
      align-items: center;
      justify-content: center;
      font-size: 20px;
      font-weight: 800;
      flex-shrink: 0;
    }
    .lang-card.selected .lang-glyph {
      background: var(--kb-brand);
      color: #ffffff;
    }
    .lang-title { font-size: 17px; font-weight: 800; color: var(--kb-ink); }
    .lang-desc { font-size: 12px; color: var(--kb-muted); margin-top: 2px; font-weight: 600; }
    .hint-note {
      margin-top: 16px;
      font-size: 12px;
      color: var(--kb-muted);
      text-align: center;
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
        <div>
          <div class="top-badge" aria-hidden="true">
            <ion-icon name="language-outline"></ion-icon>
          </div>

          <h1>Choose Your Language</h1>
          <p class="sub">
            अपनी पसंदीदा भाषा चुनें। Selected language applies across the entire Kota Bus app and can be changed anytime in Settings.
          </p>

          <div class="lang-grid" role="radiogroup" aria-label="App language">
            <button
              type="button"
              class="lang-card pressable"
              [class.selected]="selected() === 'en'"
              [attr.aria-checked]="selected() === 'en'"
              role="radio"
              (click)="pick('en')"
            >
              <div style="display:flex; align-items:center; gap:14px;">
                <div class="lang-glyph" aria-hidden="true">Aa</div>
                <div>
                  <div class="lang-title">English</div>
                  <div class="lang-desc">Live Bus Tracking, Stop ETAs &amp; Journey Planner</div>
                </div>
              </div>
              @if (selected() === 'en') {
                <ion-icon name="checkmark-circle" style="font-size:26px; color:var(--kb-brand);" aria-hidden="true"></ion-icon>
              }
            </button>

            <button
              type="button"
              class="lang-card pressable"
              [class.selected]="selected() === 'hi'"
              [attr.aria-checked]="selected() === 'hi'"
              role="radio"
              (click)="pick('hi')"
            >
              <div style="display:flex; align-items:center; gap:14px;">
                <div class="lang-glyph" aria-hidden="true">अ</div>
                <div>
                  <div class="lang-title">हिन्दी (Hindi)</div>
                  <div class="lang-desc">लाइव बस ट्रैकिंग, सटीक समय और यात्रा प्लानर</div>
                </div>
              </div>
              @if (selected() === 'hi') {
                <ion-icon name="checkmark-circle" style="font-size:26px; color:var(--kb-brand);" aria-hidden="true"></ion-icon>
              }
            </button>
          </div>

          <p class="hint-note">
            {{ selected() === 'hi' ? 'आप इसे बाद में सेटिंग्स से कभी भी बदल सकते हैं।' : 'You can change the language anytime from Profile & Settings.' }}
          </p>
        </div>

        <button type="button" class="cta-btn pressable" (click)="proceed()">
          <span>{{ selected() === 'hi' ? 'आगे बढ़ें' : 'Continue' }}</span>
          <ion-icon name="arrow-forward-outline" aria-hidden="true"></ion-icon>
        </button>
      </main>
    </ion-content>
  `,
})
export class LanguagePage {
  private router = inject(Router);
  private route = inject(ActivatedRoute);
  private appState = inject(AppStateService);
  lang = inject(LangService);

  selected = signal<'en' | 'hi'>(this.lang.lang());

  constructor() {
    addIcons({ checkmarkCircle, languageOutline, arrowForwardOutline });
  }

  pick(code: 'en' | 'hi'): void {
    this.selected.set(code);
    this.lang.setLang(code);
  }

  proceed(): void {
    this.lang.setLang(this.selected());
    this.appState.markLanguageChosen();
    const fromSettings = this.route.snapshot.queryParamMap.get('from') === 'settings';
    if (fromSettings) {
      this.router.navigateByUrl('/tabs/profile', { replaceUrl: true });
    } else {
      this.router.navigateByUrl('/onboarding', { replaceUrl: true });
    }
  }
}
