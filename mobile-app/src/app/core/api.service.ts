import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { map, Observable } from 'rxjs';
import { HomePayload, KotaStop, LiveTripSnapshot } from './models';
import { getApiBaseUrl } from './api-config';
import { AuthService } from './auth.service';

interface ApiEnvelope<T> {
  success: boolean;
  data: T;
  error?: string;
}

@Injectable({ providedIn: 'root' })
export class ApiService {
  private http = inject(HttpClient);
  private auth = inject(AuthService);
  private readonly clientKey = 'kota_ibus_client_id';

  private url(path: string): string {
    return `${getApiBaseUrl()}${path}`;
  }

  getClientId(): string {
    const loggedInUser = this.auth.user();
    if (loggedInUser?.id) return loggedInUser.id;
    let id = localStorage.getItem(this.clientKey);
    if (!id) {
      id = 'cli_' + Math.random().toString(36).slice(2, 10);
      localStorage.setItem(this.clientKey, id);
    }
    return id;
  }

  getHome(lat = 25.1536, lng = 75.8475): Observable<HomePayload> {
    return this.http
      .get<ApiEnvelope<HomePayload>>(this.url(`/api/passenger/home?lat=${lat}&lng=${lng}`))
      .pipe(map((r) => r.data));
  }

  getStops(q = ''): Observable<KotaStop[]> {
    return this.http
      .get<ApiEnvelope<KotaStop[]>>(this.url(`/api/passenger/stops?q=${encodeURIComponent(q)}`))
      .pipe(map((r) => r.data));
  }

  getStopBoard(stopId: string): Observable<any> {
    return this.http
      .get<ApiEnvelope<any>>(this.url(`/api/passenger/stops/${stopId}/board`))
      .pipe(map((r) => r.data));
  }

  planJourney(fromStopId: string, toStopId: string): Observable<any> {
    return this.http
      .post<ApiEnvelope<any>>(this.url('/api/passenger/plan'), { fromStopId, toStopId })
      .pipe(map((r) => r.data));
  }

  getTripLive(tripId: string): Observable<LiveTripSnapshot> {
    return this.http
      .get<ApiEnvelope<LiveTripSnapshot>>(this.url(`/api/passenger/trips/${tripId}/live`))
      .pipe(map((r) => r.data));
  }

  getFavorites(): Observable<any[]> {
    return this.http
      .get<ApiEnvelope<any[]>>(this.url(`/api/passenger/favorites?clientId=${this.getClientId()}`))
      .pipe(map((r) => r.data));
  }

  addFavorite(favType: 'STOP' | 'ROUTE', refId: string, label: string): Observable<any> {
    return this.http
      .post<ApiEnvelope<any>>(this.url('/api/passenger/favorites'), {
        clientId: this.getClientId(),
        favType,
        refId,
        label,
      })
      .pipe(map((r) => r.data));
  }

  deleteFavorite(id: string): Observable<any> {
    return this.http.delete(this.url(`/api/passenger/favorites/${id}`));
  }

  getArrivalAlerts(): Observable<any[]> {
    return this.http
      .get<ApiEnvelope<any[]>>(this.url(`/api/passenger/alerts/arrival?clientId=${this.getClientId()}`))
      .pipe(map((r) => r.data));
  }

  createArrivalAlert(payload: { tripId?: string; routeId: string; stopId: string; leadMinutes: number }): Observable<any> {
    return this.http
      .post<ApiEnvelope<any>>(this.url('/api/passenger/alerts/arrival'), {
        clientId: this.getClientId(),
        ...payload,
      })
      .pipe(map((r) => r.data));
  }

  deleteArrivalAlert(id: string): Observable<any> {
    return this.http.delete(this.url(`/api/passenger/alerts/arrival/${id}`));
  }

  submitComplaint(payload: {
    busId?: string;
    busNumber?: string;
    routeId?: string;
    category: string;
    description: string;
    passengerName?: string;
  }): Observable<any> {
    return this.http
      .post<ApiEnvelope<any>>(this.url('/api/passenger/complaints'), payload)
      .pipe(map((r) => r.data));
  }
}
