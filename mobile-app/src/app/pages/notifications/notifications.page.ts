import { ChangeDetectionStrategy, Component, OnInit, computed, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { Router } from '@angular/router';
import { IonContent, IonIcon, IonRefresher, IonRefresherContent } from '@ionic/angular/standalone';
import { addIcons } from 'ionicons';
import {
  notificationsOutline,
  timeOutline,
  warningOutline,
  gitBranchOutline,
  megaphoneOutline,
  checkmarkDoneOutline,
  chevronForwardOutline,
} from 'ionicons/icons';
import { ApiService } from '../../core/api.service';
import { LangService } from '../../core/lang.service';
import { AppStateService } from '../../core/app-state.service';
import { NotificationItem } from '../../core/models';
import { KotaBrandHeaderComponent } from '../../shared/kota-brand-header.component';

type NotifFilter = 'ALL' | 'ARRIVAL' | 'DELAY' | 'DIVERSION' | 'SERVICE';

@Component({
  selector: 'app-notifications',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [CommonModule, IonContent, IonIcon, IonRefresher, IonRefresherContent, KotaBrandHeaderComponent],
  styles: [`
    .wrap { padding: 14px 16px 32px; background: var(--kb-canvas); min-height: calc(100% - 62px); }
    .head-row { display: flex; justify-content: space-between; align-items: center; gap: 8px; margin-bottom: 12px; }
    h1 { margin: 0; font-size: 19px; font-weight: 800; color: var(--kb-ink); }
    .mark-btn {
      min-height: 36px;
      padding: 5px 11px;
      border-radius: 999px;
      border: 1px solid var(--kb-border);
      background: var(--kb-surface);
      color: var(--kb-brand);
      font-size: 11.5px;
      font-weight: 800;
      display: inline-flex;
      align-items: center;
      gap: 4px;
      cursor: pointer;
    }

    .filter-strip {
      display: flex;
      gap: 6px;
      overflow-x: auto;
      padding-bottom: 10px;
      scrollbar-width: none;
    }
    .filter-strip::-webkit-scrollbar { display: none; }
    .f-chip {
      min-height: 36px;
      padding: 5px 12px;
      border-radius: 999px;
      border: 1px solid var(--kb-border);
      background: var(--kb-surface);
      color: var(--kb-muted);
      font-size: 12px;
      font-weight: 800;
      white-space: nowrap;
      cursor: pointer;
    }
    .f-chip.active { background: var(--kb-brand); color: #ffffff; border-color: var(--kb-brand); }

    .notif-card {
      width: 100%;
      background: var(--kb-surface);
      border: 1px solid var(--kb-border);
      border-radius: 16px;
      padding: 13px 14px;
      margin-bottom: 10px;
      display: flex;
      align-items: flex-start;
      gap: 12px;
      text-align: left;
      cursor: pointer;
      box-shadow: var(--kb-shadow-sm);
      position: relative;
    }
    .notif-card.unread { border-left: 4px solid var(--kb-brand); }
    .n-ico {
      width: 40px;
      height: 40px;
      border-radius: 12px;
      display: flex;
      align-items: center;
      justify-content: center;
      font-size: 20px;
      flex-shrink: 0;
    }
    .n-title { font-size: 14px; font-weight: 800; color: var(--kb-ink); }
    .n-msg { font-size: 12.5px; color: var(--kb-muted); line-height: 1.45; margin-top: 3px; }
    .n-foot { display: flex; align-items: center; justify-content: space-between; gap: 8px; margin-top: 7px; font-size: 11px; color: #64748b; font-weight: 700; }
    .empty-box {
      background: var(--kb-surface);
      border: 1.5px dashed #cbd5e1;
      border-radius: 16px;
      padding: 24px 16px;
      text-align: center;
      color: var(--kb-muted);
      font-size: 13px;
    }
  `],
  template: `
    <ion-content>
      <ion-refresher slot="fixed" (ionRefresh)="refresh($event)">
        <ion-refresher-content></ion-refresher-content>
      </ion-refresher>

      <app-kota-brand-header></app-kota-brand-header>

      <main class="wrap">
        <div class="head-row">
          <h1>{{ lang.t('Notifications & Alerts', 'सूचनाएँ और अलर्ट्स') }}</h1>
          <button type="button" class="mark-btn pressable" (click)="markAllRead()">
            <ion-icon name="checkmark-done-outline" aria-hidden="true"></ion-icon>
            <span>{{ lang.t('Mark Read', 'सब पढ़ें') }}</span>
          </button>
        </div>

        <div class="filter-strip" role="tablist" aria-label="Filter notifications">
          <button type="button" class="f-chip" [class.active]="filter() === 'ALL'" (click)="filter.set('ALL')">
            {{ lang.t('All', 'सभी') }} ({{ items().length }})
          </button>
          <button type="button" class="f-chip" [class.active]="filter() === 'ARRIVAL'" (click)="filter.set('ARRIVAL')">
            {{ lang.t('Arrivals', 'आगमन') }}
          </button>
          <button type="button" class="f-chip" [class.active]="filter() === 'DELAY'" (click)="filter.set('DELAY')">
            {{ lang.t('Delays', 'देरी') }}
          </button>
          <button type="button" class="f-chip" [class.active]="filter() === 'DIVERSION'" (click)="filter.set('DIVERSION')">
            {{ lang.t('Diversions', 'डायवर्जन') }}
          </button>
          <button type="button" class="f-chip" [class.active]="filter() === 'SERVICE'" (click)="filter.set('SERVICE')">
            {{ lang.t('Service', 'सेवा सूचना') }}
          </button>
        </div>

        @if (loading()) {
          <div style="display:flex; flex-direction:column; gap:10px;">
            <div class="kb-skeleton" style="height:96px;"></div>
            <div class="kb-skeleton" style="height:96px;"></div>
          </div>
        } @else if (filtered().length === 0) {
          <div class="empty-box">
            {{ lang.t('No notifications in this category right now.', 'इस श्रेणी में अभी कोई सूचना नहीं है।') }}
          </div>
        } @else {
          @for (n of filtered(); track n.id) {
            <button type="button" class="notif-card pressable" [class.unread]="!isRead(n.id)" (click)="openItem(n)">
              <div class="n-ico" [ngStyle]="icoStyle(n.category)" aria-hidden="true">
                <ion-icon [name]="icoName(n.category)"></ion-icon>
              </div>
              <div style="flex:1; min-width:0;">
                <div class="n-title">{{ lang.t(n.titleEn, n.titleHi) }}</div>
                <div class="n-msg">{{ lang.t(n.messageEn, n.messageHi) }}</div>
                <div class="n-foot">
                  <span class="kb-pill" [ngClass]="pillCls(n.category)" style="padding:2px 8px; font-size:10px;">
                    {{ n.category }}
                  </span>
                  <span class="tabular">{{ formatRel(n.createdAt) }}</span>
                </div>
              </div>
              @if (n.tripId || n.routeId) {
                <ion-icon name="chevron-forward-outline" style="color:#94a3b8; margin-top:4px; flex-shrink:0;" aria-hidden="true"></ion-icon>
              }
            </button>
          }
        }
      </main>
    </ion-content>
  `,
})
export class NotificationsPage implements OnInit {
  private api = inject(ApiService);
  private router = inject(Router);
  lang = inject(LangService);
  appState = inject(AppStateService);

  loading = signal(true);
  items = signal<NotificationItem[]>([]);
  filter = signal<NotifFilter>('ALL');

  filtered = computed(() => {
    const f = this.filter();
    if (f === 'ALL') return this.items();
    return this.items().filter((i) => i.category === f);
  });

  constructor() {
    addIcons({
      notificationsOutline,
      timeOutline,
      warningOutline,
      gitBranchOutline,
      megaphoneOutline,
      checkmarkDoneOutline,
      chevronForwardOutline,
    });
  }

  ngOnInit(): void {
    this.load();
  }

  ionViewWillEnter(): void {
    this.load();
  }

  load(done?: () => void): void {
    this.api.getNotifications().subscribe({
      next: (list) => {
        this.items.set(list);
        this.loading.set(false);
        done?.();
      },
      error: () => {
        this.loading.set(false);
        done?.();
      },
    });
  }

  refresh(ev: any): void {
    this.load(() => ev.target.complete());
  }

  isRead(id: string): boolean {
    return this.appState.readNotifIds().includes(id);
  }

  markAllRead(): void {
    this.appState.markNotifsRead(this.items().map((i) => i.id));
  }

  icoName(cat: NotificationItem['category']): string {
    if (cat === 'ARRIVAL') return 'notifications-outline';
    if (cat === 'DELAY') return 'time-outline';
    if (cat === 'DIVERSION') return 'git-branch-outline';
    return 'megaphone-outline';
  }

  icoStyle(cat: NotificationItem['category']): Record<string, string> {
    if (cat === 'ARRIVAL') return { background: '#e6f7f1', color: '#007554' };
    if (cat === 'DELAY') return { background: '#fef3c7', color: '#b45309' };
    if (cat === 'DIVERSION') return { background: '#fee2e2', color: '#b91c1c' };
    return { background: '#e0f2fe', color: '#0284c7' };
  }

  pillCls(cat: NotificationItem['category']): string {
    if (cat === 'ARRIVAL') return 'kb-pill-mint';
    if (cat === 'DELAY') return 'kb-pill-warn';
    if (cat === 'DIVERSION') return 'kb-pill-danger';
    return 'kb-pill-info';
  }

  formatRel(iso: string): string {
    try {
      return new Date(iso).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
    } catch {
      return 'Just now';
    }
  }

  openItem(n: NotificationItem): void {
    this.appState.markNotifsRead([n.id]);
    if (n.tripId) this.router.navigate(['/track', n.tripId]);
    else if (n.routeId) this.router.navigate(['/timetable', n.routeId]);
  }
}
