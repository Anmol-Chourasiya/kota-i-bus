import { Component, NgZone, OnDestroy, OnInit, effect, inject, signal } from '@angular/core';
import { Router } from '@angular/router';
import { Capacitor, PluginListenerHandle } from '@capacitor/core';
import { App as CapApp } from '@capacitor/app';
import { IonApp, IonRouterOutlet, IonToast, IonIcon, ModalController } from '@ionic/angular/standalone';
import { addIcons } from 'ionicons';
import { syncOutline, cloudOfflineOutline, exitOutline } from 'ionicons/icons';
import { SocketService } from './core/socket.service';
import { LiveUpdateService } from './core/live-update.service';
import { AppStateService } from './core/app-state.service';
import { LangService } from './core/lang.service';

@Component({
  selector: 'app-root',
  standalone: true,
  imports: [IonApp, IonRouterOutlet, IonToast, IonIcon],
  styles: [`
    .offline-strip {
      position: fixed;
      top: env(safe-area-inset-top, 0px);
      left: 0;
      right: 0;
      z-index: 10000;
      background: #991b1b;
      color: #ffffff;
      padding: 6px 14px;
      display: flex;
      align-items: center;
      justify-content: center;
      gap: 8px;
      font-size: 12px;
      font-weight: 700;
    }
    .ota-pill {
      position: fixed;
      bottom: calc(env(safe-area-inset-bottom, 0px) + 74px);
      left: 50%;
      transform: translateX(-50%);
      z-index: 9999;
      background: rgba(15, 23, 42, 0.94);
      color: #ffffff;
      border-radius: 999px;
      padding: 8px 16px;
      box-shadow: 0 10px 28px rgba(15, 23, 42, 0.30);
      border: 1px solid #008962;
      display: inline-flex;
      align-items: center;
      gap: 8px;
      font-size: 12px;
      font-weight: 700;
      pointer-events: none;
      white-space: nowrap;
    }
    .ota-spin {
      font-size: 15px;
      color: #34d399;
      animation: kbSpin 1.1s linear infinite;
    }
    @keyframes kbSpin {
      from { transform: rotate(0deg); }
      to { transform: rotate(360deg); }
    }
    .exit-backdrop {
      position: fixed;
      inset: 0;
      z-index: 20000;
      background: rgba(15, 23, 42, 0.56);
      backdrop-filter: blur(3px);
      display: flex;
      align-items: center;
      justify-content: center;
      padding: 20px;
    }
    .exit-card {
      width: 100%;
      max-width: 330px;
      background: #ffffff;
      border-radius: 20px;
      padding: 22px 20px 18px;
      box-shadow: 0 22px 50px rgba(15, 23, 42, 0.28);
      border: 1px solid #d5e4df;
      text-align: center;
    }
    .exit-ico {
      width: 48px;
      height: 48px;
      margin: 0 auto 12px;
      border-radius: 14px;
      background: #e6f7f1;
      color: #007554;
      display: flex;
      align-items: center;
      justify-content: center;
      font-size: 24px;
    }
    .exit-title {
      margin: 0 0 6px;
      font-size: 17px;
      font-weight: 800;
      color: #0f172a;
    }
    .exit-msg {
      margin: 0 0 18px;
      font-size: 13px;
      color: #475569;
      line-height: 1.45;
    }
    .exit-actions {
      display: grid;
      grid-template-columns: 1fr 1fr;
      gap: 10px;
    }
    .exit-btn {
      min-height: 46px;
      border-radius: 12px;
      font-size: 14px;
      font-weight: 800;
      cursor: pointer;
    }
    .exit-stay {
      background: #f4f8f6;
      color: #0f172a;
      border: 1.5px solid #cbd5e1;
    }
    .exit-confirm {
      background: #b91c1c;
      color: #ffffff;
      border: none;
    }
  `],
  template: `
    <ion-app>
      @if (!appState.isOnline()) {
        <div class="offline-strip" role="alert" aria-live="assertive">
          <ion-icon name="cloud-offline-outline" aria-hidden="true"></ion-icon>
          <span>{{ lang.t('No Internet Connection — Live bus updates paused', 'इंटरनेट बंद है — लाइव अपडेट रुके हैं') }}</span>
        </div>
      }

      @if (liveUpdate.applying()) {
        <div class="ota-pill" role="status" aria-live="polite">
          <ion-icon name="sync-outline" class="ota-spin" aria-hidden="true"></ion-icon>
          <span>
            {{ liveUpdate.status() === 'applying' ? 'Applying latest update...' : 'Syncing latest update...' }}
          </span>
        </div>
      }

      <ion-router-outlet></ion-router-outlet>

      @if (exitDialogOpen()) {
        <div class="exit-backdrop" role="dialog" aria-modal="true" aria-labelledby="exit-app-title" (click)="cancelExit()">
          <div class="exit-card" (click)="$event.stopPropagation()">
            <div class="exit-ico" aria-hidden="true">
              <ion-icon name="exit-outline"></ion-icon>
            </div>
            <h2 id="exit-app-title" class="exit-title">
              {{ lang.t('Exit Kota Live Bus?', 'कोटा लाइव बस बंद करें?') }}
            </h2>
            <p class="exit-msg">
              {{ lang.t('Are you sure you want to exit the app?', 'क्या आप वाकई ऐप से बाहर निकलना चाहते हैं?') }}
            </p>
            <div class="exit-actions">
              <button type="button" class="exit-btn exit-stay" (click)="cancelExit()">
                {{ lang.t('Stay', 'रुकें') }}
              </button>
              <button type="button" class="exit-btn exit-confirm" (click)="confirmExit()">
                {{ lang.t('Exit App', 'बाहर निकलें') }}
              </button>
            </div>
          </div>
        </div>
      }

      <ion-toast
        [isOpen]="toastOpen"
        [message]="toastMessage"
        [duration]="6500"
        position="bottom"
        color="primary"
        [buttons]="toastButtons"
        (didDismiss)="toastOpen = false"
      ></ion-toast>
    </ion-app>
  `,
})
export class AppComponent implements OnInit, OnDestroy {
  private socket = inject(SocketService);
  private router = inject(Router);
  private zone = inject(NgZone);
  private modalCtrl = inject(ModalController);
  liveUpdate = inject(LiveUpdateService);
  appState = inject(AppStateService);
  lang = inject(LangService);

  exitDialogOpen = signal(false);
  toastOpen = false;
  toastMessage = '';
  toastButtons: any[] = [];

  private backListener?: PluginListenerHandle;

  constructor() {
    addIcons({ syncOutline, cloudOfflineOutline, exitOutline });

    effect(() => {
      const alert = this.socket.latestAlertToast();
      if (alert) {
        this.toastMessage = alert.message;
        this.toastButtons = alert.tripId
          ? [
              {
                text: 'Track Now',
                handler: () => this.router.navigate(['/track', alert.tripId]),
              },
            ]
          : [];
        this.toastOpen = true;
      }
    });
  }

  ngOnInit(): void {
    this.liveUpdate.init();
    void this.registerAndroidBackButton();
  }

  ngOnDestroy(): void {
    void this.backListener?.remove();
  }

  private async registerAndroidBackButton(): Promise<void> {
    if (!Capacitor.isNativePlatform()) return;
    try {
      this.backListener = await CapApp.addListener('backButton', () => {
        this.zone.run(() => {
          void this.handleBackPress();
        });
      });
    } catch {}
  }

  private async handleBackPress(): Promise<void> {
    // 1. Close any open Ionic modal first
    const topModal = await this.modalCtrl.getTop();
    if (topModal) {
      await topModal.dismiss();
      return;
    }

    // 2. If exit dialog is already visible, pressing back cancels exit
    if (this.exitDialogOpen()) {
      this.exitDialogOpen.set(false);
      return;
    }

    // 3. On any screen other than Home (/tabs/home), push to Home first!
    const currentPath = this.router.url.split('?')[0].split('#')[0];
    if (currentPath !== '/tabs/home') {
      await this.router.navigateByUrl('/tabs/home', { replaceUrl: true });
      return;
    }

    // 4. Already on Home -> ask user for exit confirmation
    this.exitDialogOpen.set(true);
  }

  cancelExit(): void {
    this.exitDialogOpen.set(false);
  }

  confirmExit(): void {
    this.exitDialogOpen.set(false);
    if (Capacitor.isNativePlatform()) {
      void CapApp.exitApp();
    }
  }
}
