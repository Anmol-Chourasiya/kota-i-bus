import { Component, OnInit, effect, inject } from '@angular/core';
import { Router } from '@angular/router';
import { IonApp, IonRouterOutlet, IonToast, IonIcon } from '@ionic/angular/standalone';
import { addIcons } from 'ionicons';
import { syncOutline, cloudOfflineOutline } from 'ionicons/icons';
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
export class AppComponent implements OnInit {
  private socket = inject(SocketService);
  private router = inject(Router);
  liveUpdate = inject(LiveUpdateService);
  appState = inject(AppStateService);
  lang = inject(LangService);

  toastOpen = false;
  toastMessage = '';
  toastButtons: any[] = [];

  constructor() {
    addIcons({ syncOutline, cloudOfflineOutline });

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
  }
}
