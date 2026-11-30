import { ChangeDetectionStrategy, Component, OnDestroy, OnInit, inject } from '@angular/core';
import { Router } from '@angular/router';
import { IonContent } from '@ionic/angular/standalone';
import { AppStateService } from '../../core/app-state.service';
import { LangService } from '../../core/lang.service';

@Component({
  selector: 'app-splash',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [IonContent],
  styles: [`
    .splash-shell {
      min-height: 100%;
      background: linear-gradient(160deg, #007554 0%, #055c42 58%, #043d2d 100%);
      color: #ffffff;
      display: flex;
      flex-direction: column;
      justify-content: space-between;
      align-items: center;
      padding: calc(48px + env(safe-area-inset-top, 0px)) 24px calc(36px + env(safe-area-inset-bottom, 0px));
      text-align: center;
      position: relative;
      overflow: hidden;
    }
    .hero-center {
      margin: auto 0;
      display: flex;
      flex-direction: column;
      align-items: center;
      z-index: 2;
    }
    .logo-mark {
      width: 92px;
      height: 92px;
      border-radius: 26px;
      background: rgba(255, 255, 255, 0.16);
      border: 1.5px solid rgba(255, 255, 255, 0.28);
      backdrop-filter: blur(8px);
      display: flex;
      align-items: center;
      justify-content: center;
      box-shadow: 0 18px 40px rgba(0, 0, 0, 0.24);
      margin-bottom: 22px;
    }
    .city-pill {
      display: inline-flex;
      align-items: center;
      gap: 6px;
      background: rgba(255, 255, 255, 0.16);
      border: 1px solid rgba(255, 255, 255, 0.26);
      border-radius: 999px;
      padding: 5px 14px;
      font-size: 11px;
      font-weight: 800;
      letter-spacing: 0.06em;
      text-transform: uppercase;
      margin-bottom: 12px;
    }
    h1 {
      margin: 0 0 8px;
      font-size: 28px;
      font-weight: 800;
      letter-spacing: -0.02em;
      line-height: 1.15;
    }
    .tagline {
      margin: 0;
      max-width: 280px;
      font-size: 14px;
      line-height: 1.5;
      color: rgba(255, 255, 255, 0.88);
      font-weight: 500;
    }
    .progress-track {
      width: 160px;
      height: 4px;
      border-radius: 999px;
      background: rgba(255, 255, 255, 0.22);
      overflow: hidden;
      margin-top: 28px;
    }
    .progress-fill {
      width: 100%;
      height: 100%;
      background: #fbbf24;
      border-radius: 999px;
      transform-origin: left center;
      animation: splashBar 1.4s cubic-bezier(0.22, 1, 0.36, 1) forwards;
    }
    @keyframes splashBar {
      from { transform: scaleX(0.08); }
      to { transform: scaleX(1); }
    }
    .footer-meta {
      z-index: 2;
      font-size: 12px;
      color: rgba(255, 255, 255, 0.78);
      font-weight: 600;
    }
    .skyline {
      position: absolute;
      left: 0;
      right: 0;
      bottom: 0;
      width: 100%;
      height: 130px;
      opacity: 0.24;
      pointer-events: none;
    }
  `],
  template: `
    <ion-content [fullscreen]="true">
      <main class="splash-shell" (click)="continueNow()">
        <div class="city-pill">KOTA CITY BUS • ELECTRIC FLEET</div>

        <div class="hero-center">
          <div class="logo-mark" aria-hidden="true">
            <svg width="52" height="52" viewBox="0 0 24 24" fill="none">
              <rect x="3.5" y="2.5" width="17" height="15" rx="3.8" fill="#ffffff" />
              <rect x="6" y="5.5" width="12" height="5.8" rx="1.4" fill="#007554" />
              <circle cx="8" cy="14.3" r="1.4" fill="#007554" />
              <circle cx="16" cy="14.3" r="1.4" fill="#007554" />
              <path d="M7 18V20.8M17 18V20.8" stroke="#ffffff" stroke-width="2.2" stroke-linecap="round" />
            </svg>
          </div>

          <h1>{{ lang.t('Kota Live Bus Tracker', 'कोटा लाइव बस ट्रैकर') }}</h1>
          <p class="tagline">
            {{ lang.t('Real-time electric city buses, accurate ETAs & effortless Kota commutes.', 'कोटा की लाइव ई-बस लोकेशन, सटीक आगमन समय और आसान यात्रा प्लानिंग।') }}
          </p>

          <div class="progress-track" aria-hidden="true">
            <div class="progress-fill"></div>
          </div>
        </div>

        <div class="footer-meta">
          Kota, Rajasthan • Smart Passenger App
        </div>

        <svg class="skyline" viewBox="0 0 400 120" fill="none" preserveAspectRatio="none" aria-hidden="true">
          <path d="M0 120V92C65 78 130 70 205 74C280 78 340 66 400 72V120H0Z" fill="#ffffff" />
          <path d="M270 58C270 42 287 32 304 32C321 32 338 42 338 58H270Z" fill="#fbbf24" />
          <rect x="278" y="58" width="6" height="36" fill="#ffffff" />
          <rect x="296" y="58" width="6" height="36" fill="#ffffff" />
          <rect x="314" y="58" width="6" height="36" fill="#ffffff" />
          <rect x="328" y="58" width="6" height="36" fill="#ffffff" />
        </svg>
      </main>
    </ion-content>
  `,
})
export class SplashPage implements OnInit, OnDestroy {
  private router = inject(Router);
  private appState = inject(AppStateService);
  lang = inject(LangService);

  private timer?: ReturnType<typeof setTimeout>;
  private navigated = false;

  ngOnInit(): void {
    this.timer = setTimeout(() => this.continueNow(), 1500);
  }

  ngOnDestroy(): void {
    if (this.timer) clearTimeout(this.timer);
  }

  continueNow(): void {
    if (this.navigated) return;
    this.navigated = true;
    if (this.timer) clearTimeout(this.timer);
    if (this.appState.hasCompletedSetup()) {
      this.router.navigateByUrl('/tabs/home', { replaceUrl: true });
    } else if (!this.appState.languageChosen()) {
      this.router.navigateByUrl('/language', { replaceUrl: true });
    } else {
      this.router.navigateByUrl('/onboarding', { replaceUrl: true });
    }
  }
}
