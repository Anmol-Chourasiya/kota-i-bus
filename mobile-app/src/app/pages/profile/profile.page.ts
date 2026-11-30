import { ChangeDetectionStrategy, Component, OnInit, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Router } from '@angular/router';
import { IonContent, IonIcon, IonToast } from '@ionic/angular/standalone';
import { addIcons } from 'ionicons';
import {
  personCircleOutline,
  callOutline,
  lockClosedOutline,
  logOutOutline,
  checkmarkCircleOutline,
  starOutline,
  notificationsOutline,
  languageOutline,
  locationOutline,
  helpCircleOutline,
  documentTextOutline,
  chevronForwardOutline,
  cloudOfflineOutline,
  refreshOutline,
} from 'ionicons/icons';
import { AuthService } from '../../core/auth.service';
import { LangService } from '../../core/lang.service';
import { LiveUpdateService } from '../../core/live-update.service';
import { AppStateService, NotificationPrefs } from '../../core/app-state.service';
import { KotaBrandHeaderComponent } from '../../shared/kota-brand-header.component';

type AuthMode = 'otp' | 'password' | 'signup';

@Component({
  selector: 'app-profile',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [CommonModule, FormsModule, IonContent, IonIcon, IonToast, KotaBrandHeaderComponent],
  styles: [`
    .wrap { padding: 14px 16px 34px; background: var(--kb-canvas); min-height: calc(100% - 62px); }
    h1 { margin: 2px 0 4px; font-size: 19px; font-weight: 800; color: var(--kb-ink); }
    .sub { font-size: 12px; color: var(--kb-muted); margin-bottom: 14px; }
    .sec-h {
      font-size: 12px;
      font-weight: 800;
      color: var(--kb-muted);
      text-transform: uppercase;
      letter-spacing: 0.04em;
      margin: 16px 2px 8px;
    }
    .mode-tabs {
      display: grid;
      grid-template-columns: repeat(3, 1fr);
      gap: 6px;
      background: #e7f0ec;
      padding: 4px;
      border-radius: 14px;
      margin-bottom: 12px;
    }
    .mode-btn {
      min-height: 40px;
      border: none;
      border-radius: 10px;
      background: transparent;
      color: var(--kb-muted);
      font-size: 12px;
      font-weight: 800;
      cursor: pointer;
    }
    .mode-btn.active { background: #ffffff; color: var(--kb-brand-hover); box-shadow: var(--kb-shadow-sm); }
    .card {
      background: var(--kb-surface);
      border: 1px solid var(--kb-border);
      border-radius: 16px;
      padding: 15px;
      box-shadow: var(--kb-shadow-sm);
      margin-bottom: 12px;
    }
    .menu-card {
      background: var(--kb-surface);
      border: 1px solid var(--kb-border);
      border-radius: 16px;
      overflow: hidden;
      box-shadow: var(--kb-shadow-sm);
      margin-bottom: 12px;
    }
    .menu-row {
      width: 100%;
      min-height: 54px;
      padding: 12px 14px;
      background: transparent;
      border: none;
      border-bottom: 1px solid #edf3f0;
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 10px;
      text-align: left;
      cursor: pointer;
    }
    .menu-row:last-child { border-bottom: none; }
    .mr-left { display: flex; align-items: center; gap: 11px; min-width: 0; }
    .mr-ico {
      width: 34px;
      height: 34px;
      border-radius: 10px;
      background: var(--kb-mint);
      color: var(--kb-brand);
      display: flex;
      align-items: center;
      justify-content: center;
      font-size: 18px;
      flex-shrink: 0;
    }
    .mr-title { font-size: 14px; font-weight: 800; color: var(--kb-ink); }
    .mr-sub { font-size: 11.5px; color: var(--kb-muted); margin-top: 1px; }

    .toggle-pill {
      min-width: 52px;
      min-height: 30px;
      border-radius: 999px;
      border: none;
      font-size: 11px;
      font-weight: 800;
      cursor: pointer;
      padding: 4px 10px;
      flex-shrink: 0;
    }
    .toggle-pill.on { background: var(--kb-brand); color: #ffffff; }
    .toggle-pill.off { background: #e2e8f0; color: #475569; }

    label { display: block; font-size: 11px; font-weight: 700; color: var(--kb-muted); text-transform: uppercase; margin-bottom: 5px; }
    input {
      width: 100%;
      min-height: 46px;
      padding: 10px 12px;
      border-radius: 12px;
      border: 1.5px solid var(--kb-border);
      background: #f8fbfa;
      color: var(--kb-ink);
      font-size: 15px;
      font-weight: 600;
      margin-bottom: 12px;
      box-sizing: border-box;
    }
    .primary-btn {
      width: 100%;
      min-height: 48px;
      border: none;
      border-radius: 13px;
      background: linear-gradient(135deg, #008962 0%, #006e4f 100%);
      color: #ffffff;
      font-size: 15px;
      font-weight: 800;
      cursor: pointer;
    }
    .danger-btn {
      width: 100%;
      min-height: 46px;
      border: 1px solid #fecaca;
      border-radius: 13px;
      background: #fef2f2;
      color: var(--kb-danger);
      font-size: 14px;
      font-weight: 800;
      display: flex;
      align-items: center;
      justify-content: center;
      gap: 8px;
      cursor: pointer;
    }
    .demo-hint {
      background: var(--kb-mint);
      color: var(--kb-brand-hover);
      border-radius: 10px;
      padding: 9px 11px;
      font-size: 12px;
      font-weight: 600;
      margin-bottom: 12px;
    }
    .err-box { color: var(--kb-danger); font-size: 12px; font-weight: 700; margin: 0 0 10px; }
    .stats-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 10px; margin: 12px 0; }
    .stat-box { background: #f4f8f6; border: 1px solid var(--kb-border); border-radius: 12px; padding: 12px; text-align: center; }
    .stat-val { font-size: 20px; font-weight: 800; color: var(--kb-brand-hover); }
    .stat-lbl { font-size: 11px; font-weight: 700; color: var(--kb-muted); margin-top: 2px; }
  `],
  template: `
    <ion-content>
      <app-kota-brand-header></app-kota-brand-header>

      <main class="wrap">
        @if (auth.user(); as u) {
          <div class="card">
            <div style="display:flex; align-items:center; gap:12px;">
              <div style="width:52px; height:52px; border-radius:50%; background:var(--kb-mint); color:var(--kb-brand); display:flex; align-items:center; justify-content:center; font-size:30px;">
                <ion-icon name="person-circle-outline" aria-hidden="true"></ion-icon>
              </div>
              <div>
                <h1 style="margin:0;">{{ u.name }}</h1>
                <div style="font-size:12px; color:var(--kb-muted); font-weight:600;">
                  +91 {{ u.phone }} @if (u.email) { • {{ u.email }} }
                </div>
                <span class="kb-pill kb-pill-mint" style="margin-top:4px;">{{ u.role }} • {{ u.area || 'Kota' }}</span>
              </div>
            </div>

            <div class="stats-grid tabular">
              <div class="stat-box">
                <div class="stat-val">{{ stats().favoritesCount }}</div>
                <div class="stat-lbl">{{ lang.t('Saved Stops & Routes', 'सेव्ड रूट') }}</div>
              </div>
              <div class="stat-box">
                <div class="stat-val">{{ stats().alertsCount }}</div>
                <div class="stat-lbl">{{ lang.t('Arrival Alerts', 'आगमन अलर्ट') }}</div>
              </div>
            </div>

            <button type="button" class="danger-btn pressable" (click)="logout()">
              <ion-icon name="log-out-outline" aria-hidden="true"></ion-icon>
              <span>{{ lang.t('Sign Out', 'लॉगआउट') }}</span>
            </button>
          </div>
        } @else {
          <h1>{{ lang.t('My Profile & Settings', 'मेरी प्रोफ़ाइल और सेटिंग्स') }}</h1>
          <div class="sub">
            {{ lang.t('Sign in to sync saved Kota stops & alerts, or customize language & notification settings below.', 'सेव्ड स्टॉप व अलर्ट्स सिंक करने के लिए लॉगिन करें या नीचे सेटिंग्स बदलें।') }}
          </div>

          <div class="mode-tabs" role="tablist">
            <button type="button" class="mode-btn" [class.active]="mode() === 'otp'" (click)="setMode('otp')">Phone OTP</button>
            <button type="button" class="mode-btn" [class.active]="mode() === 'password'" (click)="setMode('password')">Password</button>
            <button type="button" class="mode-btn" [class.active]="mode() === 'signup'" (click)="setMode('signup')">Sign Up</button>
          </div>

          <div class="card">
            @if (errorMsg()) {
              <p class="err-box" role="alert">{{ errorMsg() }}</p>
            }

            @if (mode() === 'otp') {
              <div class="demo-hint">
                Instant POC Demo OTP: enter any 10-digit number and verify with OTP <strong>123456</strong>.
              </div>
              <label for="u-otp-phone">Mobile Number (+91)</label>
              <input id="u-otp-phone" [(ngModel)]="otpPhone" type="tel" autocomplete="tel" placeholder="9829111222" />

              @if (!otpSent()) {
                <button type="button" class="primary-btn pressable" (click)="sendOtp()">Send OTP</button>
              } @else {
                <label for="u-otp-code">6-Digit OTP</label>
                <input id="u-otp-code" [(ngModel)]="otpCode" type="text" inputmode="numeric" placeholder="123456" />
                <label for="u-otp-name">Your Name (Optional)</label>
                <input id="u-otp-name" [(ngModel)]="otpName" type="text" placeholder="e.g. Aarav (Talwandi)" />
                <button type="button" class="primary-btn pressable" (click)="verifyOtp()">Verify &amp; Sign In</button>
              }
            }

            @if (mode() === 'password') {
              <div class="demo-hint">
                Demo Student: <strong>9829111222</strong> (or <strong>student&#64;kotabus.in</strong>) • Password: <strong>student123</strong>
              </div>
              <label for="u-login-id">Phone or Email</label>
              <input id="u-login-id" [(ngModel)]="loginId" type="text" autocomplete="username" />
              <label for="u-login-pass">Password</label>
              <input id="u-login-pass" [(ngModel)]="loginPass" type="password" autocomplete="current-password" />
              <button type="button" class="primary-btn pressable" (click)="loginPassword()">Sign In</button>
            }

            @if (mode() === 'signup') {
              <label for="u-reg-name">Full Name *</label>
              <input id="u-reg-name" [(ngModel)]="reg.name" type="text" placeholder="e.g. Riya Verma" />
              <label for="u-reg-phone">10-Digit Mobile *</label>
              <input id="u-reg-phone" [(ngModel)]="reg.phone" type="tel" placeholder="9829000999" />
              <label for="u-reg-email">Email (Optional)</label>
              <input id="u-reg-email" [(ngModel)]="reg.email" type="email" placeholder="riya@example.com" />
              <label for="u-reg-area">Kota Area / Coaching Hub</label>
              <input id="u-reg-area" [(ngModel)]="reg.area" type="text" placeholder="Talwandi / Indra Vihar" />
              <label for="u-reg-pass">Password (min 6 chars) *</label>
              <input id="u-reg-pass" [(ngModel)]="reg.password" type="password" autocomplete="new-password" />
              <button type="button" class="primary-btn pressable" (click)="signup()">Create Account</button>
            }
          </div>
        }

        <!-- App Settings -->
        <div class="sec-h">{{ lang.t('App Preferences', 'ऐप सेटिंग्स') }}</div>
        <div class="menu-card">
          <button type="button" class="menu-row pressable" (click)="openLanguageScreen()">
            <div class="mr-left">
              <div class="mr-ico" aria-hidden="true"><ion-icon name="language-outline"></ion-icon></div>
              <div>
                <div class="mr-title">{{ lang.t('App Language', 'ऐप की भाषा') }}</div>
                <div class="mr-sub">{{ lang.lang() === 'hi' ? 'हिन्दी (Hindi)' : 'English' }}</div>
              </div>
            </div>
            <ion-icon name="chevron-forward-outline" style="color:#94a3b8;" aria-hidden="true"></ion-icon>
          </button>

          <button type="button" class="menu-row pressable" (click)="openPermissions()">
            <div class="mr-left">
              <div class="mr-ico" aria-hidden="true"><ion-icon name="location-outline"></ion-icon></div>
              <div>
                <div class="mr-title">{{ lang.t('Location & Permissions', 'लोकेशन और अनुमतियाँ') }}</div>
                <div class="mr-sub">GPS: {{ appState.gpsStatus() }} • Area: {{ appState.currentArea() }}</div>
              </div>
            </div>
            <ion-icon name="chevron-forward-outline" style="color:#94a3b8;" aria-hidden="true"></ion-icon>
          </button>
        </div>

        <!-- Notification Preferences -->
        <div class="sec-h">{{ lang.t('Notification Preferences', 'सूचना प्राथमिकताएँ') }}</div>
        <div class="menu-card">
          <div class="menu-row" style="cursor:default;">
            <div class="mr-left">
              <div class="mr-ico" aria-hidden="true"><ion-icon name="notifications-outline"></ion-icon></div>
              <div>
                <div class="mr-title">{{ lang.t('Bus Arrival Alerts', 'बस आगमन अलर्ट') }}</div>
                <div class="mr-sub">{{ lang.t('Alert before bus reaches your stop', 'बस आने से पहले सूचना') }}</div>
              </div>
            </div>
            <button type="button" class="toggle-pill" [class.on]="appState.notifPrefs().arrivalAlerts" [class.off]="!appState.notifPrefs().arrivalAlerts" (click)="togglePref('arrivalAlerts')">
              {{ appState.notifPrefs().arrivalAlerts ? 'ON' : 'OFF' }}
            </button>
          </div>

          <div class="menu-row" style="cursor:default;">
            <div class="mr-left">
              <div class="mr-ico" style="background:#fef3c7; color:#b45309;" aria-hidden="true"><ion-icon name="notifications-outline"></ion-icon></div>
              <div>
                <div class="mr-title">{{ lang.t('Delays & Route Diversions', 'देरी व मार्ग परिवर्तन') }}</div>
                <div class="mr-sub">{{ lang.t('Traffic & control room advisories', 'ट्रैफिक व कंट्रोल रूम अपडेट्स') }}</div>
              </div>
            </div>
            <button type="button" class="toggle-pill" [class.on]="appState.notifPrefs().delayAlerts" [class.off]="!appState.notifPrefs().delayAlerts" (click)="togglePref('delayAlerts')">
              {{ appState.notifPrefs().delayAlerts ? 'ON' : 'OFF' }}
            </button>
          </div>

          <div class="menu-row" style="cursor:default;">
            <div class="mr-left">
              <div class="mr-ico" style="background:#e0f2fe; color:#0284c7;" aria-hidden="true"><ion-icon name="notifications-outline"></ion-icon></div>
              <div>
                <div class="mr-title">{{ lang.t('Get-off Stop Reminders', 'उतरने के स्टॉप का अलर्ट') }}</div>
                <div class="mr-sub">{{ lang.t('"Aapka stop aane wala hai" alerts', '"आपका स्टॉप आने वाला है" रिमाइंडर') }}</div>
              </div>
            </div>
            <button type="button" class="toggle-pill" [class.on]="appState.notifPrefs().getOffAlerts" [class.off]="!appState.notifPrefs().getOffAlerts" (click)="togglePref('getOffAlerts')">
              {{ appState.notifPrefs().getOffAlerts ? 'ON' : 'OFF' }}
            </button>
          </div>
        </div>

        <!-- Support & Legal -->
        <div class="sec-h">{{ lang.t('Support & Legal', 'सहायता और कानूनी जानकारी') }}</div>
        <div class="menu-card">
          <button type="button" class="menu-row pressable" (click)="openHelp()">
            <div class="mr-left">
              <div class="mr-ico" aria-hidden="true"><ion-icon name="help-circle-outline"></ion-icon></div>
              <div>
                <div class="mr-title">{{ lang.t('Help & Feedback', 'सहायता और फीडबैक') }}</div>
                <div class="mr-sub">{{ lang.t('Report an issue, complaint & support', 'शिकायत दर्ज करें और सहायता पाएं') }}</div>
              </div>
            </div>
            <ion-icon name="chevron-forward-outline" style="color:#94a3b8;" aria-hidden="true"></ion-icon>
          </button>

          <button type="button" class="menu-row pressable" (click)="openAbout()">
            <div class="mr-left">
              <div class="mr-ico" aria-hidden="true"><ion-icon name="document-text-outline"></ion-icon></div>
              <div>
                <div class="mr-title">{{ lang.t('About, Terms & Privacy Policy', 'ऐप, नियम व गोपनीयता नीति') }}</div>
                <div class="mr-sub">v{{ liveUpdate.currentVersion }} • Play Store &amp; App Store Info</div>
              </div>
            </div>
            <ion-icon name="chevron-forward-outline" style="color:#94a3b8;" aria-hidden="true"></ion-icon>
          </button>

          <button type="button" class="menu-row pressable" (click)="replayOnboarding()">
            <div class="mr-left">
              <div class="mr-ico" style="background:#f1f5f9; color:#475569;" aria-hidden="true"><ion-icon name="refresh-outline"></ion-icon></div>
              <div>
                <div class="mr-title">{{ lang.t('Replay Welcome & Intro Screens', 'वेलकम व इंट्रो स्क्रीन फिर देखें') }}</div>
                <div class="mr-sub">{{ lang.t('Splash → Language → Onboarding → Permissions', 'स्प्लैश → भाषा → ऑनबोर्डिंग → अनुमतियाँ') }}</div>
              </div>
            </div>
            <ion-icon name="chevron-forward-outline" style="color:#94a3b8;" aria-hidden="true"></ion-icon>
          </button>
        </div>

        <!-- Auto Live Updates (OTA) -->
        <div class="card" style="display:flex; align-items:center; justify-content:space-between; gap:10px; padding:12px 14px;">
          <div style="min-width:0;">
            <div style="font-size:12px; font-weight:800; color:var(--kb-ink);">Auto Live Updates (OTA)</div>
            <div style="font-size:11px; color:var(--kb-muted); font-variant-numeric:tabular-nums;">
              Build {{ liveUpdate.currentBuildHash() || liveUpdate.currentVersion }} • Instant sync active
            </div>
          </div>
          <button
            type="button"
            (click)="checkUpdatesNow()"
            style="min-height:44px; padding:0 12px; border-radius:10px; border:1px solid var(--kb-border); background:var(--kb-mint); color:var(--kb-brand); font-size:12px; font-weight:800; cursor:pointer; flex-shrink:0;"
          >
            Check Now
          </button>
        </div>
      </main>

      <ion-toast [isOpen]="toast() !== ''" [message]="toast()" [duration]="3000" (didDismiss)="toast.set('')"></ion-toast>
    </ion-content>
  `,
})
export class ProfilePage implements OnInit {
  private router = inject(Router);
  auth = inject(AuthService);
  lang = inject(LangService);
  liveUpdate = inject(LiveUpdateService);
  appState = inject(AppStateService);

  mode = signal<AuthMode>('otp');
  otpSent = signal(false);
  errorMsg = signal('');
  toast = signal('');
  stats = signal({ favoritesCount: 0, alertsCount: 0 });

  otpPhone = '9829111222';
  otpCode = '123456';
  otpName = '';

  loginId = '9829111222';
  loginPass = 'student123';

  reg = { name: '', phone: '', email: '', area: 'Talwandi, Kota', password: '' };

  constructor() {
    addIcons({
      personCircleOutline,
      callOutline,
      lockClosedOutline,
      logOutOutline,
      checkmarkCircleOutline,
      starOutline,
      notificationsOutline,
      languageOutline,
      locationOutline,
      helpCircleOutline,
      documentTextOutline,
      chevronForwardOutline,
      cloudOfflineOutline,
      refreshOutline,
    });
  }

  ngOnInit(): void {
    if (this.auth.isLoggedIn()) this.refreshStats();
  }

  ionViewWillEnter(): void {
    if (this.auth.isLoggedIn()) this.refreshStats();
  }

  setMode(m: AuthMode): void {
    this.mode.set(m);
    this.errorMsg.set('');
  }

  private refreshStats(): void {
    this.auth.fetchProfileStats().subscribe({
      next: (res) => this.stats.set(res.stats),
      error: () => {},
    });
  }

  sendOtp(): void {
    this.errorMsg.set('');
    this.auth.requestOtp(this.otpPhone).subscribe({
      next: (r) => {
        this.otpSent.set(true);
        this.otpCode = r.demoOtp;
        this.toast.set(r.message);
      },
      error: (e) => this.errorMsg.set(e.error?.error || 'Could not send OTP'),
    });
  }

  verifyOtp(): void {
    this.errorMsg.set('');
    this.auth.verifyOtp(this.otpPhone, this.otpCode, this.otpName).subscribe({
      next: (u) => {
        this.otpSent.set(false);
        this.toast.set(`Welcome, ${u.name}!`);
        this.refreshStats();
      },
      error: (e) => this.errorMsg.set(e.error?.error || 'OTP verification failed'),
    });
  }

  loginPassword(): void {
    this.errorMsg.set('');
    this.auth.loginWithPassword(this.loginId, this.loginPass).subscribe({
      next: (u) => {
        this.toast.set(`Welcome back, ${u.name}!`);
        this.refreshStats();
      },
      error: (e) => this.errorMsg.set(e.error?.error || 'Login failed'),
    });
  }

  signup(): void {
    this.errorMsg.set('');
    this.auth.register(this.reg).subscribe({
      next: (u) => {
        this.toast.set(`Account created! Welcome, ${u.name}.`);
        this.refreshStats();
      },
      error: (e) => this.errorMsg.set(e.error?.error || 'Registration failed'),
    });
  }

  logout(): void {
    this.auth.logout();
    this.toast.set('Signed out cleanly.');
  }

  togglePref(key: keyof NotificationPrefs): void {
    const cur = this.appState.notifPrefs()[key];
    this.appState.updateNotifPref(key, !cur);
    this.toast.set('Notification preference updated.');
  }

  openLanguageScreen(): void {
    this.router.navigate(['/language'], { queryParams: { from: 'settings' } });
  }

  openPermissions(): void {
    this.router.navigate(['/permissions']);
  }

  openHelp(): void {
    this.router.navigate(['/help']);
  }

  openAbout(): void {
    this.router.navigate(['/about']);
  }

  replayOnboarding(): void {
    this.appState.resetOnboarding();
    this.router.navigateByUrl('/splash', { replaceUrl: true });
  }

  async checkUpdatesNow(): Promise<void> {
    const found = await this.liveUpdate.checkNow(true);
    this.toast.set(found ? 'New build found — auto-updating now...' : 'App is already on the latest build.');
  }
}
