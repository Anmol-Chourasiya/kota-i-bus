import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { Router } from '@angular/router';
import { IonContent, IonIcon } from '@ionic/angular/standalone';
import { addIcons } from 'ionicons';
import { arrowBackOutline, shieldCheckmarkOutline, documentTextOutline, informationCircleOutline } from 'ionicons/icons';
import { LangService } from '../../core/lang.service';
import { LiveUpdateService } from '../../core/live-update.service';
import { KotaBrandHeaderComponent } from '../../shared/kota-brand-header.component';

type LegalTab = 'about' | 'terms' | 'privacy';

@Component({
  selector: 'app-about',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [CommonModule, IonContent, IonIcon, KotaBrandHeaderComponent],
  styles: [`
    .wrap { padding: 12px 16px 34px; background: var(--kb-canvas); min-height: calc(100% - 62px); }
    .sub-nav { display: flex; align-items: center; gap: 8px; margin-bottom: 12px; }
    .back-btn { background: transparent; border: none; min-height: 44px; display: inline-flex; align-items: center; gap: 8px; cursor: pointer; padding: 0; }
    .back-btn h1 { margin: 0; font-size: 18px; font-weight: 800; color: var(--kb-ink); }

    .tabs {
      display: grid;
      grid-template-columns: repeat(3, 1fr);
      gap: 6px;
      background: #e7f0ec;
      padding: 4px;
      border-radius: 14px;
      margin-bottom: 14px;
    }
    .tab-btn {
      min-height: 40px;
      border: none;
      border-radius: 10px;
      background: transparent;
      color: var(--kb-muted);
      font-size: 12px;
      font-weight: 800;
      cursor: pointer;
    }
    .tab-btn.active { background: #ffffff; color: var(--kb-brand-hover); box-shadow: var(--kb-shadow-sm); }

    .card {
      background: var(--kb-surface);
      border: 1px solid var(--kb-border);
      border-radius: 16px;
      padding: 16px;
      box-shadow: var(--kb-shadow-sm);
      font-size: 13.5px;
      line-height: 1.6;
      color: #334155;
    }
    .card h2 { margin: 0 0 10px; font-size: 16px; font-weight: 800; color: var(--kb-ink); }
    .card h3 { margin: 14px 0 5px; font-size: 14px; font-weight: 800; color: var(--kb-ink); }
    .kv-row {
      display: flex;
      justify-content: space-between;
      padding: 9px 0;
      border-bottom: 1px solid #edf3f0;
      font-size: 13px;
    }
    .kv-row:last-child { border-bottom: none; }
  `],
  template: `
    <ion-content>
      <app-kota-brand-header></app-kota-brand-header>

      <main class="wrap">
        <div class="sub-nav">
          <button type="button" class="back-btn pressable" (click)="goBack()" aria-label="Back to profile">
            <ion-icon name="arrow-back-outline" style="font-size:22px; color:var(--kb-ink);" aria-hidden="true"></ion-icon>
            <h1>{{ lang.t('About, Terms & Privacy', 'ऐप, नियम व गोपनीयता') }}</h1>
          </button>
        </div>

        <div class="tabs" role="tablist">
          <button type="button" class="tab-btn" [class.active]="tab() === 'about'" (click)="tab.set('about')">
            {{ lang.t('About App', 'ऐप विवरण') }}
          </button>
          <button type="button" class="tab-btn" [class.active]="tab() === 'terms'" (click)="tab.set('terms')">
            {{ lang.t('Terms', 'नियम व शर्तें') }}
          </button>
          <button type="button" class="tab-btn" [class.active]="tab() === 'privacy'" (click)="tab.set('privacy')">
            {{ lang.t('Privacy', 'गोपनीयता नीति') }}
          </button>
        </div>

        @if (tab() === 'about') {
          <section class="card">
            <h2>{{ lang.t('Kota Live Bus Tracker (Passenger App)', 'कोटा लाइव बस ट्रैकर (यात्री ऐप)') }}</h2>
            <p style="margin-top:0;">
              {{ lang.t('Designed for daily commuters, residents, and coaching students in Kota, Rajasthan to track electric city buses live, plan journeys, view timetables, and receive stop alerts.', 'कोटा के दैनिक यात्रियों और छात्रों के लिए लाइव ई-बस ट्रैकिंग, यात्रा प्लानिंग और स्टॉप अलर्ट्स।') }}
            </p>
            <div class="kv-row">
              <span style="color:var(--kb-muted); font-weight:600;">App Version</span>
              <strong class="tabular">v{{ liveUpdate.currentVersion }}</strong>
            </div>
            <div class="kv-row">
              <span style="color:var(--kb-muted); font-weight:600;">Build Hash</span>
              <strong class="tabular">{{ liveUpdate.currentBuildHash() || 'kota-2026.1' }}</strong>
            </div>
            <div class="kv-row">
              <span style="color:var(--kb-muted); font-weight:600;">City Coverage</span>
              <strong>Kota, Rajasthan</strong>
            </div>
            <div class="kv-row">
              <span style="color:var(--kb-muted); font-weight:600;">Languages</span>
              <strong>English &amp; हिन्दी</strong>
            </div>
          </section>
        }

        @if (tab() === 'terms') {
          <section class="card">
            <h2>Terms of Service</h2>
            <p style="margin-top:0;">Last updated: November 2026</p>
            <h3>1. Service Scope</h3>
            <p>Kota Live Bus Tracker provides real-time bus GPS locations, estimated arrival times (ETAs), route timetables, and journey planning tools for informational use.</p>
            <h3>2. Arrival Estimates</h3>
            <p>Live ETAs depend on GPS telemetry, traffic signals, and city road conditions. Scheduled timetables are shown as fallback whenever live vehicle telemetry is unavailable.</p>
            <h3>3. Acceptable Use</h3>
            <p>Users agree to submit accurate issue reports and avoid automated scraping or misuse of live transit APIs.</p>
          </section>
        }

        @if (tab() === 'privacy') {
          <section class="card">
            <h2>Privacy Policy</h2>
            <p style="margin-top:0;">Last updated: November 2026 — Play Store &amp; App Store Compliance</p>
            <h3>1. Location Data</h3>
            <p>Approximate or precise foreground location is used solely to display nearby Kota bus stops and calculate walking distance. Location is never sold to third-party advertisers.</p>
            <h3>2. Notifications</h3>
            <p>Notification permission is used exclusively for arrival alerts, route diversions, and get-off stop reminders configured by you. You may disable alerts anytime in Settings.</p>
            <h3>3. Account &amp; Data Deletion</h3>
            <p>You may browse without signing in. Signed-in commuters can sign out or request data deletion via support&#64;kotacitybus.in.</p>
          </section>
        }
      </main>
    </ion-content>
  `,
})
export class AboutPage {
  private router = inject(Router);
  lang = inject(LangService);
  liveUpdate = inject(LiveUpdateService);

  tab = signal<LegalTab>('about');

  constructor() {
    addIcons({ arrowBackOutline, shieldCheckmarkOutline, documentTextOutline, informationCircleOutline });
  }

  goBack(): void {
    this.router.navigate(['/tabs/profile']);
  }
}
