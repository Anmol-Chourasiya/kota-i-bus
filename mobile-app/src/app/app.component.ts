import { Component, OnInit, effect, inject } from '@angular/core';
import { Router } from '@angular/router';
import { IonApp, IonRouterOutlet, IonToast, IonIcon } from '@ionic/angular/standalone';
import { addIcons } from 'ionicons';
import { cloudDownloadOutline, closeOutline } from 'ionicons/icons';
import { SocketService } from './core/socket.service';
import { LiveUpdateService } from './core/live-update.service';

@Component({
  selector: 'app-root',
  standalone: true,
  imports: [IonApp, IonRouterOutlet, IonToast, IonIcon],
  styles: [`
    .ota-banner {
      position: fixed;
      bottom: calc(env(safe-area-inset-bottom, 0px) + 74px);
      left: 12px;
      right: 12px;
      z-index: 9999;
      background: #0f172a;
      color: #ffffff;
      border-radius: 16px;
      padding: 12px 14px;
      box-shadow: 0 14px 36px rgba(15, 23, 42, 0.35);
      border: 1.5px solid #008962;
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 10px;
    }
    .ota-left { display: flex; align-items: center; gap: 10px; min-width: 0; }
    .ota-ico {
      width: 36px; height: 36px; border-radius: 10px; background: #007554;
      display: flex; align-items: center; justify-content: center; font-size: 19px; flex-shrink: 0;
    }
    .ota-title { font-size: 13px; font-weight: 800; }
    .ota-notes { font-size: 11px; color: #cbd5e1; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; max-width: 190px; }
    .ota-actions { display: flex; align-items: center; gap: 6px; flex-shrink: 0; }
    .ota-btn {
      min-height: 44px; padding: 0 14px; border: none; border-radius: 999px;
      background: #008962; color: #ffffff; font-size: 13px; font-weight: 800; cursor: pointer;
    }
    .ota-close {
      width: 40px; height: 40px; border: none; border-radius: 50%;
      background: rgba(255,255,255,0.14); color: #ffffff; display: flex;
      align-items: center; justify-content: center; cursor: pointer;
    }
  `],
  template: `
    <ion-app>
      @if (liveUpdate.availableUpdate(); as upd) {
        <div class="ota-banner" role="alert" aria-live="assertive">
          <div class="ota-left">
            <div class="ota-ico" aria-hidden="true">
              <ion-icon name="cloud-download-outline"></ion-icon>
            </div>
            <div style="min-width:0;">
              <div class="ota-title">
                @if (liveUpdate.status() === 'downloading') {
                  Auto-updating to {{ upd.buildHash }}...
                } @else if (liveUpdate.status() === 'applying') {
                  Applying live update...
                } @else {
                  Live Update {{ upd.buildHash }} Ready
                }
              </div>
              <div class="ota-notes">{{ upd.releaseNotes }}</div>
            </div>
          </div>
          <div class="ota-actions">
            @if (!liveUpdate.applying()) {
              <button type="button" class="ota-btn" (click)="liveUpdate.applyUpdate()">
                Retry
              </button>
              @if (!upd.mandatory) {
                <button type="button" class="ota-close" (click)="liveUpdate.dismiss()" aria-label="Dismiss update notification">
                  <ion-icon name="close-outline" aria-hidden="true"></ion-icon>
                </button>
              }
            }
          </div>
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

  toastOpen = false;
  toastMessage = '';
  toastButtons: any[] = [];

  constructor() {
    addIcons({ cloudDownloadOutline, closeOutline });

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
