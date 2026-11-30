import { Injectable, inject, signal, computed } from '@angular/core';
import { HttpClient, HttpHeaders } from '@angular/common/http';
import { map, tap, Observable } from 'rxjs';
import { getApiBaseUrl } from './api-config';

export interface AuthUser {
  id: string;
  name: string;
  phone: string;
  email?: string | null;
  role: string;
  area?: string;
}

@Injectable({ providedIn: 'root' })
export class AuthService {
  private http = inject(HttpClient);
  private readonly tokenKey = 'kota_user_token';
  private readonly userKey = 'kota_user_profile';
  private readonly guestKey = 'kota_ibus_client_id';

  readonly user = signal<AuthUser | null>(this.loadStoredUser());
  readonly isLoggedIn = computed(() => Boolean(this.user()));

  private loadStoredUser(): AuthUser | null {
    try {
      const raw = localStorage.getItem(this.userKey);
      return raw ? JSON.parse(raw) : null;
    } catch {
      return null;
    }
  }

  getToken(): string | null {
    return localStorage.getItem(this.tokenKey);
  }

  private getGuestId(): string {
    return localStorage.getItem(this.guestKey) || '';
  }

  private persist(token: string, user: AuthUser): void {
    localStorage.setItem(this.tokenKey, token);
    localStorage.setItem(this.userKey, JSON.stringify(user));
    this.user.set(user);
  }

  requestOtp(phone: string): Observable<{ phone: string; message: string; demoOtp: string }> {
    return this.http
      .post<any>(`${getApiBaseUrl()}/api/auth/otp/request`, { phone })
      .pipe(map((r) => r.data));
  }

  verifyOtp(phone: string, otp: string, name?: string): Observable<AuthUser> {
    return this.http
      .post<any>(`${getApiBaseUrl()}/api/auth/otp/verify`, {
        phone,
        otp,
        name,
        guestClientId: this.getGuestId(),
      })
      .pipe(
        tap((r) => this.persist(r.data.token, r.data.user)),
        map((r) => r.data.user)
      );
  }

  loginWithPassword(identifier: string, password: string): Observable<AuthUser> {
    return this.http
      .post<any>(`${getApiBaseUrl()}/api/auth/login`, {
        identifier,
        password,
        guestClientId: this.getGuestId(),
      })
      .pipe(
        tap((r) => this.persist(r.data.token, r.data.user)),
        map((r) => r.data.user)
      );
  }

  register(payload: { name: string; phone: string; email?: string; password: string; area?: string }): Observable<AuthUser> {
    return this.http
      .post<any>(`${getApiBaseUrl()}/api/auth/register`, {
        ...payload,
        guestClientId: this.getGuestId(),
      })
      .pipe(
        tap((r) => this.persist(r.data.token, r.data.user)),
        map((r) => r.data.user)
      );
  }

  fetchProfileStats(): Observable<{ user: AuthUser; stats: { favoritesCount: number; alertsCount: number } }> {
    const headers = new HttpHeaders({ Authorization: `Bearer ${this.getToken() || ''}` });
    return this.http
      .get<any>(`${getApiBaseUrl()}/api/auth/me`, { headers })
      .pipe(map((r) => r.data));
  }

  logout(): void {
    localStorage.removeItem(this.tokenKey);
    localStorage.removeItem(this.userKey);
    this.user.set(null);
  }
}
