import { Injectable, inject, signal } from '@angular/core';
import { HttpClient, HttpHeaders } from '@angular/common/http';
import { map, tap, Observable } from 'rxjs';

interface Envelope<T> {
  success: boolean;
  data: T;
  error?: string;
}

@Injectable({ providedIn: 'root' })
export class AdminApiService {
  private http = inject(HttpClient);
  private readonly tokenKey = 'kota_admin_token';
  private readonly adminKey = 'kota_admin_profile';

  readonly admin = signal<{ id: string; name: string; email: string; role: string } | null>(this.readStoredAdmin());

  private readStoredAdmin() {
    try {
      const raw = localStorage.getItem(this.adminKey);
      return raw ? JSON.parse(raw) : null;
    } catch {
      return null;
    }
  }

  getToken(): string | null {
    return localStorage.getItem(this.tokenKey);
  }

  private headers(): { headers: HttpHeaders } {
    return { headers: new HttpHeaders({ Authorization: `Bearer ${this.getToken() || ''}` }) };
  }

  login(email: string, password: string): Observable<any> {
    return this.http.post<Envelope<any>>('/api/auth/admin/login', { email, password }).pipe(
      tap((r) => {
        localStorage.setItem(this.tokenKey, r.data.token);
        localStorage.setItem(this.adminKey, JSON.stringify(r.data.admin));
        this.admin.set(r.data.admin);
      }),
      map((r) => r.data)
    );
  }

  logout(): void {
    localStorage.removeItem(this.tokenKey);
    localStorage.removeItem(this.adminKey);
    this.admin.set(null);
  }

  getDashboard(): Observable<any> {
    return this.http.get<Envelope<any>>('/api/admin/dashboard', this.headers()).pipe(map((r) => r.data));
  }

  controlSimulator(body: { action?: string; running?: boolean; speedMultiplier?: number }): Observable<any> {
    return this.http.post<Envelope<any>>('/api/admin/simulator', body, this.headers()).pipe(map((r) => r.data));
  }

  overrideTrip(tripId: string, body: { stopId?: string; delayMinutes?: number; status?: string; note?: string }): Observable<any> {
    return this.http.post<Envelope<any>>(`/api/admin/trips/${tripId}/override`, body, this.headers()).pipe(map((r) => r.data));
  }

  getBuses(): Observable<any[]> {
    return this.http.get<Envelope<any[]>>('/api/admin/buses', this.headers()).pipe(map((r) => r.data));
  }

  createBus(body: any): Observable<any> {
    return this.http.post<Envelope<any>>('/api/admin/buses', body, this.headers()).pipe(map((r) => r.data));
  }

  updateBus(id: string, body: any): Observable<any> {
    return this.http.patch<Envelope<any>>(`/api/admin/buses/${id}`, body, this.headers()).pipe(map((r) => r.data));
  }

  getDrivers(): Observable<any[]> {
    return this.http.get<Envelope<any[]>>('/api/admin/drivers', this.headers()).pipe(map((r) => r.data));
  }

  getUsers(): Observable<any[]> {
    return this.http.get<Envelope<any[]>>('/api/admin/users', this.headers()).pipe(map((r) => r.data));
  }

  getStops(): Observable<any[]> {
    return this.http.get<Envelope<any[]>>('/api/admin/stops', this.headers()).pipe(map((r) => r.data));
  }

  createStop(body: any): Observable<any> {
    return this.http.post<Envelope<any>>('/api/admin/stops', body, this.headers()).pipe(map((r) => r.data));
  }

  getRoutes(): Observable<any[]> {
    return this.http.get<Envelope<any[]>>('/api/admin/routes', this.headers()).pipe(map((r) => r.data));
  }

  getAlerts(): Observable<any[]> {
    return this.http.get<Envelope<any[]>>('/api/admin/service-alerts', this.headers()).pipe(map((r) => r.data));
  }

  createAlert(body: any): Observable<any> {
    return this.http.post<Envelope<any>>('/api/admin/service-alerts', body, this.headers()).pipe(map((r) => r.data));
  }

  toggleAlert(id: string): Observable<any> {
    return this.http.patch<Envelope<any>>(`/api/admin/service-alerts/${id}/toggle`, {}, this.headers()).pipe(map((r) => r.data));
  }

  getComplaints(): Observable<any[]> {
    return this.http.get<Envelope<any[]>>('/api/admin/complaints', this.headers()).pipe(map((r) => r.data));
  }

  updateComplaint(id: string, status: string, resolutionNote: string): Observable<any> {
    return this.http
      .patch<Envelope<any>>(`/api/admin/complaints/${id}`, { status, resolutionNote }, this.headers())
      .pipe(map((r) => r.data));
  }

  getOtaReleases(): Observable<any[]> {
    return this.http.get<Envelope<any[]>>('/api/ota/releases', this.headers()).pipe(map((r) => r.data));
  }

  publishOtaRelease(body: { appName: string; version: string; releaseNotes: string; mandatory: boolean }): Observable<any> {
    return this.http.post<Envelope<any>>('/api/ota/releases', body, this.headers()).pipe(map((r) => r.data));
  }
}
