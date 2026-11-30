import { ChangeDetectionStrategy, Component, OnInit, OnDestroy, inject, signal, effect, computed } from '@angular/core';
import { CommonModule } from '@angular/common';
import { Router } from '@angular/router';
import {
  IonContent,
  IonIcon,
  IonRefresher,
  IonRefresherContent,
  IonModal,
  IonHeader,
  IonToolbar,
  IonTitle,
  IonButtons,
  IonButton,
} from '@ionic/angular/standalone';
import { addIcons } from 'ionicons';
import {
  location,
  chevronDownOutline,
  locateOutline,
  searchOutline,
  gitBranchOutline,
  busOutline,
  notificationsOutline,
  starOutline,
  chevronForwardOutline,
  informationCircleOutline,
  closeOutline,
  flashOutline,
  mapOutline,
  expandOutline,
  listOutline,
  navigateCircleOutline,
  batteryChargingOutline,
  pauseCircleOutline,
  cloudOfflineOutline,
  playCircleOutline,
} from 'ionicons/icons';
import { ApiService } from '../../core/api.service';
import { getApiBaseUrl } from '../../core/api-config';
import { SocketService } from '../../core/socket.service';
import { LangService } from '../../core/lang.service';
import { AppStateService } from '../../core/app-state.service';
import { ActiveJourneyService } from '../../core/active-journey.service';
import { FleetBus, HomePayload, LiveBusSummary, VehicleState } from '../../core/models';
import { KotaBrandHeaderComponent } from '../../shared/kota-brand-header.component';
import { KotaMapComponent, MapBusPin, MapStopPin } from '../../shared/kota-map.component';
import { StateFeedbackComponent } from '../../shared/state-feedback.component';

type FleetFilter = 'ALL' | VehicleState;

@Component({
  selector: 'app-home',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    CommonModule,
    IonContent,
    IonIcon,
    IonRefresher,
    IonRefresherContent,
    IonModal,
    IonHeader,
    IonToolbar,
    IonTitle,
    IonButtons,
    IonButton,
    KotaBrandHeaderComponent,
    KotaMapComponent,
    StateFeedbackComponent,
  ],
  styles: [`
    .page-body {
      padding: 12px 16px 28px;
      background: var(--kb-canvas);
      min-height: calc(100% - 62px);
    }

    .loc-row {
      display: flex;
      justify-content: space-between;
      align-items: center;
      margin-bottom: 10px;
      gap: 8px;
    }
    .loc-btn {
      background: transparent;
      border: none;
      padding: 4px 0;
      min-height: 44px;
      display: flex;
      align-items: center;
      gap: 8px;
      text-align: left;
      cursor: pointer;
    }
    .loc-lbl { font-size: 11px; color: var(--kb-muted); font-weight: 600; line-height: 1.15; }
    .loc-val {
      font-size: 16px;
      font-weight: 800;
      color: var(--kb-ink);
      display: inline-flex;
      align-items: center;
      gap: 4px;
    }
    .gps-circle-btn {
      width: 44px;
      height: 44px;
      border-radius: 50%;
      background: var(--kb-surface);
      border: 1px solid var(--kb-border);
      display: flex;
      align-items: center;
      justify-content: center;
      color: var(--kb-brand);
      font-size: 20px;
      cursor: pointer;
      box-shadow: var(--kb-shadow-sm);
      flex-shrink: 0;
    }

    .search-row {
      display: flex;
      gap: 8px;
      margin-bottom: 12px;
    }
    .search-pill {
      flex: 1;
      min-height: 48px;
      background: var(--kb-surface);
      border: 1.6px solid var(--kb-brand);
      border-radius: 14px;
      padding: 10px 13px;
      display: flex;
      align-items: center;
      gap: 9px;
      color: var(--kb-muted);
      font-size: 14px;
      font-weight: 600;
      cursor: pointer;
      text-align: left;
      box-shadow: 0 2px 8px rgba(0, 117, 84, 0.08);
    }
    .bus-no-btn {
      min-height: 48px;
      padding: 0 12px;
      background: var(--kb-mint);
      border: 1.5px solid var(--kb-mint-border);
      border-radius: 14px;
      color: var(--kb-brand-hover);
      font-size: 12px;
      font-weight: 800;
      display: inline-flex;
      align-items: center;
      gap: 5px;
      cursor: pointer;
      flex-shrink: 0;
    }

    .active-journey-bar {
      width: 100%;
      background: linear-gradient(135deg, #007554 0%, #055c42 100%);
      color: #ffffff;
      border: none;
      border-radius: 15px;
      padding: 12px 14px;
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 10px;
      margin-bottom: 12px;
      text-align: left;
      cursor: pointer;
      box-shadow: 0 6px 18px rgba(0, 117, 84, 0.25);
    }

    /* Fleet Status Filter Strip (Moving / Idle / Charging / Offline) */
    .fleet-head {
      display: flex;
      justify-content: space-between;
      align-items: center;
      margin-bottom: 8px;
    }
    .fleet-chips {
      display: flex;
      gap: 6px;
      overflow-x: auto;
      padding-bottom: 8px;
      scrollbar-width: none;
    }
    .fleet-chips::-webkit-scrollbar { display: none; }
    .f-chip {
      min-height: 36px;
      padding: 5px 10px;
      border-radius: 999px;
      border: 1px solid var(--kb-border);
      background: var(--kb-surface);
      color: var(--kb-ink);
      font-size: 11.5px;
      font-weight: 800;
      display: inline-flex;
      align-items: center;
      gap: 5px;
      white-space: nowrap;
      cursor: pointer;
      flex-shrink: 0;
    }
    .f-chip.active-ALL { background: #0f172a; color: #ffffff; border-color: #0f172a; }
    .f-chip.active-MOVING { background: #007554; color: #ffffff; border-color: #007554; }
    .f-chip.active-IDLE { background: #d97706; color: #ffffff; border-color: #d97706; }
    .f-chip.active-CHARGING { background: #0284c7; color: #ffffff; border-color: #0284c7; }
    .f-chip.active-OFFLINE { background: #475569; color: #ffffff; border-color: #475569; }
    .f-dot { width: 8px; height: 8px; border-radius: 50%; display: inline-block; }

    .map-frame { position: relative; }
    .expand-map-btn {
      position: absolute;
      top: 10px;
      right: 10px;
      z-index: 500;
      min-height: 36px;
      padding: 6px 11px;
      border-radius: 999px;
      background: rgba(255, 255, 255, 0.95);
      border: 1px solid var(--kb-border);
      color: var(--kb-ink);
      font-size: 11px;
      font-weight: 800;
      display: inline-flex;
      align-items: center;
      gap: 5px;
      cursor: pointer;
      box-shadow: 0 3px 10px rgba(15, 23, 42, 0.14);
    }

    .action-grid {
      display: grid;
      grid-template-columns: repeat(4, 1fr);
      gap: 8px;
      margin: 12px 0 16px;
    }
    .action-tile {
      background: var(--kb-surface);
      border: 1px solid var(--kb-border);
      border-radius: 14px;
      padding: 11px 4px;
      min-height: 68px;
      display: flex;
      flex-direction: column;
      align-items: center;
      justify-content: center;
      gap: 6px;
      cursor: pointer;
      text-align: center;
      box-shadow: var(--kb-shadow-sm);
    }
    .action-tile.featured {
      background: var(--kb-mint);
      border-color: var(--kb-mint-border);
    }
    .action-tile ion-icon { font-size: 20px; color: var(--kb-brand-hover); }
    .action-tile span { font-size: 11px; font-weight: 700; color: var(--kb-ink); line-height: 1.2; }

    .sec-head {
      display: flex;
      justify-content: space-between;
      align-items: center;
      margin: 14px 2px 8px;
    }
    .sec-title {
      display: inline-flex;
      align-items: center;
      gap: 7px;
      font-size: 15px;
      font-weight: 800;
      color: var(--kb-ink);
      margin: 0;
    }
    .view-all-btn {
      background: transparent;
      border: none;
      padding: 6px 4px;
      min-height: 36px;
      font-size: 12px;
      font-weight: 700;
      color: var(--kb-brand);
      cursor: pointer;
    }

    .list-card {
      background: var(--kb-surface);
      border: 1px solid var(--kb-border);
      border-radius: 16px;
      overflow: hidden;
      box-shadow: var(--kb-shadow-sm);
    }
    .list-row {
      width: 100%;
      background: transparent;
      border: none;
      border-bottom: 1px solid #edf3f0;
      display: flex;
      align-items: center;
      justify-content: space-between;
      padding: 12px 13px;
      min-height: 54px;
      cursor: pointer;
      gap: 10px;
      text-align: left;
    }
    .list-row:last-child { border-bottom: none; }
    .row-left { display: flex; align-items: center; gap: 10px; min-width: 0; flex: 1; }
    .stop-ico {
      width: 32px;
      height: 32px;
      border-radius: 10px;
      background: var(--kb-mint);
      color: var(--kb-brand);
      display: flex;
      align-items: center;
      justify-content: center;
      font-size: 16px;
      flex-shrink: 0;
    }
    .bus-ico {
      width: 32px;
      height: 32px;
      border-radius: 10px;
      display: flex;
      align-items: center;
      justify-content: center;
      font-size: 16px;
      flex-shrink: 0;
    }
    .row-name { font-size: 14px; font-weight: 700; color: var(--kb-ink); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
    .row-sub { font-size: 12px; color: var(--kb-muted); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; margin-top: 2px; }
    .dist-right { display: inline-flex; align-items: center; gap: 6px; font-size: 12.5px; color: var(--kb-muted); font-weight: 600; flex-shrink: 0; }
    .eta-pill {
      background: var(--kb-mint);
      color: var(--kb-brand-hover);
      font-weight: 800;
      font-size: 12px;
      padding: 5px 10px;
      border-radius: 999px;
      flex-shrink: 0;
    }

    .fav-strip {
      display: flex;
      gap: 10px;
      overflow-x: auto;
      padding-bottom: 4px;
      scrollbar-width: none;
    }
    .fav-strip::-webkit-scrollbar { display: none; }
    .fav-chip-card {
      min-width: 176px;
      background: var(--kb-surface);
      border: 1px solid var(--kb-border);
      border-radius: 14px;
      padding: 11px 12px;
      text-align: left;
      cursor: pointer;
      box-shadow: var(--kb-shadow-sm);
      flex-shrink: 0;
    }

    .alert-inline {
      width: 100%;
      background: #fffbeb;
      border: 1px solid #fde68a;
      border-radius: 12px;
      padding: 9px 12px;
      font-size: 12px;
      color: #92400e;
      margin-bottom: 10px;
      display: flex;
      align-items: flex-start;
      gap: 8px;
      text-align: left;
      cursor: pointer;
    }
    .area-item {
      width: 100%;
      min-height: 48px;
      background: transparent;
      border: none;
      border-bottom: 1px solid #edf3f0;
      padding: 12px 10px;
      display: flex;
      align-items: center;
      gap: 10px;
      font-weight: 700;
      font-size: 15px;
      color: var(--kb-ink);
      text-align: left;
      cursor: pointer;
    }
  `],
  template: `
    <ion-content [fullscreen]="true">
      <ion-refresher slot="fixed" (ionRefresh)="refresh($event)">
        <ion-refresher-content></ion-refresher-content>
      </ion-refresher>

      <app-kota-brand-header></app-kota-brand-header>

      <main class="page-body">
        <!-- No Internet Full State -->
        @if (!appState.isOnline()) {
          <app-state-feedback
            type="no-internet"
            [primaryLabel]="lang.t('Retry Connection', 'पुनः प्रयास करें')"
            [secondaryLabel]="lang.t('View Saved', 'सेव्ड देखें')"
            (primaryAction)="retryOnline()"
            (secondaryAction)="openSaved()">
          </app-state-feedback>
        }

        <!-- Location Row -->
        <div class="loc-row">
          <button type="button" class="loc-btn pressable" (click)="areaPickerOpen.set(true)">
            <ion-icon name="location" style="font-size:24px; color:var(--kb-brand);" aria-hidden="true"></ion-icon>
            <div>
              <div class="loc-lbl">{{ lang.t('Your Location', 'आपकी लोकेशन') }}</div>
              <div class="loc-val">
                <span>{{ appState.currentArea() }}</span>
                <ion-icon name="chevron-down-outline" style="font-size:16px; color:var(--kb-muted);" aria-hidden="true"></ion-icon>
              </div>
            </div>
          </button>

          <button type="button" class="gps-circle-btn pressable" (click)="locateMe()" aria-label="Detect live GPS location">
            <ion-icon name="locate-outline" aria-hidden="true"></ion-icon>
          </button>
        </div>

        <!-- GPS Denied / Unavailable Compact Banner -->
        @if (appState.gpsStatus() === 'DENIED') {
          <app-state-feedback
            type="permission-denied"
            [compact]="true"
            [primaryLabel]="lang.t('Choose Area', 'क्षेत्र चुनें')"
            [secondaryLabel]="lang.t('Permissions', 'अनुमतियाँ')"
            (primaryAction)="areaPickerOpen.set(true)"
            (secondaryAction)="openPermissions()">
          </app-state-feedback>
        } @else if (appState.gpsStatus() === 'UNAVAILABLE') {
          <app-state-feedback
            type="gps-unavailable"
            [compact]="true"
            [primaryLabel]="lang.t('Retry GPS', 'GPS पुनः जांचें')"
            [secondaryLabel]="lang.t('Pick Area', 'क्षेत्र चुनें')"
            (primaryAction)="locateMe()"
            (secondaryAction)="areaPickerOpen.set(true)">
          </app-state-feedback>
        }

        <!-- Active Journey Quick Banner -->
        @if (journeySvc.activeJourney(); as aj) {
          <button type="button" class="active-journey-bar pressable" (click)="openActiveJourney()">
            <div style="display:flex; align-items:center; gap:10px; min-width:0;">
              <ion-icon name="navigate-circle-outline" style="font-size:26px; flex-shrink:0;" aria-hidden="true"></ion-icon>
              <div style="min-width:0;">
                <div style="font-size:11px; font-weight:700; opacity:0.86; text-transform:uppercase;">
                  {{ lang.t('Active Journey • Bus', 'सक्रिय यात्रा • बस') }} {{ aj.busNumber }}
                </div>
                <div style="font-size:14px; font-weight:800; white-space:nowrap; overflow:hidden; text-overflow:ellipsis;">
                  {{ aj.boardingStopName }} → {{ aj.destinationStopName }}
                </div>
              </div>
            </div>
            <ion-icon name="chevron-forward-outline" style="font-size:18px; flex-shrink:0;" aria-hidden="true"></ion-icon>
          </button>
        }

        <!-- Destination Search + Direct Bus Number Search -->
        <div class="search-row">
          <button type="button" class="search-pill pressable" (click)="openSearch()">
            <ion-icon name="search-outline" style="font-size:20px; color:var(--kb-brand);" aria-hidden="true"></ion-icon>
            <span>{{ lang.t('Where do you want to go?', 'आपको कहाँ जाना है?') }}</span>
          </button>
          <button type="button" class="bus-no-btn pressable" (click)="openAllRoutes()" aria-label="Search by Bus Number or All Routes">
            <ion-icon name="bus-outline" style="font-size:17px;" aria-hidden="true"></ion-icon>
            <span>{{ lang.t('Bus No.', 'बस नं.') }}</span>
          </button>
        </div>

        <!-- Active Service Alert (opens Notifications screen) -->
        @for (a of (homeData()?.alerts || []).slice(0, 1); track a.id) {
          <button type="button" class="alert-inline pressable" (click)="openNotifications()" role="status">
            <ion-icon name="flash-outline" style="font-size:17px; color:#b45309; flex-shrink:0; margin-top:1px;" aria-hidden="true"></ion-icon>
            <div>
              <strong>{{ lang.t(a.title_en, a.title_hi) }}:</strong> {{ lang.t(a.message_en, a.message_hi) }}
            </div>
          </button>
        }

        <!-- Live Fleet Status Filter Bar (Moving / Idle / Charging / Offline) -->
        <div class="fleet-head">
          <h2 class="sec-title" style="font-size:14px;">
            <ion-icon name="map-outline" style="color:var(--kb-brand);" aria-hidden="true"></ion-icon>
            <span>{{ lang.t('Live Kota City Buses', 'कोटा लाइव सिटी बसें') }}</span>
          </h2>
          <button type="button" class="view-all-btn" (click)="openFleetMap()">
            {{ lang.t('Full Fleet Map', 'पूरा मैप') }}
          </button>
        </div>

        <div class="fleet-chips tabular" role="tablist" aria-label="Filter buses by live status">
          <button type="button" class="f-chip" [class.active-ALL]="fleetFilter() === 'ALL'" (click)="fleetFilter.set('ALL')">
            <span>{{ lang.t('All', 'सभी') }} ({{ fleetCounts().total }})</span>
          </button>
          <button type="button" class="f-chip" [class.active-MOVING]="fleetFilter() === 'MOVING'" (click)="fleetFilter.set('MOVING')">
            <span class="f-dot" style="background:#10b981;"></span>
            <span>{{ lang.t('Moving', 'चलती') }} ({{ fleetCounts().moving }})</span>
          </button>
          <button type="button" class="f-chip" [class.active-IDLE]="fleetFilter() === 'IDLE'" (click)="fleetFilter.set('IDLE')">
            <span class="f-dot" style="background:#f59e0b;"></span>
            <span>{{ lang.t('Idle', 'रुकी') }} ({{ fleetCounts().idle }})</span>
          </button>
          <button type="button" class="f-chip" [class.active-CHARGING]="fleetFilter() === 'CHARGING'" (click)="fleetFilter.set('CHARGING')">
            <span class="f-dot" style="background:#0284c7;"></span>
            <span>{{ lang.t('Charging', 'चार्जिंग') }} ({{ fleetCounts().charging }})</span>
          </button>
          <button type="button" class="f-chip" [class.active-OFFLINE]="fleetFilter() === 'OFFLINE'" (click)="fleetFilter.set('OFFLINE')">
            <span class="f-dot" style="background:#64748b;"></span>
            <span>{{ lang.t('Offline', 'ऑफलाइन') }} ({{ fleetCounts().offline }})</span>
          </button>
        </div>

        <!-- Live Map with Expand Button -->
        <div class="map-frame">
          <button type="button" class="expand-map-btn pressable" (click)="openFleetMap()" aria-label="Open full-screen live bus fleet map">
            <ion-icon name="expand-outline" aria-hidden="true"></ion-icon>
            <span>{{ lang.t('Expand', 'बड़ा मैप') }}</span>
          </button>

          <app-kota-map
            [height]="222"
            [centerLat]="25.174"
            [centerLng]="75.854"
            [zoom]="12"
            [userLocation]="{ lat: appState.userLat(), lng: appState.userLng() }"
            [polylines]="mapPolylines()"
            [stops]="mapStops()"
            [buses]="mapBuses()"
            (busClick)="onMapBusClick($event)"
            (stopClick)="openStopBoard($event)">
          </app-kota-map>
        </div>

        <!-- 4-Column Quick Action Grid -->
        <div class="action-grid" role="navigation" aria-label="Quick transit actions">
          <button type="button" class="action-tile featured pressable" (click)="openSearch()">
            <ion-icon name="git-branch-outline" aria-hidden="true"></ion-icon>
            <span>{{ lang.t('Plan Journey', 'यात्रा प्लान') }}</span>
          </button>
          <button type="button" class="action-tile pressable" (click)="openAllRoutes()">
            <ion-icon name="list-outline" aria-hidden="true"></ion-icon>
            <span>{{ lang.t('All Routes', 'सभी रूट') }}</span>
          </button>
          <button type="button" class="action-tile pressable" (click)="openNearbyStops()">
            <ion-icon name="location" aria-hidden="true"></ion-icon>
            <span>{{ lang.t('Nearby Stops', 'पास के स्टॉप') }}</span>
          </button>
          <button type="button" class="action-tile pressable" (click)="openFleetMap()">
            <ion-icon name="map-outline" aria-hidden="true"></ion-icon>
            <span>{{ lang.t('Fleet Radar', 'सभी बसें') }}</span>
          </button>
        </div>

        <!-- Nearby Bus Stops -->
        <div class="sec-head">
          <h2 class="sec-title">
            <ion-icon name="location" style="color:var(--kb-brand);" aria-hidden="true"></ion-icon>
            <span>{{ lang.t('Nearby Bus Stops', 'नज़दीकी बस स्टॉप') }}</span>
          </h2>
          <button type="button" class="view-all-btn" (click)="openNearbyStops()">
            {{ lang.t('Map & All', 'मैप व सभी') }}
          </button>
        </div>

        <div class="list-card">
          @if (loading() && !homeData()) {
            <div style="padding:12px; display:flex; flex-direction:column; gap:10px;">
              <div class="kb-skeleton" style="height:38px;"></div>
              <div class="kb-skeleton" style="height:38px;"></div>
              <div class="kb-skeleton" style="height:38px;"></div>
            </div>
          } @else {
            @for (stop of visibleStops(); track stop.id) {
              <button type="button" class="list-row pressable" (click)="openStopBoard(stop.id)">
                <div class="row-left">
                  <div class="stop-ico" aria-hidden="true"><ion-icon name="bus-outline"></ion-icon></div>
                  <div style="min-width:0;">
                    <div class="row-name">{{ lang.t(stop.name_en, stop.name_hi) }}</div>
                    <div class="row-sub">
                      @if (stop.incomingBuses?.length) {
                        Bus {{ stop.incomingBuses![0].busNumber }} in {{ stop.incomingBuses![0].etaMinutes === 0 ? 'Now' : stop.incomingBuses![0].etaMinutes + ' min' }}
                      } @else {
                        {{ stop.area }}
                      }
                    </div>
                  </div>
                </div>
                <div class="dist-right tabular">
                  <span>~{{ formatKm(stop.distanceM || 300) }}</span>
                  <ion-icon name="chevron-forward-outline" style="color:#94a3b8;" aria-hidden="true"></ion-icon>
                </div>
              </button>
            }
          }
        </div>

        <!-- Live & Fleet Buses -->
        <div class="sec-head" id="available-buses-sec">
          <h2 class="sec-title">
            <ion-icon name="bus-outline" style="color:var(--kb-brand);" aria-hidden="true"></ion-icon>
            <span>{{ lang.t('Live Buses', 'लाइव बसें') }}</span>
          </h2>
          <button type="button" class="view-all-btn" (click)="openAllRoutes()">
            {{ lang.t('Timetables', 'टाइमटेबल') }}
          </button>
        </div>

        @if (!loading() && filteredFleetBuses().length === 0) {
          <app-state-feedback
            type="no-bus"
            [primaryLabel]="lang.t('Show All Buses', 'सभी बसें देखें')"
            [secondaryLabel]="lang.t('Bus Timetable', 'समय-सारणी')"
            (primaryAction)="fleetFilter.set('ALL')"
            (secondaryAction)="openAllRoutes()">
          </app-state-feedback>
        } @else {
          <div class="list-card" aria-live="polite">
            @if (loading() && !filteredFleetBuses().length) {
              <div style="padding:12px; display:flex; flex-direction:column; gap:10px;">
                <div class="kb-skeleton" style="height:40px;"></div>
                <div class="kb-skeleton" style="height:40px;"></div>
              </div>
            } @else {
              @for (b of filteredFleetBuses().slice(0, 6); track b.busId) {
                <button type="button" class="list-row pressable" (click)="openFleetBus(b)">
                  <div class="row-left">
                    <div class="bus-ico" [ngStyle]="busIconStyle(b.vehicleState)" aria-hidden="true">
                      <ion-icon [name]="stateIcon(b.vehicleState)"></ion-icon>
                    </div>
                    <div style="min-width:0;">
                      <div style="display:flex; align-items:center; gap:6px;">
                        <span class="row-name">Bus {{ b.busNumber }}</span>
                        <span class="kb-pill" [ngClass]="'kb-pill-state-' + b.vehicleState" style="padding:2px 7px; font-size:10px;">
                          {{ b.vehicleState }}
                        </span>
                      </div>
                      <div class="row-sub">
                        {{ b.vehicleState === 'MOVING' ? b.routeNameEn.replace('→', '–') : b.currentLocationLabel }}
                      </div>
                    </div>
                  </div>
                  <span class="eta-pill tabular" [ngStyle]="pillStyle(b.vehicleState)">
                    @if (b.vehicleState === 'CHARGING') {
                      {{ b.batteryPct }}%
                    } @else if (b.vehicleState === 'OFFLINE') {
                      Offline
                    } @else if (b.vehicleState === 'IDLE') {
                      Idle
                    } @else {
                      {{ (b.nextStop?.etaMinutes ?? 4) === 0 ? 'Now' : (b.nextStop?.etaMinutes ?? 4) + ' min' }}
                    }
                  </span>
                </button>
              }
            }
          </div>
        }

        <!-- Favourite Routes & Frequent Journeys on Home -->
        <div class="sec-head">
          <h2 class="sec-title">
            <ion-icon name="star-outline" style="color:var(--kb-brand);" aria-hidden="true"></ion-icon>
            <span>{{ lang.t('Favourite Routes', 'पसंदीदा रूट') }}</span>
          </h2>
          <button type="button" class="view-all-btn" (click)="openSaved()">
            {{ lang.t('Manage', 'प्रबंधन') }}
          </button>
        </div>

        <div class="fav-strip">
          @for (j of appState.frequentJourneys().slice(0, 3); track j.fromStopId + j.toStopId) {
            <button type="button" class="fav-chip-card pressable" (click)="openFrequentJourney(j.fromStopId, j.toStopId)">
              <div style="font-size:11px; font-weight:800; color:var(--kb-brand); text-transform:uppercase;">
                {{ lang.t('Frequent Route', 'नियमित रूट') }}
              </div>
              <div style="font-size:13px; font-weight:800; color:var(--kb-ink); margin-top:4px;">
                {{ j.fromName.split(' ')[0] }} → {{ j.toName.split(' ')[0] }}
              </div>
              <div style="font-size:11px; color:var(--kb-muted); margin-top:3px;">
                {{ lang.t('Tap for live buses', 'लाइव बसें देखें') }}
              </div>
            </button>
          }
          @for (f of favorites().slice(0, 3); track f.id) {
            <button type="button" class="fav-chip-card pressable" (click)="openFav(f)">
              <div style="font-size:11px; font-weight:800; color:var(--kb-amber-text); text-transform:uppercase;">
                {{ f.fav_type }}
              </div>
              <div style="font-size:13px; font-weight:800; color:var(--kb-ink); margin-top:4px; white-space:nowrap; overflow:hidden; text-overflow:ellipsis;">
                {{ f.label }}
              </div>
              <div style="font-size:11px; color:var(--kb-muted); margin-top:3px;">
                {{ lang.t('Saved favourite', 'पसंदीदा सेव्ड') }}
              </div>
            </button>
          }
        </div>

        <div class="disclaimer-box">
          <ion-icon name="information-circle-outline" style="font-size:18px; color:var(--kb-muted); flex-shrink:0;" aria-hidden="true"></ion-icon>
          <span>
            <strong>Note:</strong> Route names, fleet telemetry (Moving/Idle/Charging/Offline), and timings are sample Kota Live Bus Tracker POC data.
          </span>
        </div>
      </main>

      <!-- Kota Area Switcher Modal -->
      <ion-modal [isOpen]="areaPickerOpen()" (didDismiss)="areaPickerOpen.set(false)">
        <ng-template>
          <ion-header>
            <ion-toolbar>
              <ion-title style="font-weight:800;">{{ lang.t('Select Your Kota Area', 'अपना कोटा क्षेत्र चुनें') }}</ion-title>
              <ion-buttons slot="end">
                <ion-button (click)="areaPickerOpen.set(false)" aria-label="Close area picker">
                  <ion-icon name="close-outline" aria-hidden="true"></ion-icon>
                </ion-button>
              </ion-buttons>
            </ion-toolbar>
          </ion-header>
          <ion-content class="ion-padding">
            @for (a of appState.kotaAreas; track a.name) {
              <button type="button" class="area-item pressable" (click)="selectArea(a)">
                <ion-icon name="location" style="color:var(--kb-brand);" aria-hidden="true"></ion-icon>
                <span>{{ lang.t(a.name, a.nameHi) }}, Kota</span>
              </button>
            }
          </ion-content>
        </ng-template>
      </ion-modal>
    </ion-content>
  `,
})
export class HomePage implements OnInit, OnDestroy {
  private api = inject(ApiService);
  socket = inject(SocketService);
  lang = inject(LangService);
  appState = inject(AppStateService);
  journeySvc = inject(ActiveJourneyService);
  private router = inject(Router);

  areaPickerOpen = signal(false);
  loading = signal(true);
  homeData = signal<HomePayload | null>(null);
  favorites = signal<any[]>([]);
  fleetBuses = signal<FleetBus[]>([]);
  fleetFilter = signal<FleetFilter>('ALL');
  routePolylines = signal<Array<{ coords: [number, number][]; color?: string }>>([]);

  fleetCounts = computed(() => {
    const list = this.fleetBuses();
    return {
      total: list.length,
      moving: list.filter((b) => b.vehicleState === 'MOVING').length,
      idle: list.filter((b) => b.vehicleState === 'IDLE').length,
      charging: list.filter((b) => b.vehicleState === 'CHARGING').length,
      offline: list.filter((b) => b.vehicleState === 'OFFLINE').length,
    };
  });

  filteredFleetBuses = computed(() => {
    const f = this.fleetFilter();
    const list = this.fleetBuses();
    if (f === 'ALL') return list;
    return list.filter((b) => b.vehicleState === f);
  });

  visibleStops = computed(() => (this.homeData()?.nearbyStops || []).slice(0, 3));

  mapPolylines = computed(() => this.routePolylines());

  mapStops = computed<MapStopPin[]>(() =>
    (this.homeData()?.nearbyStops || []).slice(0, 6).map((s) => ({
      stopId: s.id,
      name: s.name_en,
      lat: s.lat,
      lng: s.lng,
      isMajor: Boolean(s.is_major_hub),
      isDestination: s.id === 'stp_railway_stn',
    }))
  );

  mapBuses = computed<MapBusPin[]>(() =>
    this.filteredFleetBuses().map((b, idx) => {
      let subtitle = `${Math.max(1, b.nextStop?.etaMinutes ?? 4)} min`;
      if (b.vehicleState === 'IDLE') subtitle = 'Idle';
      else if (b.vehicleState === 'CHARGING') subtitle = `Chg ${b.batteryPct}%`;
      else if (b.vehicleState === 'OFFLINE') subtitle = 'Offline';
      return {
        tripId: b.tripId || b.busId,
        busId: b.busId,
        busNumber: b.busNumber,
        lat: b.lat,
        lng: b.lng,
        subtitle,
        highlight: b.vehicleState === 'MOVING' && (idx === 0 || b.busNumber === '101'),
        color: b.routeColor,
        vehicleState: b.vehicleState,
      };
    })
  );

  constructor() {
    addIcons({
      location,
      chevronDownOutline,
      locateOutline,
      searchOutline,
      gitBranchOutline,
      busOutline,
      notificationsOutline,
      starOutline,
      chevronForwardOutline,
      informationCircleOutline,
      closeOutline,
      flashOutline,
      mapOutline,
      expandOutline,
      listOutline,
      navigateCircleOutline,
      batteryChargingOutline,
      pauseCircleOutline,
      cloudOfflineOutline,
      playCircleOutline,
    });

    effect(() => {
      const liveFleet = this.socket.fleetBuses();
      if (liveFleet.length > 0) {
        this.fleetBuses.set(liveFleet);
      }
    });
  }

  ngOnInit(): void {
    this.loadHome();
    this.loadRoutesPreview();
    this.socket.subscribeRadar();
  }

  ngOnDestroy(): void {
    this.socket.unsubscribeRadar();
  }

  formatKm(meters: number): string {
    return `${Math.max(0.1, meters / 1000).toFixed(1)} km`;
  }

  stateIcon(state: VehicleState): string {
    if (state === 'CHARGING') return 'battery-charging-outline';
    if (state === 'IDLE') return 'pause-circle-outline';
    if (state === 'OFFLINE') return 'cloud-offline-outline';
    return 'bus-outline';
  }

  busIconStyle(state: VehicleState): Record<string, string> {
    if (state === 'CHARGING') return { background: '#e0f2fe', color: '#0284c7' };
    if (state === 'IDLE') return { background: '#fef3c7', color: '#b45309' };
    if (state === 'OFFLINE') return { background: '#f1f5f9', color: '#475569' };
    return { background: '#e6f7f1', color: '#007554' };
  }

  pillStyle(state: VehicleState): Record<string, string> {
    if (state === 'CHARGING') return { background: '#e0f2fe', color: '#0369a1' };
    if (state === 'IDLE') return { background: '#fef3c7', color: '#92400e' };
    if (state === 'OFFLINE') return { background: '#f1f5f9', color: '#475569' };
    return { background: '#e6f7f1', color: '#055c42' };
  }

  loadHome(done?: () => void): void {
    this.api.getHome(this.appState.userLat(), this.appState.userLng()).subscribe({
      next: (data) => {
        this.homeData.set(data);
        if (data.fleetBuses?.length) {
          this.fleetBuses.set(data.fleetBuses);
        }
        this.loading.set(false);
        done?.();
      },
      error: () => {
        this.loading.set(false);
        done?.();
      },
    });
    this.api.getFavorites().subscribe({ next: (f) => this.favorites.set(f), error: () => {} });
  }

  private loadRoutesPreview(): void {
    fetch(`${getApiBaseUrl()}/api/passenger/routes`)
      .then((r) => r.json())
      .then((res) => {
        const upRoutes = (res.data || []).filter((r: any) => r.direction === 'UP');
        this.routePolylines.set(upRoutes.map((r: any) => ({ coords: r.polyline, color: '#34d399' })));
      })
      .catch(() => {});
  }

  refresh(ev: any): void {
    this.loadHome(() => ev.target.complete());
  }

  retryOnline(): void {
    this.appState.setSimulatedOffline(false);
    this.loadHome();
  }

  selectArea(area: { name: string; lat: number; lng: number }): void {
    this.appState.setArea(area);
    this.areaPickerOpen.set(false);
    this.loadHome();
  }

  async locateMe(): Promise<void> {
    const res = await this.appState.detectLiveGps();
    if (res.status === 'READY') this.loadHome();
  }

  onMapBusClick(idOrTrip: string): void {
    const found = this.fleetBuses().find((b) => b.tripId === idOrTrip || b.busId === idOrTrip);
    if (found) this.openFleetBus(found);
  }

  openFleetBus(b: FleetBus): void {
    if (b.tripId) {
      this.router.navigate(['/bus', b.tripId]);
    } else {
      this.router.navigate(['/live-map'], { queryParams: { busId: b.busId } });
    }
  }

  openSearch(): void {
    this.router.navigate(['/tabs/search']);
  }

  openAllRoutes(): void {
    this.router.navigate(['/routes']);
  }

  openNearbyStops(): void {
    this.router.navigate(['/nearby-stops']);
  }

  openFleetMap(): void {
    this.router.navigate(['/live-map']);
  }

  openActiveJourney(): void {
    this.router.navigate(['/active-journey']);
  }

  openNotifications(): void {
    this.router.navigate(['/tabs/notifications']);
  }

  openPermissions(): void {
    this.router.navigate(['/permissions']);
  }

  openSaved(): void {
    this.router.navigate(['/tabs/favorites']);
  }

  openFrequentJourney(fromId: string, toId: string): void {
    this.router.navigate(['/available-buses'], { queryParams: { from: fromId, to: toId } });
  }

  openFav(f: any): void {
    if (f.fav_type === 'STOP') this.router.navigate(['/stop', f.ref_id]);
    else this.router.navigate(['/timetable', f.ref_id]);
  }

  openStopBoard(stopId: string): void {
    this.router.navigate(['/stop', stopId]);
  }
}
