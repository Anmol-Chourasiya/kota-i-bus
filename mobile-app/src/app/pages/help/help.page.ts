import { ChangeDetectionStrategy, Component, OnInit, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Router } from '@angular/router';
import { IonContent, IonIcon, IonToast } from '@ionic/angular/standalone';
import { addIcons } from 'ionicons';
import {
  arrowBackOutline,
  callOutline,
  mailOutline,
  chatbubbleEllipsesOutline,
  helpCircleOutline,
  warningOutline,
  checkmarkCircleOutline,
} from 'ionicons/icons';
import { ApiService } from '../../core/api.service';
import { AuthService } from '../../core/auth.service';
import { LangService } from '../../core/lang.service';
import { KotaBrandHeaderComponent } from '../../shared/kota-brand-header.component';

@Component({
  selector: 'app-help',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [CommonModule, FormsModule, IonContent, IonIcon, IonToast, KotaBrandHeaderComponent],
  styles: [`
    .wrap { padding: 12px 16px 34px; background: var(--kb-canvas); min-height: calc(100% - 62px); }
    .sub-nav { display: flex; align-items: center; gap: 8px; margin-bottom: 12px; }
    .back-btn { background: transparent; border: none; min-height: 44px; display: inline-flex; align-items: center; gap: 8px; cursor: pointer; padding: 0; }
    .back-btn h1 { margin: 0; font-size: 18px; font-weight: 800; color: var(--kb-ink); }

    .card {
      background: var(--kb-surface);
      border: 1px solid var(--kb-border);
      border-radius: 16px;
      padding: 15px;
      margin-bottom: 14px;
      box-shadow: var(--kb-shadow-sm);
    }
    .card h2 {
      margin: 0 0 10px;
      font-size: 15px;
      font-weight: 800;
      color: var(--kb-ink);
      display: flex;
      align-items: center;
      gap: 7px;
    }
    .support-row {
      display: flex;
      align-items: center;
      gap: 11px;
      padding: 8px 0;
      border-bottom: 1px solid #edf3f0;
      font-size: 13px;
    }
    .support-row:last-child { border-bottom: none; padding-bottom: 0; }
    label { display: block; font-size: 11px; font-weight: 700; color: var(--kb-muted); text-transform: uppercase; margin: 10px 0 4px; }
    input, select, textarea {
      width: 100%;
      padding: 10px 12px;
      border-radius: 12px;
      border: 1.5px solid var(--kb-border);
      background: #f8fbfa;
      color: var(--kb-ink);
      font-size: 14px;
      font-weight: 600;
      font-family: inherit;
      box-sizing: border-box;
    }
    .submit-btn {
      width: 100%;
      min-height: 48px;
      margin-top: 12px;
      border: none;
      border-radius: 13px;
      background: linear-gradient(135deg, #008962 0%, #006e4f 100%);
      color: #ffffff;
      font-size: 15px;
      font-weight: 800;
      cursor: pointer;
    }
    .ticket-row {
      padding: 10px 0;
      border-bottom: 1px solid #edf3f0;
    }
    .ticket-row:last-child { border-bottom: none; padding-bottom: 0; }
    .faq-item {
      padding: 9px 0;
      border-bottom: 1px solid #edf3f0;
    }
    .faq-item:last-child { border-bottom: none; }
    .faq-q { font-size: 13.5px; font-weight: 800; color: var(--kb-ink); }
    .faq-a { font-size: 12.5px; color: var(--kb-muted); line-height: 1.5; margin-top: 3px; }
  `],
  template: `
    <ion-content>
      <app-kota-brand-header></app-kota-brand-header>

      <main class="wrap">
        <div class="sub-nav">
          <button type="button" class="back-btn pressable" (click)="goBack()" aria-label="Back to profile">
            <ion-icon name="arrow-back-outline" style="font-size:22px; color:var(--kb-ink);" aria-hidden="true"></ion-icon>
            <h1>{{ lang.t('Help & Feedback', 'सहायता और फीडबैक') }}</h1>
          </button>
        </div>

        <!-- Support Information -->
        <section class="card">
          <h2>
            <ion-icon name="call-outline" style="color:var(--kb-brand);" aria-hidden="true"></ion-icon>
            <span>{{ lang.t('Kota City Bus Control Room', 'कोटा सिटी बस कंट्रोल रूम') }}</span>
          </h2>
          <div class="support-row">
            <ion-icon name="call-outline" style="color:var(--kb-brand); font-size:18px;" aria-hidden="true"></ion-icon>
            <div>
              <strong>{{ lang.t('Passenger Helpline', 'यात्री हेल्पलाइन') }}</strong>
              <div class="tabular" style="color:var(--kb-muted); font-size:12px;">1800-180-6127 • 06:00 AM – 10:00 PM</div>
            </div>
          </div>
          <div class="support-row">
            <ion-icon name="mail-outline" style="color:var(--kb-brand); font-size:18px;" aria-hidden="true"></ion-icon>
            <div>
              <strong>{{ lang.t('Support Email', 'सपोर्ट ईमेल') }}</strong>
              <div style="color:var(--kb-muted); font-size:12px;">support&#64;kotacitybus.in</div>
            </div>
          </div>
        </section>

        <!-- Report an Issue / Submit Complaint -->
        <section class="card">
          <h2>
            <ion-icon name="warning-outline" style="color:var(--kb-danger);" aria-hidden="true"></ion-icon>
            <span>{{ lang.t('Report an Issue or Complaint', 'शिकायत या समस्या दर्ज करें') }}</span>
          </h2>

          <label for="h-cat">{{ lang.t('Category', 'श्रेणी') }}</label>
          <select id="h-cat" [(ngModel)]="category">
            <option value="SKIPPED_STOP">{{ lang.t('Bus did not stop at bus stop', 'बस स्टॉप पर नहीं रुकी') }}</option>
            <option value="SEVERE_DELAY">{{ lang.t('Bus severely delayed', 'बस बहुत देर से चल रही है') }}</option>
            <option value="WRONG_GPS">{{ lang.t('Live GPS location inaccurate', 'लाइव GPS लोकेशन गलत है') }}</option>
            <option value="CLEANLINESS_AC">{{ lang.t('AC / Cleanliness issue', 'एसी या सफाई की समस्या') }}</option>
            <option value="APP_FEEDBACK">{{ lang.t('General App Feedback / Suggestion', 'ऐप फीडबैक / सुझाव') }}</option>
          </select>

          <label for="h-bus">{{ lang.t('Bus Number (Optional)', 'बस नंबर (वैकल्पिक)') }}</label>
          <select id="h-bus" [(ngModel)]="busNumber">
            <option value="">{{ lang.t('Not specific to a bus', 'कोई विशेष बस नहीं') }}</option>
            <option value="101">Bus 101 (Talwandi ↔ Railway Station)</option>
            <option value="105">Bus 105 (Landmark City ↔ Station)</option>
            <option value="108">Bus 108 (Coral Park ↔ Talwandi)</option>
            <option value="102">Bus 102</option>
          </select>

          <label for="h-name">{{ lang.t('Your Name', 'आपका नाम') }}</label>
          <input id="h-name" [(ngModel)]="passengerName" placeholder="e.g. Aarav (Talwandi)" />

          <label for="h-desc">{{ lang.t('Issue Details or Feedback *', 'समस्या या फीडबैक का विवरण *') }}</label>
          <textarea id="h-desc" rows="4" [(ngModel)]="description"
                    [placeholder]="lang.t('Describe what happened, stop name, or suggestion...', 'स्टॉप का नाम और पूरा विवरण लिखें...')"></textarea>

          @if (errorMsg()) {
            <p role="alert" style="color:var(--kb-danger); font-size:12px; font-weight:700; margin:8px 0 0;">
              {{ errorMsg() }}
            </p>
          }

          @if (lastTicket()) {
            <div style="margin-top:10px; background:var(--kb-mint); color:var(--kb-brand-hover); padding:10px 12px; border-radius:12px; font-size:12.5px; font-weight:800; display:flex; align-items:center; gap:7px;">
              <ion-icon name="checkmark-circle-outline" style="font-size:18px;" aria-hidden="true"></ion-icon>
              <span>{{ lang.t('Submitted! Ticket No:', 'दर्ज हुआ! टिकट नंबर:') }} {{ lastTicket() }}</span>
            </div>
          }

          <button type="button" class="submit-btn pressable" (click)="submit()">
            {{ lang.t('Submit to Kota Control Room', 'कंट्रोल रूम को भेजें') }}
          </button>
        </section>

        <!-- Recent Tickets -->
        @if (recentTickets().length > 0) {
          <section class="card">
            <h2>
              <ion-icon name="chatbubble-ellipses-outline" style="color:var(--kb-brand);" aria-hidden="true"></ion-icon>
              <span>{{ lang.t('Recent Control Room Tickets', 'हाल की शिकायतें') }}</span>
            </h2>
            @for (t of recentTickets().slice(0, 4); track t.id) {
              <div class="ticket-row">
                <div style="display:flex; justify-content:space-between; align-items:center; gap:8px;">
                  <strong class="tabular" style="font-size:13px; color:var(--kb-ink);">{{ t.ticket_no }}</strong>
                  <span class="kb-pill" [ngClass]="t.status === 'RESOLVED' ? 'kb-pill-mint' : 'kb-pill-warn'">{{ t.status }}</span>
                </div>
                <div style="font-size:12.5px; color:var(--kb-muted); margin-top:3px;">{{ t.description }}</div>
              </div>
            }
          </section>
        }

        <!-- Quick FAQs -->
        <section class="card">
          <h2>
            <ion-icon name="help-circle-outline" style="color:var(--kb-brand);" aria-hidden="true"></ion-icon>
            <span>{{ lang.t('Frequently Asked Questions', 'अक्सर पूछे जाने वाले सवाल') }}</span>
          </h2>
          <div class="faq-item">
            <div class="faq-q">{{ lang.t('What do Moving, Idle, Charging & Offline mean?', 'Moving, Idle, Charging और Offline का क्या मतलब है?') }}</div>
            <div class="faq-a">{{ lang.t('Moving buses are actively cruising on route; Idle buses are halted at stops/terminals; Charging buses are plugged in at Kota EV depots; Offline buses currently have no GPS signal.', 'Moving बसें रूट पर चल रही हैं, Idle रुकी हुई हैं, Charging डिपो में चार्ज हो रही हैं और Offline में GPS बंद है।') }}</div>
          </div>
          <div class="faq-item">
            <div class="faq-q">{{ lang.t('What if no live bus is available?', 'अगर कोई लाइव बस न दिखे तो क्या करें?') }}</div>
            <div class="faq-a">{{ lang.t('Open All Routes or any Bus Stop and tap Timetable to check first/last bus times and frequency.', 'सभी रूट या स्टॉप पर जाकर टाइमटेबल देखें — वहां पहली व आखिरी बस का पूरा समय मिलता है।') }}</div>
          </div>
        </section>
      </main>

      <ion-toast [isOpen]="toast() !== ''" [message]="toast()" [duration]="3000" (didDismiss)="toast.set('')"></ion-toast>
    </ion-content>
  `,
})
export class HelpPage implements OnInit {
  private api = inject(ApiService);
  private auth = inject(AuthService);
  private router = inject(Router);
  lang = inject(LangService);

  category = 'SKIPPED_STOP';
  busNumber = '101';
  passengerName = this.auth.user()?.name || '';
  description = '';
  errorMsg = signal('');
  lastTicket = signal('');
  toast = signal('');
  recentTickets = signal<any[]>([]);

  constructor() {
    addIcons({
      arrowBackOutline,
      callOutline,
      mailOutline,
      chatbubbleEllipsesOutline,
      helpCircleOutline,
      warningOutline,
      checkmarkCircleOutline,
    });
  }

  ngOnInit(): void {
    this.loadTickets();
  }

  private loadTickets(): void {
    this.api.getComplaints().subscribe({
      next: (list) => this.recentTickets.set(list),
      error: () => {},
    });
  }

  submit(): void {
    if (!this.description.trim()) {
      this.errorMsg.set(this.lang.t('Please describe the issue or feedback before submitting.', 'कृपया सबमिट करने से पहले विवरण लिखें।'));
      return;
    }
    this.errorMsg.set('');
    this.api
      .submitComplaint({
        busNumber: this.busNumber,
        category: this.category,
        description: this.description.trim(),
        passengerName: this.passengerName || 'Kota Commuter',
      })
      .subscribe({
        next: (res) => {
          this.lastTicket.set(res.ticket_no);
          this.description = '';
          this.toast.set(`Submitted cleanly! Ticket ${res.ticket_no}`);
          this.loadTickets();
        },
        error: () => {
          this.errorMsg.set('Unable to submit right now. Check internet connection.');
        },
      });
  }

  goBack(): void {
    this.router.navigate(['/tabs/profile']);
  }
}
