import { Injectable, inject, signal } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { firstValueFrom } from 'rxjs';
import { getApiBaseUrl } from './api-config';

declare global {
  interface Window {
    google?: any;
  }
}

@Injectable({ providedIn: 'root' })
export class GoogleMapsService {
  private http = inject(HttpClient);
  private loadPromise?: Promise<boolean>;

  readonly provider = signal<'google' | 'fallback'>('fallback');
  readonly apiKeyConfigured = signal(false);

  load(): Promise<boolean> {
    if (this.loadPromise) return this.loadPromise;

    this.loadPromise = (async () => {
      try {
        const res: any = await firstValueFrom(this.http.get(`${getApiBaseUrl()}/api/config`));
        const key = (res?.data?.googleMapsApiKey || '').trim();
        if (!key) {
          this.provider.set('fallback');
          return false;
        }
        this.apiKeyConfigured.set(true);

        if (window.google?.maps?.Map) {
          this.provider.set('google');
          return true;
        }

        await new Promise<void>((resolve, reject) => {
          const script = document.createElement('script');
          script.src = `https://maps.googleapis.com/maps/api/js?key=${encodeURIComponent(key)}&v=weekly`;
          script.async = true;
          script.defer = true;
          script.onload = () => resolve();
          script.onerror = () => reject(new Error('Google Maps script failed'));
          document.head.appendChild(script);
        });

        if (window.google?.maps?.Map) {
          this.provider.set('google');
          return true;
        }
        this.provider.set('fallback');
        return false;
      } catch {
        this.provider.set('fallback');
        return false;
      }
    })();

    return this.loadPromise;
  }
}
