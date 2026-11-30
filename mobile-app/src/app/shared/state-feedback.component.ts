import { ChangeDetectionStrategy, Component, EventEmitter, Input, Output, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { IonIcon } from '@ionic/angular/standalone';
import { addIcons } from 'ionicons';
import {
  busOutline,
  cloudOfflineOutline,
  locateOutline,
  lockClosedOutline,
  refreshOutline,
  calendarOutline,
  locationOutline,
} from 'ionicons/icons';
import { LangService } from '../core/lang.service';

export type AppFeedbackState = 'no-bus' | 'gps-unavailable' | 'no-internet' | 'permission-denied';

@Component({
  selector: 'app-state-feedback',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [CommonModule, IonIcon],
  styles: [`
    .state-card {
      background: var(--kb-surface);
      border: 1px solid var(--kb-border);
      border-radius: 18px;
      padding: 22px 18px;
      text-align: center;
      box-shadow: var(--kb-shadow-sm);
      margin: 10px 0;
    }
    .state-card.compact {
      padding: 14px;
      text-align: left;
      display: flex;
      align-items: center;
      gap: 12px;
    }
    .state-badge {
      width: 58px;
      height: 58px;
      border-radius: 18px;
      margin: 0 auto 12px;
      display: flex;
      align-items: center;
      justify-content: center;
      font-size: 28px;
    }
    .state-card.compact .state-badge {
      width: 44px;
      height: 44px;
      border-radius: 12px;
      margin: 0;
      font-size: 22px;
      flex-shrink: 0;
    }
    .st-no-bus { background: #fef3c7; color: #b45309; }
    .st-gps { background: #e0f2fe; color: #0369a1; }
    .st-net { background: #fee2e2; color: #b91c1c; }
    .st-perm { background: #ede9fe; color: #6d28d9; }

    h3 {
      margin: 0 0 6px;
      font-size: 16px;
      font-weight: 800;
      color: var(--kb-ink);
    }
    .state-card.compact h3 { font-size: 14px; margin-bottom: 2px; }
    p {
      margin: 0;
      font-size: 13px;
      line-height: 1.5;
      color: var(--kb-muted);
    }
    .state-card.compact p { font-size: 12px; }

    .actions {
      margin-top: 14px;
      display: flex;
      flex-wrap: wrap;
      justify-content: center;
      gap: 8px;
    }
    .state-card.compact .actions {
      margin-top: 8px;
      justify-content: flex-start;
    }
    .btn-primary {
      min-height: 44px;
      padding: 0 16px;
      border-radius: 12px;
      border: none;
      background: var(--kb-brand);
      color: #ffffff;
      font-size: 13px;
      font-weight: 800;
      display: inline-flex;
      align-items: center;
      gap: 6px;
      cursor: pointer;
    }
    .btn-secondary {
      min-height: 44px;
      padding: 0 14px;
      border-radius: 12px;
      border: 1px solid var(--kb-border);
      background: var(--kb-surface);
      color: var(--kb-ink);
      font-size: 13px;
      font-weight: 700;
      display: inline-flex;
      align-items: center;
      gap: 6px;
      cursor: pointer;
    }
  `],
  template: `
    <div class="state-card" [class.compact]="compact" role="status" aria-live="polite">
      <div class="state-badge" [ngClass]="badgeClass()" aria-hidden="true">
        <ion-icon [name]="iconName()"></ion-icon>
      </div>

      <div style="flex:1; min-width:0;">
        <h3>{{ resolvedTitle() }}</h3>
        <p>{{ resolvedMessage() }}</p>

        @if (primaryLabel || secondaryLabel) {
          <div class="actions">
            @if (primaryLabel) {
              <button type="button" class="btn-primary pressable" (click)="primaryAction.emit()">
                <ion-icon [name]="primaryIcon()" aria-hidden="true"></ion-icon>
                <span>{{ primaryLabel }}</span>
              </button>
            }
            @if (secondaryLabel) {
              <button type="button" class="btn-secondary pressable" (click)="secondaryAction.emit()">
                <span>{{ secondaryLabel }}</span>
              </button>
            }
          </div>
        }
      </div>
    </div>
  `,
})
export class StateFeedbackComponent {
  lang = inject(LangService);

  @Input({ required: true }) type!: AppFeedbackState;
  @Input() compact = false;
  @Input() title = '';
  @Input() message = '';
  @Input() primaryLabel = '';
  @Input() secondaryLabel = '';

  @Output() primaryAction = new EventEmitter<void>();
  @Output() secondaryAction = new EventEmitter<void>();

  constructor() {
    addIcons({
      busOutline,
      cloudOfflineOutline,
      locateOutline,
      lockClosedOutline,
      refreshOutline,
      calendarOutline,
      locationOutline,
    });
  }

  iconName(): string {
    switch (this.type) {
      case 'no-bus':
        return 'bus-outline';
      case 'gps-unavailable':
        return 'locate-outline';
      case 'no-internet':
        return 'cloud-offline-outline';
      case 'permission-denied':
        return 'lock-closed-outline';
    }
  }

  primaryIcon(): string {
    switch (this.type) {
      case 'no-bus':
        return 'calendar-outline';
      case 'permission-denied':
        return 'location-outline';
      default:
        return 'refresh-outline';
    }
  }

  badgeClass(): string {
    switch (this.type) {
      case 'no-bus':
        return 'st-no-bus';
      case 'gps-unavailable':
        return 'st-gps';
      case 'no-internet':
        return 'st-net';
      case 'permission-denied':
        return 'st-perm';
    }
  }

  resolvedTitle(): string {
    if (this.title) return this.title;
    switch (this.type) {
      case 'no-bus':
        return this.lang.t('No Live Bus Available Right Now', 'अभी कोई लाइव बस उपलब्ध नहीं है');
      case 'gps-unavailable':
        return this.lang.t('GPS Signal Unavailable', 'GPS सिग्नल उपलब्ध नहीं है');
      case 'no-internet':
        return this.lang.t('No Internet Connection', 'इंटरनेट कनेक्शन नहीं है');
      case 'permission-denied':
        return this.lang.t('Location Permission Denied', 'लोकेशन अनुमति बंद है');
    }
  }

  resolvedMessage(): string {
    if (this.message) return this.message;
    switch (this.type) {
      case 'no-bus':
        return this.lang.t(
          'No active bus matches right now. View the scheduled timetable or check nearby routes.',
          'अभी कोई लाइव बस नहीं मिल रही। समय-सारणी या अन्य रूट देखें।'
        );
      case 'gps-unavailable':
        return this.lang.t(
          'Unable to detect your live GPS coordinates. Turn on GPS or select your Kota area manually.',
          'आपकी GPS लोकेशन नहीं मिल पा रही है। GPS चालू करें या अपना कोटा क्षेत्र चुनें।'
        );
      case 'no-internet':
        return this.lang.t(
          'Live bus tracking needs an internet connection. Check mobile data or Wi-Fi and retry.',
          'लाइव बस ट्रैकिंग के लिए इंटरनेट आवश्यक है। मोबाइल डेटा या वाई-फाई जांचें।'
        );
      case 'permission-denied':
        return this.lang.t(
          'Allow Location access in app settings to automatically find nearby Kota bus stops, or pick your area below.',
          'नज़दीकी स्टॉप देखने के लिए लोकेशन अनुमति दें या नीचे अपना कोटा क्षेत्र चुनें।'
        );
    }
  }
}
