import { Injectable, inject, signal } from '@angular/core';
import { io, Socket } from 'socket.io-client';
import { ApiService } from './api.service';
import { getApiBaseUrl } from './api-config';
import { LiveBusSummary, LiveTripSnapshot } from './models';

@Injectable({ providedIn: 'root' })
export class SocketService {
  private api = inject(ApiService);
  private socket: Socket;

  readonly connected = signal(false);
  readonly radarBuses = signal<LiveBusSummary[]>([]);
  readonly activeTrip = signal<LiveTripSnapshot | null>(null);
  readonly latestAlertToast = signal<{ message: string; tripId?: string } | null>(null);

  constructor() {
    const base = getApiBaseUrl();
    this.socket = io(base || undefined, {
      path: '/socket.io',
      query: { clientId: this.api.getClientId() },
      transports: ['websocket', 'polling'],
    });

    this.socket.on('connect', () => this.connected.set(true));
    this.socket.on('disconnect', () => this.connected.set(false));

    this.socket.on('radar:initial', (buses: LiveBusSummary[]) => {
      this.radarBuses.set(buses);
    });

    this.socket.on('radar:bus_update', (bus: LiveBusSummary) => {
      this.radarBuses.update((list) => {
        const idx = list.findIndex((b) => b.tripId === bus.tripId);
        if (idx >= 0) {
          const copy = [...list];
          copy[idx] = bus;
          return copy;
        }
        return [bus, ...list];
      });
    });

    this.socket.on('radar:fleet_refresh', () => {
      this.socket.emit('subscribe:radar');
    });

    this.socket.on('trip:update', (snap: LiveTripSnapshot) => {
      this.activeTrip.set(snap);
    });

    this.socket.on('alert:triggered', (alert: { message: string; tripId?: string }) => {
      this.latestAlertToast.set(alert);
    });
  }

  subscribeRadar(): void {
    this.socket.emit('subscribe:radar');
  }

  unsubscribeRadar(): void {
    this.socket.emit('unsubscribe:radar');
  }

  subscribeTrip(tripId: string): void {
    this.socket.emit('subscribe:trip', { tripId });
  }

  unsubscribeTrip(tripId: string): void {
    this.socket.emit('unsubscribe:trip', { tripId });
  }

  onConnect(handler: () => void): void {
    this.socket.on('connect', handler);
  }

  onUpdateAvailable(handler: (info: any) => void): void {
    this.socket.on('app:update_available', handler);
  }
}
