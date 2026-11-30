import { ChangeDetectionStrategy, Component, OnInit, computed, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { Router } from '@angular/router';
import { IonContent, IonIcon } from '@ionic/angular/standalone';
import { addIcons } from 'ionicons';
import {
  notifications,
  locationOutline,
  checkmarkCircleOutline,
  timeOutline,
  arrowBackOutline,
} from 'ionicons/icons';
import { ApiService } from '../../core/api.service';
import { LangService } from '../../core/lang.service';
import { ActiveJourneyService } from '../../core/active-journey.service';
import { LiveTripSnapshot } from '../../core/models';

@Component({
  selector: 'app-get-off-alert',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [CommonModule, IonContent, IonIcon],
  styles: [`
    .alert-shell {
      min-height: 100%;
      background: linear-gradient(160deg, #b45309 0%, #92400e 50%, #78350f 100%);
      color: #ffffff;
      padding: calc(28px + env(safe-area-inset-top, 0px)) 20px calc(28px + env(safe-area-inset-bottom, 0px));
      display: flex;
      flex-direction: column;
      justify-content: space-between;
      text-align: center;
    }
    .bell-ring {
      width: 96px;
      height: 96px;
      border-radius: 50%;
      background: rgba(255, 255, 255, 0.18);
      border: 2px solid rgba(255, 255, 255, 0.38);
      display: flex;
      align-items: center;
      justify-content: center;
      font-size: 46px;
      margin: 12px auto 18px;
      box-shadow: 0 0 0 14px rgba(255, 255, 255, 0.08);
    }
    .alert-kicker {
      display: inline-block;
      background: rgba(255, 255, 255, 0.22);
      padding: 5px 14px;
      border-radius: 999px;
      font-size: 11px;
      font-weight: 800;
      letter-spacing: 0.06em;
      text-transform: uppercase;
    }
    h1 {
      margin: 12px 0 6px;
      font-size: 26px;
      font-weight: 800;
      line-height: 1.2;
    }
    .sub-en {
      font-size: 14px;
      opacity: 0.9;
      margin: 0 0 22px;
      font-weight: 600;
    }
    .dest-card {
      background: #ffffff;
      color: var(--kb-ink);
      border-radius: 22px;
      padding: 20px 18px;
      box-shadow: 0 16px 38px rgba(0, 0, 0, 0.25);
      text-align: center;
    }
    .count-badge {
      display: inline-flex;
      align-items: center;
      gap: 6px;
      background: #fef3c7;
      color: #92400e;
      padding: 7px 14px;
      border-radius: 999px;
      font-size: 14px;
      font-weight: 800;
      margin-bottom: 12px;
    }
    .dest-name {
      font-size: 22px;
      font-weight: 800;
      color: var(--kb-ink);
      margin-bottom: 4px;
    }
    .dest-meta {
      font-size: 13px;
      color: var(--kb-muted);
      font-weight: 600;
    }
    .btn-stack {
      display: flex;
      flex-direction: column;
      gap: 10px;
      margin-top: 22px;
    }
    .btn-white {
      width: 100%;
      min-height: 52px;
      border: none;
      border-radius: 14px;
      background: #ffffff;
      color: #055c42;
      font-size: 16px;
      font-weight: 800;
      display: flex;
      align-items: center;
      justify-content: center;
      gap: 8px;
      cursor: pointer;
    }
    .btn-outline-light {
      width: 100%;
      min-height: 48px;
      border: 1.5px solid rgba(255, 255, 255, 0.45);
      border-radius: 14px;
      background: rgba(255, 255, 255, 0.12);
      color: #ffffff;
      font-size: 14px;
      font-weight: 800;
      display: flex;
      align-items: center;
      justify-content: center;
      gap: 8px;
      cursor: pointer;
    }
  `],
  template: `
    <ion-content [fullscreen]="true">
      <main class="alert-shell" role="alert" aria-live="assertive">
        <div>
          <span class="alert-kicker">{{ lang.t('DESTINATION ALERT', 'गंतव्य अलर्ट') }}</span>
          <div class="bell-ring" aria-hidden="true">
            <ion-icon name="notifications"></ion-icon>
          </div>
          <h1>{{ lang.t('Your Stop is Approaching!', 'आपका स्टॉप आने वाला है!') }}</h1>
          <p class="sub-en">
            {{ lang.t('Aapka stop aane wala hai — please get ready near the exit door.', 'कृपया उतरने के लिए तैयार रहें।') }}
          </p>

          <div class="dest-card">
            <div class="count-badge tabular">
              <ion-icon name="location-outline" aria-hidden="true"></ion-icon>
              <span>{{ remainingStops() }} {{ remainingStops() === 1 ? lang.t('Stop Remaining', 'स्टॉप शेष') : lang.t('Stops Remaining', 'स्टॉप शेष') }}</span>
            </div>

            <div class="dest-name">{{ destinationName() }}</div>
            <div class="dest-meta tabular">
              Bus {{ busNumber() }} • {{ lang.t('Expected in', 'अनुमानित समय') }} ~{{ etaMin() }} min
            </div>
          </div>
        </div>

        <div class="btn-stack">
          <button type="button" class="btn-white pressable" (click)="gotOffComplete()">
            <ion-icon name="checkmark-circle-outline" style="font-size:21px;" aria-hidden="true"></ion-icon>
            <span>{{ lang.t('I Got Off — Complete Journey', 'मैं उतर गया — यात्रा पूरी करें') }}</span>
          </button>

          <button type="button" class="btn-outline-light pressable" (click)="snoozeOneStop()">
            <ion-icon name="time-outline" aria-hidden="true"></ion-icon>
            <span>{{ lang.t('Remind Again at 1 Stop Before', '1 स्टॉप पहले फिर याद दिलाएं') }}</span>
          </button>

          <button type="button" class="btn-outline-light pressable" style="border-color:transparent; background:transparent;" (click)="backToJourney()">
            <ion-icon name="arrow-back-outline" aria-hidden="true"></ion-icon>
            <span>{{ lang.t('Back to Active Journey', 'सक्रिय यात्रा पर वापस जाएं') }}</span>
          </button>
        </div>
      </main>
    </ion-content>
  `,
})
export class GetOffAlertPage implements OnInit {
  private router = inject(Router);
  private api = inject(ApiService);
  lang = inject(LangService);
  private journeySvc = inject(ActiveJourneyService);

  trip = signal<LiveTripSnapshot | null>(null);

  destinationName = computed(() => this.journeySvc.activeJourney()?.destinationStopName || 'Kota Junction Railway Station');
  busNumber = computed(() => this.journeySvc.activeJourney()?.busNumber || '101');

  remainingStops = computed(() => {
    const aj = this.journeySvc.activeJourney();
    const t = this.trip();
    if (!aj || !t) return aj?.alertStopsBefore || 2;
    const destIdx = t.timeline.findIndex((s) => s.stopId === aj.destinationStopId);
    const up = t.timeline.filter((s, idx) => s.status === 'UPCOMING' && (destIdx < 0 || idx <= destIdx));
    return Math.max(1, Math.min(aj.alertStopsBefore, up.length || 1));
  });

  etaMin = computed(() => {
    const aj = this.journeySvc.activeJourney();
    const t = this.trip();
    if (!aj || !t) return 4;
    const dest = t.timeline.find((s) => s.stopId === aj.destinationStopId);
    return dest?.etaMinutes || 4;
  });

  constructor() {
    addIcons({ notifications, locationOutline, checkmarkCircleOutline, timeOutline, arrowBackOutline });
  }

  ngOnInit(): void {
    const aj = this.journeySvc.activeJourney();
    if (aj?.tripId) {
      this.api.getTripLive(aj.tripId).subscribe({
        next: (snap) => this.trip.set(snap),
        error: () => {},
      });
    }
  }

  gotOffComplete(): void {
    this.journeySvc.completeJourney(4);
    this.router.navigateByUrl('/journey-completed', { replaceUrl: true });
  }

  snoozeOneStop(): void {
    this.journeySvc.snoozeGetOffAlert();
    this.router.navigateByUrl('/active-journey', { replaceUrl: true });
  }

  backToJourney(): void {
    this.router.navigateByUrl('/active-journey', { replaceUrl: true });
  }
}
