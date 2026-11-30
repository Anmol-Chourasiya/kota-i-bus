import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { Router } from '@angular/router';
import { IonContent, IonIcon } from '@ionic/angular/standalone';
import { addIcons } from 'ionicons';
import {
  locationOutline,
  notificationsOutline,
  shieldCheckmarkOutline,
  checkmarkCircle,
  alertCircleOutline,
} from 'ionicons/icons';
import { LangService } from '../../core/lang.service';
import { AppStateService } from '../../core/app-state.service';

@Component({
  selector: 'app-permissions',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [IonContent, IonIcon],
  styles: [`
    .shell {
      min-height: 100%;
      background: var(--kb-canvas);
      padding: calc(28px + env(safe-area-inset-top, 0px)) 20px calc(26px + env(safe-area-inset-bottom, 0px));
      display: flex;
      flex-direction: column;
      justify-content: space-between;
    }
    .shield-box {
      width: 60px;
      height: 60px;
      border-radius: 18px;
      background: var(--kb-mint);
      color: var(--kb-brand);
      display: flex;
      align-items: center;
      justify-content: center;
      font-size: 30px;
      margin-bottom: 16px;
    }
    h1 {
      margin: 0 0 8px;
      font-size: 23px;
      font-weight: 800;
      color: var(--kb-ink);
      letter-spacing: -0.02em;
    }
    .sub {
      margin: 0 0 20px;
      font-size: 14px;
      line-height: 1.5;
      color: var(--kb-muted);
    }
    .perm-card {
      background: var(--kb-surface);
      border: 1px solid var(--kb-border);
      border-radius: 16px;
      padding: 15px;
      display: flex;
      align-items: flex-start;
      gap: 13px;
      margin-bottom: 12px;
      box-shadow: var(--kb-shadow-sm);
    }
    .perm-ico {
      width: 44px;
      height: 44px;
      border-radius: 12px;
      display: flex;
      align-items: center;
      justify-content: center;
      font-size: 22px;
      flex-shrink: 0;
    }
    .perm-title { font-size: 15px; font-weight: 800; color: var(--kb-ink); }
    .perm-desc { font-size: 12.5px; line-height: 1.45; color: var(--kb-muted); margin-top: 3px; }
    .status-banner {
      background: #fffbeb;
      border: 1px solid #fde68a;
      border-radius: 12px;
      padding: 10px 12px;
      font-size: 12px;
      font-weight: 700;
      color: #92400e;
      display: flex;
      align-items: center;
      gap: 8px;
      margin-top: 8px;
    }
    .btn-stack {
      display: flex;
      flex-direction: column;
      gap: 10px;
      margin-top: 20px;
    }
    .allow-btn {
      width: 100%;
      min-height: 52px;
      border: none;
      border-radius: 14px;
      background: linear-gradient(135deg, #008962 0%, #006e4f 100%);
      color: #ffffff;
      font-size: 16px;
      font-weight: 800;
      cursor: pointer;
      box-shadow: 0 8px 20px rgba(0, 117, 84, 0.25);
    }
    .later-btn {
      width: 100%;
      min-height: 48px;
      border: 1px solid var(--kb-border);
      border-radius: 14px;
      background: var(--kb-surface);
      color: var(--kb-muted);
      font-size: 14px;
      font-weight: 800;
      cursor: pointer;
    }
  `],
  template: `
    <ion-content [fullscreen]="true">
      <main class="shell">
        <div>
          <div class="shield-box" aria-hidden="true">
            <ion-icon name="shield-checkmark-outline"></ion-icon>
          </div>

          <h1>{{ lang.t('Enable Smart Commute Permissions', 'बेहतर यात्रा के लिए अनुमतियाँ दें') }}</h1>
          <p class="sub">
            {{ lang.t('Before we ask, here is why Kota Live Bus Tracker needs these two permissions:', 'अनुमति मांगने से पहले जानें कि ये दोनों अनुमतियाँ क्यों ज़रूरी हैं:') }}
          </p>

          <div class="perm-card">
            <div class="perm-ico" style="background:var(--kb-mint); color:var(--kb-brand);" aria-hidden="true">
              <ion-icon name="location-outline"></ion-icon>
            </div>
            <div>
              <div class="perm-title">{{ lang.t('Location Access', 'लोकेशन अनुमति') }}</div>
              <div class="perm-desc">
                {{ lang.t('Automatically shows nearby Kota bus stops, walking distance, and live buses closest to you.', 'आपके पास के बस स्टॉप, पैदल दूरी और नज़दीकी लाइव बसें दिखाने के लिए।') }}
              </div>
            </div>
          </div>

          <div class="perm-card">
            <div class="perm-ico" style="background:#fef3c7; color:#b45309;" aria-hidden="true">
              <ion-icon name="notifications-outline"></ion-icon>
            </div>
            <div>
              <div class="perm-title">{{ lang.t('Arrival & Get-Off Alerts', 'आगमन व स्टॉप अलर्ट्स') }}</div>
              <div class="perm-desc">
                {{ lang.t('Sends alerts before your bus reaches the boarding stop, route diversions, and "Aapka stop aane wala hai" reminders.', 'बस आने से पहले सूचना, रूट डायवर्जन और आपका स्टॉप आने का अलर्ट भेजने के लिए।') }}
              </div>
            </div>
          </div>

          @if (statusNote()) {
            <div class="status-banner" role="status">
              <ion-icon name="alert-circle-outline" style="font-size:18px; flex-shrink:0;" aria-hidden="true"></ion-icon>
              <span>{{ statusNote() }}</span>
            </div>
          }
        </div>

        <div class="btn-stack">
          <button type="button" class="allow-btn pressable" [disabled]="requesting()" (click)="allowPermissions()">
            {{ requesting() ? lang.t('Checking Permissions...', 'अनुमति जांची जा रही है...') : lang.t('Allow', 'अनुमति दें (Allow)') }}
          </button>
          <button type="button" class="later-btn pressable" (click)="notNow()">
            {{ lang.t('Not Now', 'अभी नहीं (Not Now)') }}
          </button>
        </div>
      </main>
    </ion-content>
  `,
})
export class PermissionsPage {
  private router = inject(Router);
  private appState = inject(AppStateService);
  lang = inject(LangService);

  requesting = signal(false);
  statusNote = signal('');

  constructor() {
    addIcons({ locationOutline, notificationsOutline, shieldCheckmarkOutline, checkmarkCircle, alertCircleOutline });
  }

  async allowPermissions(): Promise<void> {
    this.requesting.set(true);
    const gps = await this.appState.detectLiveGps();
    await this.appState.requestNotificationPermission();
    this.appState.markPermissionsAsked();
    this.appState.markOnboarded();
    this.requesting.set(false);

    if (gps.status === 'DENIED') {
      this.statusNote.set(
        this.lang.t(
          'Location permission was denied — you can still pick any Kota area manually on the Home screen.',
          'लोकेशन अनुमति अस्वीकार हुई — आप होम स्क्रीन पर अपना कोटा क्षेत्र चुन सकते हैं।'
        )
      );
      setTimeout(() => this.router.navigateByUrl('/tabs/home', { replaceUrl: true }), 1100);
      return;
    }
    this.router.navigateByUrl('/tabs/home', { replaceUrl: true });
  }

  notNow(): void {
    this.appState.markPermissionsAsked();
    this.appState.markOnboarded();
    this.router.navigateByUrl('/tabs/home', { replaceUrl: true });
  }
}
