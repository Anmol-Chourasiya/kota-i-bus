import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { map, Observable } from 'rxjs';
import {
  FleetOverview,
  HomePayload,
  KotaStop,
  LiveTripSnapshot,
  NotificationItem,
  RouteSummary,
  RouteTimetable,
} from './models';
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

  getFleet(state = ''): Observable<FleetOverview> {
    const qs = state ? `?state=${encodeURIComponent(state)}` : '';
    return this.http
      .get<ApiEnvelope<FleetOverview>>(this.url(`/api/passenger/fleet${qs}`))
      .pipe(map((r) => r.data));
  }

  getStops(q = ''): Observable<KotaStop[]> {
    return this.http
      .get<ApiEnvelope<KotaStop[]>>(this.url(`/api/passenger/stops?q=${encodeURIComponent(q)}`))
      .pipe(map((r) => r.data));
  }

  getNearbyStops(lat = 25.1536, lng = 75.8475, radius = 4500): Observable<KotaStop[]> {
    return this.http
      .get<ApiEnvelope<KotaStop[]>>(this.url(`/api/passenger/stops/nearby?lat=${lat}&lng=${lng}&radius=${radius}`))
      .pipe(map((r) => r.data));
  }

  getStopBoard(stopId: string): Observable<any> {
    return this.http
      .get<ApiEnvelope<any>>(this.url(`/api/passenger/stops/${stopId}/board`))
      .pipe(map((r) => r.data));
  }

  getRoutes(): Observable<RouteSummary[]> {
    return this.http
      .get<ApiEnvelope<RouteSummary[]>>(this.url('/api/passenger/routes'))
      .pipe(map((r) => r.data));
  }

  getRouteDetail(routeId: string): Observable<{ route: any; activeTrips: LiveTripSnapshot[] }> {
    return this.http
      .get<ApiEnvelope<{ route: any; activeTrips: LiveTripSnapshot[] }>>(this.url(`/api/passenger/routes/${routeId}`))
      .pipe(map((r) => r.data));
  }

  getRouteTimetable(routeId: string): Observable<RouteTimetable> {
    return this.http
      .get<ApiEnvelope<RouteTimetable>>(this.url(`/api/passenger/routes/${routeId}/timetable`))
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

  getNotifications(): Observable<NotificationItem[]> {
    return this.http
      .get<ApiEnvelope<NotificationItem[]>>(this.url(`/api/passenger/notifications?clientId=${this.getClientId()}`))
      .pipe(map((r) => r.data));
  }

  getComplaints(): Observable<any[]> {
    return this.http
      .get<ApiEnvelope<any[]>>(this.url('/api/passenger/complaints'))
      .pipe(map((r) => r.data));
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

  submitJourneyFeedback(payload: {
    tripId?: string;
    busNumber?: string;
    routeId?: string;
    boardingStopName?: string;
    destinationStopName?: string;
    durationMin?: number;
    rating: number;
    tags?: string[];
    comment?: string;
  }): Observable<any> {
    return this.http
      .post<ApiEnvelope<any>>(this.url('/api/passenger/feedback/journey'), {
        clientId: this.getClientId(),
        ...payload,
      })
      .pipe(map((r) => r.data));
  }
}
