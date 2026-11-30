import {
  Component,
  OnInit,
  AfterViewInit,
  OnDestroy,
  ElementRef,
  ViewChild,
  inject,
  signal,
  computed,
} from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import * as L from 'leaflet';
import { io, Socket } from 'socket.io-client';
import { AdminApiService } from './admin-api.service';

type TabName = 'radar' | 'fleet' | 'network' | 'alerts' | 'complaints' | 'users' | 'ota';

@Component({
  selector: 'app-root',
  standalone: true,
  imports: [CommonModule, FormsModule],
  styles: [`
    .layout { display: grid; grid-template-columns: 235px 1fr; min-height: 100vh; }
    .sidebar { background: #0f172a; color: #e2e8f0; padding: 20px 14px; display: flex; flex-direction: column; gap: 6px; }
    .brand { padding: 4px 10px 16px; border-bottom: 1px solid #1e293b; margin-bottom: 10px; }
    .brand h2 { margin: 0; font-size: 18px; color: #34d399; }
    .brand small { color: #94a3b8; font-size: 11px; }
    .nav-btn {
      text-align: left; background: transparent; color: #cbd5e1; border: none; border-radius: 10px;
      padding: 11px 12px; font-size: 14px; font-weight: 600; cursor: pointer;
    }
    .nav-btn:hover { background: #1e293b; }
    .nav-btn.active { background: #007554; color: #fff; }
    .main { display: flex; flex-direction: column; }
    .topbar {
      background: #fff; border-bottom: 1px solid #e2e8f0; padding: 12px 22px;
      display: flex; justify-content: space-between; align-items: center; flex-wrap: wrap; gap: 10px;
    }
    .sim-bar { display: flex; align-items: center; gap: 6px; background: #f8fafc; padding: 6px 10px; border-radius: 10px; border: 1px solid #e2e8f0; }
    .content { padding: 20px 22px; flex: 1; }
    .kpi-grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(150px, 1fr)); gap: 12px; margin-bottom: 18px; }
    .kpi { background: #fff; border-radius: 12px; padding: 14px 16px; border: 1px solid #e2e8f0; }
    .kpi .lbl { font-size: 11px; color: #64748b; text-transform: uppercase; font-weight: 700; }
    .kpi .val { font-size: 26px; font-weight: 800; color: #0f172a; margin-top: 4px; }
    .radar-grid { display: grid; grid-template-columns: 1.55fr 1fr; gap: 16px; }
    @media (max-width: 1000px) { .layout { grid-template-columns: 1fr; } .radar-grid { grid-template-columns: 1fr; } }
    .card { background: #fff; border-radius: 12px; border: 1px solid #e2e8f0; padding: 16px; margin-bottom: 16px; }
    #admin-kota-map { height: 420px; width: 100%; border-radius: 10px; }
    .trip-item { border: 1px solid #e2e8f0; border-radius: 10px; padding: 10px 12px; margin-bottom: 8px; }
    .fleet-filter-bar { display: flex; flex-wrap: wrap; gap: 6px; margin-bottom: 12px; }
    .ff-chip {
      border: 1px solid #cbd5e1; background: #fff; color: #334155; border-radius: 999px;
      padding: 6px 12px; font-size: 12px; font-weight: 700; cursor: pointer;
      display: inline-flex; align-items: center; gap: 6px;
    }
    .ff-chip.active-ALL { background: #0f172a; color: #fff; border-color: #0f172a; }
    .ff-chip.active-MOVING { background: #059669; color: #fff; border-color: #059669; }
    .ff-chip.active-IDLE { background: #d97706; color: #fff; border-color: #d97706; }
    .ff-chip.active-CHARGING { background: #0284c7; color: #fff; border-color: #0284c7; }
    .ff-chip.active-OFFLINE { background: #475569; color: #fff; border-color: #475569; }
    .ff-dot { width: 8px; height: 8px; border-radius: 50%; display: inline-block; }
    .form-grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(180px, 1fr)); gap: 10px; align-items: end; }
    .banner-toast { position: fixed; bottom: 20px; right: 20px; background: #0f172a; color: #fff; padding: 11px 16px; border-radius: 10px; font-size: 13px; box-shadow: 0 8px 24px rgba(0,0,0,0.25); z-index: 9999; }
    .modal-backdrop { position: fixed; inset: 0; background: rgba(15,23,42,0.55); display: flex; align-items: center; justify-content: center; z-index: 9000; }
    .modal-box { background: #fff; border-radius: 14px; padding: 20px; width: 440px; max-width: 92vw; }
    .login-shell {
      min-height: 100vh; display: flex; align-items: center; justify-content: center;
      background: linear-gradient(145deg, #0b1120 0%, #055c42 100%); padding: 20px;
    }
    .login-card {
      background: #ffffff; border-radius: 18px; padding: 28px; width: 410px; max-width: 100%;
      box-shadow: 0 24px 60px rgba(0, 0, 0, 0.35);
    }
  `],
  template: `
    <!-- Admin Portal Sign-In Gate -->
    <div class="login-shell" *ngIf="!api.admin()">
      <div class="login-card">
        <span class="badge b-green">KOTA CONTROL ROOM • ADMIN AUTH</span>
        <h2 style="margin:10px 0 4px; color:#0f172a;">KotaBus Admin Sign In</h2>
        <p style="font-size:12px; color:#64748b; margin:0 0 18px;">
          Demo Super Admin: <strong>admin&#64;kotabus.in</strong> / <strong>kota&#64;2026</strong><br/>
          Demo Dispatcher: <strong>ops&#64;kotabus.in</strong> / <strong>kota&#64;2026</strong>
        </p>
        <div *ngIf="loginError()" style="background:#fee2e2; color:#991b1b; padding:9px 12px; border-radius:8px; font-size:12px; font-weight:700; margin-bottom:12px;">
          {{ loginError() }}
        </div>
        <div style="margin-bottom:12px;">
          <label style="font-size:11px; font-weight:700; color:#475569; text-transform:uppercase;">Admin Email</label>
          <input [(ngModel)]="adminLoginForm.email" type="email" />
        </div>
        <div style="margin-bottom:18px;">
          <label style="font-size:11px; font-weight:700; color:#475569; text-transform:uppercase;">Password</label>
          <input [(ngModel)]="adminLoginForm.password" type="password" (keyup.enter)="adminLogin()" />
        </div>
        <button class="btn" style="width:100%; padding:12px; font-size:14px;" (click)="adminLogin()">Sign In to Control Room</button>
      </div>
    </div>

    <div class="layout" *ngIf="api.admin() as adm">
      <!-- Sidebar -->
      <aside class="sidebar">
        <div class="brand">
          <h2>KotaBus Ops</h2>
          <small>Kota, Rajasthan • Monolithic POC</small>
        </div>
        <button class="nav-btn" [class.active]="activeTab() === 'radar'" (click)="switchTab('radar')">Live Fleet Radar</button>
        <button class="nav-btn" [class.active]="activeTab() === 'fleet'" (click)="switchTab('fleet')">Buses & Drivers</button>
        <button class="nav-btn" [class.active]="activeTab() === 'network'" (click)="switchTab('network')">Routes & Stops</button>
        <button class="nav-btn" [class.active]="activeTab() === 'alerts'" (click)="switchTab('alerts')">Service Alerts</button>
        <button class="nav-btn" [class.active]="activeTab() === 'complaints'" (click)="switchTab('complaints')">Complaints ({{ kpis().openComplaints }})</button>
        <button class="nav-btn" [class.active]="activeTab() === 'users'" (click)="switchTab('users')">Registered Users</button>
        <button class="nav-btn" [class.active]="activeTab() === 'ota'" (click)="switchTab('ota')">Live Updates (OTA)</button>
        <div style="margin-top:auto; padding:12px 10px; font-size:11px; color:#cbd5e1; border-top:1px solid #1e293b;">
          <div>Signed in: <strong>{{ adm.name }}</strong> ({{ adm.role }})</div>
          <div style="margin-top:4px;">WS Status: <strong [style.color]="wsConnected() ? '#34d399' : '#f87171'">{{ wsConnected() ? 'Connected' : 'Offline' }}</strong></div>
          <div style="margin-top:4px;">Map: <strong>{{ mapProvider() === 'google' ? 'Google Maps' : 'Fallback Map' }}</strong></div>
          <button class="btn btn-sm btn-outline" style="margin-top:10px; width:100%;" (click)="adminLogout()">Sign Out</button>
        </div>
      </aside>

      <!-- Main Area -->
      <div class="main">
        <header class="topbar">
          <div>
            <strong style="font-size:16px;">Kota Electric Bus Control Room</strong>
            <span class="badge b-blue" style="margin-left:8px;">Kota Pilot POC</span>
          </div>

          <!-- Built-In Simulator Controls -->
          <div class="sim-bar">
            <span style="font-size:12px; font-weight:700; color:#475569;">GPS Simulator:</span>
            <button class="btn btn-sm" [ngClass]="sim().running ? 'btn-amber' : 'btn-green'" (click)="toggleSimulator()">
              {{ sim().running ? '⏸ Pause' : '▶ Resume' }}
            </button>
            <button class="btn btn-sm" [ngClass]="sim().speedMultiplier === 1 ? 'btn-dark' : 'btn-outline'" (click)="setSimSpeed(1)">1x</button>
            <button class="btn btn-sm" [ngClass]="sim().speedMultiplier === 2 ? 'btn-dark' : 'btn-outline'" (click)="setSimSpeed(2)">2x</button>
            <button class="btn btn-sm" [ngClass]="sim().speedMultiplier === 5 ? 'btn-dark' : 'btn-outline'" (click)="setSimSpeed(5)">5x</button>
            <button class="btn btn-sm btn-outline" (click)="resetSimulator()">↺ Reset</button>
          </div>
        </header>

        <main class="content">
          <!-- TAB 1: LIVE FLEET RADAR -->
          <ng-container *ngIf="activeTab() === 'radar'">
            <div class="kpi-grid">
              <div class="kpi"><div class="lbl">Moving Buses</div><div class="val" style="color:#059669;">{{ fleetCounts().moving }}</div></div>
              <div class="kpi"><div class="lbl">Idle / Halted</div><div class="val" style="color:#d97706;">{{ fleetCounts().idle }}</div></div>
              <div class="kpi"><div class="lbl">Charging (Depot)</div><div class="val" style="color:#0284c7;">{{ fleetCounts().charging }}</div></div>
              <div class="kpi"><div class="lbl">GPS Offline</div><div class="val" style="color:#475569;">{{ fleetCounts().offline }}</div></div>
              <div class="kpi"><div class="lbl">Total Kota Fleet</div><div class="val">{{ fleetCounts().total || kpis().totalBuses }}</div></div>
              <div class="kpi"><div class="lbl">Open Complaints</div><div class="val" style="color:#dc2626;">{{ kpis().openComplaints }}</div></div>
            </div>

            <div class="fleet-filter-bar">
              <button class="ff-chip" [class.active-ALL]="fleetFilter() === 'ALL'" (click)="setFleetFilter('ALL')">
                All Fleet ({{ fleetCounts().total }})
              </button>
              <button class="ff-chip" [class.active-MOVING]="fleetFilter() === 'MOVING'" (click)="setFleetFilter('MOVING')">
                <span class="ff-dot" style="background:#10b981;"></span> Moving ({{ fleetCounts().moving }})
              </button>
              <button class="ff-chip" [class.active-IDLE]="fleetFilter() === 'IDLE'" (click)="setFleetFilter('IDLE')">
                <span class="ff-dot" style="background:#f59e0b;"></span> Idle ({{ fleetCounts().idle }})
              </button>
              <button class="ff-chip" [class.active-CHARGING]="fleetFilter() === 'CHARGING'" (click)="setFleetFilter('CHARGING')">
                <span class="ff-dot" style="background:#0284c7;"></span> Charging ({{ fleetCounts().charging }})
              </button>
              <button class="ff-chip" [class.active-OFFLINE]="fleetFilter() === 'OFFLINE'" (click)="setFleetFilter('OFFLINE')">
                <span class="ff-dot" style="background:#64748b;"></span> Offline ({{ fleetCounts().offline }})
              </button>
            </div>

            <div class="radar-grid">
              <div class="card">
                <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:10px;">
                  <strong>Live Kota City Bus Fleet Map (Moving / Idle / Charging / Offline)</strong>
                  <small style="color:#64748b;">Real-time Socket.IO telemetry</small>
                </div>
                <div #adminMap id="admin-kota-map"></div>
              </div>

              <div class="card" style="max-height:495px; overflow-y:auto;">
                <strong style="display:block; margin-bottom:10px;">Kota Fleet Vehicles ({{ filteredFleet().length }})</strong>
                <div class="trip-item" *ngFor="let t of filteredFleet()">
                  <div style="display:flex; justify-content:space-between; align-items:center; gap:6px;">
                    <strong [style.color]="t.routeColor">Bus {{ t.busNumber }} ({{ t.regNo || t.routeCode }})</strong>
                    <span class="badge" [ngClass]="stateBadgeClass(t)">
                      {{ t.status === 'BREAKDOWN' ? 'BREAKDOWN' : (t.vehicleState || 'MOVING') }}
                    </span>
                  </div>
                  <div style="font-size:12px; color:#334155; margin:4px 0;">{{ t.routeNameEn }}</div>
                  <div style="font-size:11px; color:#64748b;">
                    {{ t.currentLocationLabel }} • {{ t.speedKmh }} km/h • EV Battery: <strong>{{ t.batteryPct ?? 82 }}%</strong>
                  </div>
                  <div style="display:flex; gap:6px; margin-top:8px;">
                    <button class="btn btn-sm btn-outline" (click)="focusBus(t)">Locate</button>
                    <button *ngIf="t.tripId" class="btn btn-sm btn-amber" (click)="openOverride(t)">Manual Override</button>
                  </div>
                </div>
              </div>
            </div>
          </ng-container>

          <!-- TAB 2: BUSES & DRIVERS -->
          <ng-container *ngIf="activeTab() === 'fleet'">
            <div class="card">
              <h3 style="margin:0 0 12px;">➕ Register New Kota Electric Bus</h3>
              <div class="form-grid">
                <div><label style="font-size:11px;">Bus Number</label><input [(ngModel)]="newBus.busNumber" placeholder="e.g. 112" /></div>
                <div><label style="font-size:11px;">Reg No</label><input [(ngModel)]="newBus.regNo" placeholder="RJ-20-PA-4199" /></div>
                <div>
                  <label style="font-size:11px;">Bus Type</label>
                  <select [(ngModel)]="newBus.busType">
                    <option value="Electric AC">Electric AC</option>
                    <option value="Electric Non-AC">Electric Non-AC</option>
                    <option value="CNG Mini">CNG Mini</option>
                  </select>
                </div>
                <div><label style="font-size:11px;">Capacity</label><input type="number" [(ngModel)]="newBus.capacity" /></div>
                <button class="btn btn-green" (click)="addBus()">Add Bus</button>
              </div>
            </div>

            <div class="card">
              <h3 style="margin:0 0 10px;">🚍 Registered Kota Fleet ({{ buses().length }})</h3>
              <table>
                <thead><tr><th>Bus #</th><th>Registration</th><th>Type</th><th>Battery</th><th>Telemetry State</th><th>Status</th><th>Action</th></tr></thead>
                <tbody>
                  <tr *ngFor="let b of buses()">
                    <td><strong>Bus {{ b.bus_number }}</strong></td>
                    <td>{{ b.reg_no }}</td>
                    <td>{{ b.bus_type }}</td>
                    <td>{{ b.battery_pct ?? 82 }}%</td>
                    <td>
                      <select [ngModel]="b.fleet_status || 'MOVING'" (ngModelChange)="updateBusTelemetryState(b, $event)" style="padding:4px 8px; font-size:12px; width:auto;">
                        <option value="MOVING">MOVING</option>
                        <option value="IDLE">IDLE</option>
                        <option value="CHARGING">CHARGING</option>
                        <option value="OFFLINE">OFFLINE</option>
                      </select>
                    </td>
                    <td><span class="badge" [ngClass]="b.status === 'ACTIVE' ? 'b-green' : 'b-amber'">{{ b.status }}</span></td>
                    <td>
                      <button class="btn btn-sm btn-outline" (click)="toggleBusStatus(b)">
                        Set {{ b.status === 'ACTIVE' ? 'Maintenance' : 'Active' }}
                      </button>
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>

            <div class="card">
              <h3 style="margin:0 0 10px;">👨‍✈️ Registered Kota Drivers ({{ drivers().length }})</h3>
              <table>
                <thead><tr><th>Name</th><th>Phone</th><th>Demo PIN</th><th>Assigned Bus</th></tr></thead>
                <tbody>
                  <tr *ngFor="let d of drivers()">
                    <td><strong>{{ d.name }}</strong></td>
                    <td>{{ d.phone }}</td>
                    <td><code>{{ d.pin }}</code></td>
                    <td>{{ d.bus_number ? ('Bus ' + d.bus_number + ' (' + d.reg_no + ')') : 'Unassigned' }}</td>
                  </tr>
                </tbody>
              </table>
            </div>
          </ng-container>

          <!-- TAB 3: ROUTES & STOPS -->
          <ng-container *ngIf="activeTab() === 'network'">
            <div class="card">
              <h3 style="margin:0 0 12px;">➕ Add New Kota Bus Stop</h3>
              <div class="form-grid">
                <div><label style="font-size:11px;">Stop Name (EN)</label><input [(ngModel)]="newStop.nameEn" placeholder="e.g. Mahaveer Nagar III" /></div>
                <div><label style="font-size:11px;">Stop Name (HI)</label><input [(ngModel)]="newStop.nameHi" placeholder="महावीर नगर" /></div>
                <div><label style="font-size:11px;">Area</label><input [(ngModel)]="newStop.area" placeholder="Mahaveer Nagar" /></div>
                <div><label style="font-size:11px;">Latitude</label><input type="number" step="0.0001" [(ngModel)]="newStop.lat" /></div>
                <div><label style="font-size:11px;">Longitude</label><input type="number" step="0.0001" [(ngModel)]="newStop.lng" /></div>
                <button class="btn btn-green" (click)="addStop()">Add Stop</button>
              </div>
            </div>

            <div class="card">
              <h3 style="margin:0 0 10px;">🛣️ Kota Directional Routes ({{ routes().length }})</h3>
              <table>
                <thead><tr><th>Code</th><th>Bus</th><th>Route Name</th><th>Stops Sequence</th><th>Duration / Freq</th></tr></thead>
                <tbody>
                  <tr *ngFor="let r of routes()">
                    <td><span class="badge b-blue">{{ r.code }}</span></td>
                    <td><strong [style.color]="r.color">Bus {{ r.bus_number }}</strong></td>
                    <td>{{ r.name_en }}</td>
                    <td style="font-size:12px; color:#475569;">{{ formatStopSeq(r.stops) }}</td>
                    <td>{{ r.avg_duration_min }}m • Every {{ r.frequency_min }}m</td>
                  </tr>
                </tbody>
              </table>
            </div>

            <div class="card">
              <h3 style="margin:0 0 10px;">🚏 Kota Bus Stops ({{ stops().length }})</h3>
              <table>
                <thead><tr><th>Code</th><th>English Name</th><th>Hindi Name</th><th>Area</th><th>Coordinates</th></tr></thead>
                <tbody>
                  <tr *ngFor="let s of stops()">
                    <td><code>{{ s.code }}</code></td>
                    <td><strong>{{ s.name_en }}</strong></td>
                    <td>{{ s.name_hi }}</td>
                    <td>{{ s.area }}</td>
                    <td style="font-size:12px;">{{ s.lat.toFixed(4) }}, {{ s.lng.toFixed(4) }}</td>
                  </tr>
                </tbody>
              </table>
            </div>
          </ng-container>

          <!-- TAB 4: SERVICE ALERTS -->
          <ng-container *ngIf="activeTab() === 'alerts'">
            <div class="card">
              <h3 style="margin:0 0 12px;">📢 Broadcast Live Service Alert to Kota Passengers</h3>
              <div class="form-grid" style="margin-bottom:10px;">
                <div>
                  <label style="font-size:11px;">Severity</label>
                  <select [(ngModel)]="newAlert.severity">
                    <option value="INFO">INFO</option>
                    <option value="WARNING">WARNING (Delay / Diversion)</option>
                    <option value="CRITICAL">CRITICAL (Route Suspended)</option>
                  </select>
                </div>
                <div><label style="font-size:11px;">Title (EN)</label><input [(ngModel)]="newAlert.titleEn" placeholder="e.g. Gumanpura Diversion" /></div>
                <div><label style="font-size:11px;">Title (HI)</label><input [(ngModel)]="newAlert.titleHi" placeholder="गुमानपुरा मार्ग परिवर्तन" /></div>
              </div>
              <div style="margin-bottom:10px;">
                <label style="font-size:11px;">Message</label>
                <textarea rows="2" [(ngModel)]="newAlert.messageEn" placeholder="Enter details shown immediately in Passenger App..."></textarea>
              </div>
              <button class="btn btn-amber" (click)="publishAlert()">Publish Alert Live</button>
            </div>

            <div class="card">
              <h3 style="margin:0 0 10px;">Active & Past Alerts</h3>
              <table>
                <thead><tr><th>Severity</th><th>Title</th><th>Message</th><th>Status</th><th>Action</th></tr></thead>
                <tbody>
                  <tr *ngFor="let a of alerts()">
                    <td><span class="badge" [ngClass]="a.severity === 'CRITICAL' ? 'b-red' : 'b-amber'">{{ a.severity }}</span></td>
                    <td><strong>{{ a.title_en }}</strong></td>
                    <td>{{ a.message_en }}</td>
                    <td><span class="badge" [ngClass]="a.is_active ? 'b-green' : 'b-slate'">{{ a.is_active ? 'ACTIVE' : 'INACTIVE' }}</span></td>
                    <td><button class="btn btn-sm btn-outline" (click)="toggleAlert(a.id)">{{ a.is_active ? 'Deactivate' : 'Activate' }}</button></td>
                  </tr>
                </tbody>
              </table>
            </div>
          </ng-container>

          <!-- TAB 5: COMPLAINTS -->
          <ng-container *ngIf="activeTab() === 'complaints'">
            <div class="card">
              <h3 style="margin:0 0 10px;">🎫 Passenger Feedback & Complaints Queue</h3>
              <table>
                <thead><tr><th>Ticket</th><th>Bus</th><th>Category</th><th>Details & GPS Snapshot</th><th>Status</th><th>Action</th></tr></thead>
                <tbody>
                  <tr *ngFor="let c of complaints()">
                    <td><code>{{ c.ticket_no }}</code></td>
                    <td><strong>Bus {{ c.bus_number || '-' }}</strong></td>
                    <td><span class="badge b-slate">{{ c.category }}</span></td>
                    <td>
                      <div>{{ c.description }}</div>
                      <small style="color:#64748b;">By {{ c.passenger_name }} <span *ngIf="c.bus_lat">• Bus GPS: {{ c.bus_lat.toFixed(4) }}, {{ c.bus_lng.toFixed(4) }}</span></small>
                    </td>
                    <td><span class="badge" [ngClass]="c.status === 'RESOLVED' ? 'b-green' : 'b-red'">{{ c.status }}</span></td>
                    <td>
                      <button *ngIf="c.status !== 'RESOLVED'" class="btn btn-sm btn-green" (click)="resolveComplaint(c)">Mark Resolved</button>
                      <span *ngIf="c.status === 'RESOLVED'" style="font-size:12px; color:#16a34a;">✓ Done</span>
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>
          </ng-container>
          <!-- TAB 6: REGISTERED COMMUTER USERS -->
          <ng-container *ngIf="activeTab() === 'users'">
            <div class="card">
              <h3 style="margin:0 0 10px;">Registered Kota Students &amp; Commuters ({{ users().length }})</h3>
              <table>
                <thead><tr><th>Name</th><th>Phone</th><th>Email</th><th>Kota Area</th><th>Role</th><th>Last Login</th></tr></thead>
                <tbody>
                  <tr *ngFor="let u of users()">
                    <td><strong>{{ u.name }}</strong></td>
                    <td>+91 {{ u.phone }}</td>
                    <td>{{ u.email || '—' }}</td>
                    <td>{{ u.area || 'Kota' }}</td>
                    <td><span class="badge b-green">{{ u.role }}</span></td>
                    <td>{{ u.last_login_at ? (u.last_login_at | date:'short') : '—' }}</td>
                  </tr>
                </tbody>
              </table>
            </div>
          </ng-container>

          <!-- TAB 7: LIVE HOT UPDATES (OTA) -->
          <ng-container *ngIf="activeTab() === 'ota'">
            <div class="card">
              <h3 style="margin:0 0 6px;">Push Live Hot Update (OTA)</h3>
              <p style="font-size:12px; color:#64748b; margin:0 0 14px;">
                Instantly notify all connected Passenger or Driver apps (Web/PWA &amp; Capacitor Native APKs) to apply the latest bundle without Play Store review.
              </p>
              <div class="form-grid" style="margin-bottom:10px;">
                <div>
                  <label style="font-size:11px;">Target Mobile App</label>
                  <select [(ngModel)]="newOta.appName">
                    <option value="passenger">Passenger / Student App (/app/)</option>
                    <option value="driver">Driver Captain App (/driver/)</option>
                  </select>
                </div>
                <div>
                  <label style="font-size:11px;">New Version (Semver)</label>
                  <input [(ngModel)]="newOta.version" placeholder="e.g. 1.0.1" />
                </div>
                <div>
                  <label style="font-size:11px;">Update Mode</label>
                  <select [(ngModel)]="newOta.mandatory">
                    <option [ngValue]="false">Optional Banner (User Taps Update)</option>
                    <option [ngValue]="true">Mandatory (Auto-Applies in 3s)</option>
                  </select>
                </div>
              </div>
              <div style="margin-bottom:12px;">
                <label style="font-size:11px;">Release Notes</label>
                <input [(ngModel)]="newOta.releaseNotes" placeholder="e.g. Updated Kota Route 101 stops & faster live ETA" />
              </div>
              <button class="btn btn-green" (click)="publishOta()">Push Hot Update Live</button>
            </div>

            <div class="card">
              <h3 style="margin:0 0 10px;">OTA Release History ({{ otaReleases().length }})</h3>
              <table>
                <thead><tr><th>App</th><th>Version</th><th>Build Hash</th><th>Notes</th><th>Mode</th><th>ZIP Bundle</th></tr></thead>
                <tbody>
                  <tr *ngFor="let r of otaReleases()">
                    <td><span class="badge b-blue">{{ r.app_name }}</span></td>
                    <td><strong>v{{ r.version }}</strong></td>
                    <td><code>{{ r.build_hash }}</code></td>
                    <td>{{ r.release_notes }}</td>
                    <td><span class="badge" [ngClass]="r.mandatory ? 'b-red' : 'b-green'">{{ r.mandatory ? 'MANDATORY' : 'OPTIONAL' }}</span></td>
                    <td><span class="badge" [ngClass]="r.bundleReady ? 'b-green' : 'b-amber'">{{ r.bundleReady ? 'ZIP Ready' : 'Web Only' }}</span></td>
                  </tr>
                </tbody>
              </table>
            </div>
          </ng-container>
        </main>
      </div>
    </div>

    <!-- Manual Override Modal -->
    <div class="modal-backdrop" *ngIf="overrideTrip() as ot">
      <div class="modal-box">
        <h3 style="margin:0 0 6px;">🛠️ Manual Dispatcher Override — Bus {{ ot.busNumber }}</h3>
        <p style="font-size:12px; color:#64748b; margin:0 0 14px;">
          Use when GPS is temporarily unavailable or during operational incidents.
        </p>
        <div style="margin-bottom:10px;">
          <label style="font-size:12px; font-weight:700;">Manually Place Bus At Stop (Optional)</label>
          <select [(ngModel)]="overrideForm.stopId">
            <option value="">-- Keep Current Position --</option>
            <option *ngFor="let s of ot.timeline" [value]="s.stopId">{{ s.sequence }}. {{ s.nameEn }}</option>
          </select>
        </div>
        <div style="margin-bottom:10px;">
          <label style="font-size:12px; font-weight:700;">Delay Minutes</label>
          <input type="number" [(ngModel)]="overrideForm.delayMinutes" />
        </div>
        <div style="margin-bottom:10px;">
          <label style="font-size:12px; font-weight:700;">Status</label>
          <select [(ngModel)]="overrideForm.status">
            <option value="IN_PROGRESS">IN_PROGRESS</option>
            <option value="BREAKDOWN">BREAKDOWN</option>
            <option value="PAUSED">PAUSED</option>
            <option value="COMPLETED">FORCE END TRIP</option>
          </select>
        </div>
        <div style="margin-bottom:14px;">
          <label style="font-size:12px; font-weight:700;">Operator Note (leave empty to resume GPS)</label>
          <input [(ngModel)]="overrideForm.note" placeholder="e.g. Manual update by Kota Control Room" />
        </div>
        <div style="display:flex; justify-content:flex-end; gap:8px;">
          <button class="btn btn-outline" (click)="overrideTrip.set(null)">Cancel</button>
          <button class="btn btn-amber" (click)="applyOverride()">Apply Override</button>
        </div>
      </div>
    </div>

    <div class="banner-toast" *ngIf="toast()">{{ toast() }}</div>
  `,
})
export class AppComponent implements OnInit, AfterViewInit, OnDestroy {
  @ViewChild('adminMap') mapEl?: ElementRef<HTMLDivElement>;
  api = inject(AdminApiService);

  adminLoginForm = { email: 'admin@kotabus.in', password: 'kota@2026' };
  loginError = signal('');

  activeTab = signal<TabName>('radar');
  wsConnected = signal(false);
  mapProvider = signal<'google' | 'fallback'>('fallback');
  kpis = signal<any>({ totalBuses: 0, totalRoutes: 0, totalStops: 0, delayedTripsCount: 0, openComplaints: 0 });
  sim = signal<any>({ running: true, speedMultiplier: 1 });
  activeTrips = signal<any[]>([]);
  fleetBuses = signal<any[]>([]);
  fleetFilter = signal<'ALL' | 'MOVING' | 'IDLE' | 'CHARGING' | 'OFFLINE'>('ALL');
  fleetCounts = computed(() => {
    const list = this.fleetBuses().length ? this.fleetBuses() : this.activeTrips();
    return {
      total: list.length,
      moving: list.filter((b) => (b.vehicleState || 'MOVING') === 'MOVING').length,
      idle: list.filter((b) => b.vehicleState === 'IDLE').length,
      charging: list.filter((b) => b.vehicleState === 'CHARGING').length,
      offline: list.filter((b) => b.vehicleState === 'OFFLINE').length,
    };
  });
  filteredFleet = computed(() => {
    const list = this.fleetBuses().length ? this.fleetBuses() : this.activeTrips();
    const f = this.fleetFilter();
    if (f === 'ALL') return list;
    return list.filter((b) => (b.vehicleState || 'MOVING') === f);
  });
  buses = signal<any[]>([]);
  drivers = signal<any[]>([]);
  routes = signal<any[]>([]);
  stops = signal<any[]>([]);
  alerts = signal<any[]>([]);
  complaints = signal<any[]>([]);
  users = signal<any[]>([]);
  otaReleases = signal<any[]>([]);
  toast = signal('');

  overrideTrip = signal<any>(null);
  overrideForm = { stopId: '', delayMinutes: 0, status: 'IN_PROGRESS', note: '' };

  newBus = { busNumber: '', regNo: '', busType: 'Electric AC', capacity: 45 };
  newStop = { nameEn: '', nameHi: '', area: 'Kota', lat: 25.162, lng: 75.852 };
  newAlert = { severity: 'WARNING', titleEn: '', titleHi: '', messageEn: '' };
  newOta = { appName: 'passenger', version: '1.0.1', releaseNotes: 'Improved Kota live bus ETA & UI polish', mandatory: false };

  private socket?: Socket;
  private map?: L.Map;
  private markers = new Map<string, L.Marker>();
  private gMap?: any;
  private gMarkers = new Map<string, any>();

  ngOnInit(): void {
    if (this.api.admin()) {
      this.loadDashboard();
      this.initSocket();
      this.loadMapConfig();
    }
  }

  adminLogin(): void {
    this.loginError.set('');
    this.api.login(this.adminLoginForm.email, this.adminLoginForm.password).subscribe({
      next: () => {
        this.loadDashboard();
        this.initSocket();
        this.loadMapConfig();
        setTimeout(() => this.initMap(), 150);
      },
      error: (e) => this.loginError.set(e.error?.error || 'Login failed'),
    });
  }

  adminLogout(): void {
    this.api.logout();
    this.socket?.disconnect();
    this.map?.remove();
    this.map = undefined;
    this.gMap = undefined;
    this.markers.clear();
    this.gMarkers.clear();
  }

  private async loadMapConfig(): Promise<void> {
    try {
      const res = await fetch('/api/config').then((r) => r.json());
      const key = (res?.data?.googleMapsApiKey || '').trim();
      if (!key) return;
      if (!(window as any).google?.maps?.Map) {
        await new Promise<void>((resolve, reject) => {
          const s = document.createElement('script');
          s.src = `https://maps.googleapis.com/maps/api/js?key=${encodeURIComponent(key)}&v=weekly`;
          s.async = true;
          s.onload = () => resolve();
          s.onerror = () => reject();
          document.head.appendChild(s);
        });
      }
      if ((window as any).google?.maps?.Map) {
        this.mapProvider.set('google');
        this.map?.remove();
        this.map = undefined;
        this.markers.clear();
        this.initMap();
      }
    } catch {}
  }

  ngAfterViewInit(): void {
    setTimeout(() => this.initMap(), 120);
  }

  ngOnDestroy(): void {
    this.socket?.disconnect();
    this.map?.remove();
  }

  private initSocket(): void {
    this.socket = io({ path: '/socket.io', transports: ['websocket', 'polling'] });
    this.socket.on('connect', () => {
      this.wsConnected.set(true);
      this.socket?.emit('subscribe:admin');
    });
    this.socket.on('disconnect', () => this.wsConnected.set(false));

    this.socket.on('radar:bus_update', (bus: any) => {
      this.activeTrips.update((list) => {
        const idx = list.findIndex((t) => t.tripId === bus.tripId);
        if (idx >= 0) {
          const copy = [...list];
          copy[idx] = { ...copy[idx], ...bus };
          return copy;
        }
        return [bus, ...list];
      });
      this.fleetBuses.update((list) => {
        if (!list.length) return list;
        const idx = list.findIndex((f) => f.busId === bus.busId);
        if (idx < 0) return list;
        const copy = [...list];
        copy[idx] = { ...copy[idx], ...bus };
        return copy;
      });
      this.syncMarkers();
    });

    this.socket.on('radar:fleet_overview', (ov: any) => {
      if (ov?.fleetBuses) {
        this.fleetBuses.set(ov.fleetBuses);
        this.syncMarkers();
      }
    });

    this.socket.on('radar:fleet_refresh', () => this.loadDashboard());
    this.socket.on('admin:complaint_new', (c: any) => {
      this.showToast(`New Complaint ${c.ticket_no} (Bus ${c.bus_number})`);
      this.loadDashboard();
      if (this.activeTab() === 'complaints') this.api.getComplaints().subscribe((d) => this.complaints.set(d));
    });
    this.socket.on('admin:incident_alert', (inc: any) => {
      this.showToast(`⚠ Driver Incident on Bus ${inc.busNumber}: ${inc.incidentType}`);
      this.loadDashboard();
    });
  }

  switchTab(tab: TabName): void {
    this.activeTab.set(tab);
    if (tab === 'radar') {
      this.loadDashboard();
      setTimeout(() => {
        this.map?.remove();
        this.map = undefined;
        this.markers.clear();
        this.gMap = undefined;
        this.gMarkers.clear();
        this.initMap();
      }, 80);
    } else if (tab === 'fleet') {
      this.api.getBuses().subscribe((d) => this.buses.set(d));
      this.api.getDrivers().subscribe((d) => this.drivers.set(d));
    } else if (tab === 'network') {
      this.api.getRoutes().subscribe((d) => this.routes.set(d));
      this.api.getStops().subscribe((d) => this.stops.set(d));
    } else if (tab === 'alerts') {
      this.api.getAlerts().subscribe((d) => this.alerts.set(d));
    } else if (tab === 'complaints') {
      this.api.getComplaints().subscribe((d) => this.complaints.set(d));
    } else if (tab === 'users') {
      this.api.getUsers().subscribe((d) => this.users.set(d));
    } else if (tab === 'ota') {
      this.api.getOtaReleases().subscribe((d) => this.otaReleases.set(d));
    }
  }

  loadDashboard(): void {
    this.api.getDashboard().subscribe({
      next: (d) => {
        this.kpis.set(d.kpis);
        this.sim.set(d.simulator);
        this.activeTrips.set(d.activeTrips);
        if (d.fleetBuses) this.fleetBuses.set(d.fleetBuses);
        this.syncMarkers();
      },
      error: (err) => {
        if (err.status === 401) {
          this.adminLogout();
        }
      },
    });
  }

  private initMap(): void {
    if (!this.mapEl) return;
    if (this.mapProvider() === 'google' && (window as any).google?.maps?.Map) {
      if (this.gMap) return;
      const gm = (window as any).google.maps;
      this.gMap = new gm.Map(this.mapEl.nativeElement, {
        center: { lat: 25.18, lng: 75.86 },
        zoom: 12,
      });
      this.syncMarkers();
      return;
    }
    if (this.map) return;
    this.map = L.map(this.mapEl.nativeElement, { center: [25.18, 75.86], zoom: 12 });
    L.tileLayer('https://{s}.basemaps.cartocdn.com/rastertiles/voyager/{z}/{x}/{y}{r}.png', { attribution: '© OSM © CARTO' }).addTo(this.map);
    this.syncMarkers();
  }

  setFleetFilter(f: 'ALL' | 'MOVING' | 'IDLE' | 'CHARGING' | 'OFFLINE'): void {
    this.fleetFilter.set(f);
    this.syncMarkers();
  }

  stateBadgeClass(t: any): string {
    if (t.status === 'BREAKDOWN') return 'b-red';
    if (t.vehicleState === 'CHARGING') return 'b-blue';
    if (t.vehicleState === 'IDLE') return 'b-amber';
    if (t.vehicleState === 'OFFLINE') return 'b-slate';
    return 'b-green';
  }

  private statePinColor(t: any): string {
    if (t.status === 'BREAKDOWN') return '#dc2626';
    if (t.vehicleState === 'CHARGING') return '#0284c7';
    if (t.vehicleState === 'IDLE') return '#d97706';
    if (t.vehicleState === 'OFFLINE') return '#64748b';
    return '#007554';
  }

  private syncMarkers(): void {
    const trips = this.filteredFleet();
    const keyOf = (t: any) => t.busId || t.tripId;
    const ids = new Set(trips.map((t) => keyOf(t)));

    if (this.mapProvider() === 'google' && this.gMap) {
      const gm = (window as any).google.maps;
      for (const [id, m] of this.gMarkers.entries()) {
        if (!ids.has(id)) {
          m.setMap(null);
          this.gMarkers.delete(id);
        }
      }
      for (const t of trips) {
        if (!t.lat || !t.lng) continue;
        const k = keyOf(t);
        const existing = this.gMarkers.get(k);
        if (existing) {
          existing.setPosition({ lat: t.lat, lng: t.lng });
        } else {
          const m = new gm.Marker({
            position: { lat: t.lat, lng: t.lng },
            map: this.gMap,
            title: `Bus ${t.busNumber} (${t.vehicleState || 'MOVING'}) • ${t.currentLocationLabel}`,
            label: { text: String(t.busNumber), color: '#fff', fontWeight: '700' },
          });
          this.gMarkers.set(k, m);
        }
      }
      return;
    }

    if (!this.map) return;
    for (const [id, m] of this.markers.entries()) {
      if (!ids.has(id)) {
        m.remove();
        this.markers.delete(id);
      }
    }
    for (const t of trips) {
      if (!t.lat || !t.lng) continue;
      const k = keyOf(t);
      const bg = this.statePinColor(t);
      const icon = L.divIcon({
        className: '',
        html: `<div class="admin-bus-pin" style="background:${bg}">${t.busNumber}</div>`,
        iconSize: [36, 36],
        iconAnchor: [18, 18],
      });
      const popupHtml = `<strong>Bus ${t.busNumber}</strong> (${t.vehicleState || 'MOVING'})<br/>${t.currentLocationLabel}<br/>Speed: ${t.speedKmh} km/h • Battery: ${t.batteryPct ?? 82}%`;
      const existing = this.markers.get(k);
      if (existing) {
        existing.setLatLng([t.lat, t.lng]);
        existing.setIcon(icon);
        existing.setPopupContent(popupHtml);
      } else {
        const m = L.marker([t.lat, t.lng], { icon }).bindPopup(popupHtml).addTo(this.map);
        this.markers.set(k, m);
      }
    }
  }

  focusBus(t: any): void {
    const k = t.busId || t.tripId;
    if (this.gMap && t.lat && t.lng) {
      this.gMap.panTo({ lat: t.lat, lng: t.lng });
      this.gMap.setZoom(14);
      return;
    }
    if (this.map && t.lat && t.lng) {
      this.map.setView([t.lat, t.lng], 14);
      this.markers.get(k)?.openPopup();
    }
  }

  toggleSimulator(): void {
    this.api.controlSimulator({ running: !this.sim().running }).subscribe((s) => {
      this.sim.set(s);
      this.showToast(s.running ? 'Simulator Resumed' : 'Simulator Paused');
    });
  }

  setSimSpeed(speed: number): void {
    this.api.controlSimulator({ speedMultiplier: speed }).subscribe((s) => {
      this.sim.set(s);
      this.showToast(`Simulator Speed: ${speed}x`);
    });
  }

  resetSimulator(): void {
    this.api.controlSimulator({ action: 'reset' }).subscribe(() => {
      this.showToast('Kota Bus Simulator Reset');
      this.loadDashboard();
    });
  }

  openOverride(t: any): void {
    this.overrideTrip.set(t);
    this.overrideForm = {
      stopId: '',
      delayMinutes: t.delayMinutes || 0,
      status: t.status || 'IN_PROGRESS',
      note: t.manualOverrideNote || '',
    };
  }

  applyOverride(): void {
    const ot = this.overrideTrip();
    if (!ot) return;
    this.api
      .overrideTrip(ot.tripId, {
        stopId: this.overrideForm.stopId || undefined,
        delayMinutes: Number(this.overrideForm.delayMinutes),
        status: this.overrideForm.status,
        note: this.overrideForm.note,
      })
      .subscribe(() => {
        this.overrideTrip.set(null);
        this.showToast('Manual override applied!');
        this.loadDashboard();
      });
  }

  addBus(): void {
    if (!this.newBus.busNumber || !this.newBus.regNo) return;
    this.api.createBus(this.newBus).subscribe({
      next: () => {
        this.newBus = { busNumber: '', regNo: '', busType: 'Electric AC', capacity: 45 };
        this.showToast('Kota bus added!');
        this.api.getBuses().subscribe((d) => this.buses.set(d));
      },
      error: (e) => this.showToast(e.error?.error || 'Failed to add bus'),
    });
  }

  toggleBusStatus(b: any): void {
    const status = b.status === 'ACTIVE' ? 'MAINTENANCE' : 'ACTIVE';
    this.api.updateBus(b.id, { status }).subscribe(() => {
      this.api.getBuses().subscribe((d) => this.buses.set(d));
    });
  }

  updateBusTelemetryState(b: any, fleetStatus: string): void {
    this.api.updateBus(b.id, { fleetStatus }).subscribe(() => {
      this.showToast(`Bus ${b.bus_number} (${b.reg_no}) set to ${fleetStatus}`);
      this.api.getBuses().subscribe((d) => this.buses.set(d));
      this.loadDashboard();
    });
  }

  addStop(): void {
    if (!this.newStop.nameEn) return;
    this.api.createStop(this.newStop).subscribe(() => {
      this.newStop = { nameEn: '', nameHi: '', area: 'Kota', lat: 25.162, lng: 75.852 };
      this.showToast('Kota bus stop added!');
      this.api.getStops().subscribe((d) => this.stops.set(d));
    });
  }

  formatStopSeq(stops: any[]): string {
    return (stops || []).map((s) => s.name_en).join(' → ');
  }

  publishAlert(): void {
    if (!this.newAlert.titleEn || !this.newAlert.messageEn) return;
    this.api.createAlert(this.newAlert).subscribe(() => {
      this.newAlert = { severity: 'WARNING', titleEn: '', titleHi: '', messageEn: '' };
      this.showToast('Service Alert broadcasted live to Kota Passengers!');
      this.api.getAlerts().subscribe((d) => this.alerts.set(d));
    });
  }

  toggleAlert(id: string): void {
    this.api.toggleAlert(id).subscribe(() => {
      this.api.getAlerts().subscribe((d) => this.alerts.set(d));
    });
  }

  resolveComplaint(c: any): void {
    this.api.updateComplaint(c.id, 'RESOLVED', 'Resolved by Kota Fleet Control Room.').subscribe(() => {
      this.showToast(`Ticket ${c.ticket_no} marked Resolved`);
      this.api.getComplaints().subscribe((d) => this.complaints.set(d));
      this.loadDashboard();
    });
  }

  publishOta(): void {
    if (!this.newOta.version.trim()) return;
    this.api.publishOtaRelease(this.newOta).subscribe({
      next: (r) => {
        this.showToast(`Hot Update v${r.version} pushed live to ${r.app_name} apps!`);
        this.api.getOtaReleases().subscribe((d) => this.otaReleases.set(d));
      },
      error: (e) => this.showToast(e.error?.error || 'Failed to publish update'),
    });
  }

  private showToast(msg: string): void {
    this.toast.set(msg);
    setTimeout(() => this.toast.set(''), 3200);
  }
}
