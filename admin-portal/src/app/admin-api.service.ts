import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { map, Observable } from 'rxjs';

interface Envelope<T> {
  success: boolean;
  data: T;
  error?: string;
}

@Injectable({ providedIn: 'root' })
export class AdminApiService {
  private http = inject(HttpClient);

  getDashboard(): Observable<any> {
    return this.http.get<Envelope<any>>('/api/admin/dashboard').pipe(map((r) => r.data));
  }

  controlSimulator(body: { action?: string; running?: boolean; speedMultiplier?: number }): Observable<any> {
    return this.http.post<Envelope<any>>('/api/admin/simulator', body).pipe(map((r) => r.data));
  }

  overrideTrip(tripId: string, body: { stopId?: string; delayMinutes?: number; status?: string; note?: string }): Observable<any> {
    return this.http.post<Envelope<any>>(`/api/admin/trips/${tripId}/override`, body).pipe(map((r) => r.data));
  }

  getBuses(): Observable<any[]> {
    return this.http.get<Envelope<any[]>>('/api/admin/buses').pipe(map((r) => r.data));
  }

  createBus(body: any): Observable<any> {
    return this.http.post<Envelope<any>>('/api/admin/buses', body).pipe(map((r) => r.data));
  }

  updateBus(id: string, body: any): Observable<any> {
    return this.http.patch<Envelope<any>>(`/api/admin/buses/${id}`, body).pipe(map((r) => r.data));
  }

  getDrivers(): Observable<any[]> {
    return this.http.get<Envelope<any[]>>('/api/admin/drivers').pipe(map((r) => r.data));
  }

  getStops(): Observable<any[]> {
    return this.http.get<Envelope<any[]>>('/api/admin/stops').pipe(map((r) => r.data));
  }

  createStop(body: any): Observable<any> {
    return this.http.post<Envelope<any>>('/api/admin/stops', body).pipe(map((r) => r.data));
  }

  getRoutes(): Observable<any[]> {
    return this.http.get<Envelope<any[]>>('/api/admin/routes').pipe(map((r) => r.data));
  }

  getAlerts(): Observable<any[]> {
    return this.http.get<Envelope<any[]>>('/api/admin/service-alerts').pipe(map((r) => r.data));
  }

  createAlert(body: any): Observable<any> {
    return this.http.post<Envelope<any>>('/api/admin/service-alerts', body).pipe(map((r) => r.data));
  }

  toggleAlert(id: string): Observable<any> {
    return this.http.patch<Envelope<any>>(`/api/admin/service-alerts/${id}/toggle`, {}).pipe(map((r) => r.data));
  }

  getComplaints(): Observable<any[]> {
    return this.http.get<Envelope<any[]>>('/api/admin/complaints').pipe(map((r) => r.data));
  }

  updateComplaint(id: string, status: string, resolutionNote: string): Observable<any> {
    return this.http
      .patch<Envelope<any>>(`/api/admin/complaints/${id}`, { status, resolutionNote })
      .pipe(map((r) => r.data));
  }

  getOtaReleases(): Observable<any[]> {
    return this.http.get<Envelope<any[]>>('/api/ota/releases').pipe(map((r) => r.data));
  }

  publishOtaRelease(body: { appName: string; version: string; releaseNotes: string; mandatory: boolean }): Observable<any> {
    return this.http.post<Envelope<any>>('/api/ota/releases', body).pipe(map((r) => r.data));
  }
}
