import { Injectable, inject, signal } from '@angular/core';
import { io, Socket } from 'socket.io-client';
import { ApiService } from './api.service';
import { getApiBaseUrl } from './api-config';
import { FleetBus, FleetCounts, FleetOverview, LiveBusSummary, LiveTripSnapshot } from './models';

@Injectable({ providedIn: 'root' })
export class SocketService {
  private api = inject(ApiService);
  private socket: Socket;

  readonly connected = signal(false);
  readonly radarBuses = signal<LiveBusSummary[]>([]);
  readonly fleetBuses = signal<FleetBus[]>([]);
  readonly fleetCounts = signal<FleetCounts>({ total: 0, moving: 0, idle: 0, charging: 0, offline: 0 });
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

    this.socket.on('radar:fleet_overview', (overview: FleetOverview) => {
      if (overview?.fleetBuses) {
        this.fleetBuses.set(overview.fleetBuses);
        this.fleetCounts.set(overview.fleetCounts);
      }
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

      this.fleetBuses.update((list) => {
        if (!list.length) return list;
        const idx = list.findIndex((f) => f.busId === bus.busId);
        if (idx < 0) return list;
        const copy = [...list];
        const nextState = bus.vehicleState || (bus.speedKmh <= 2 ? 'IDLE' : 'MOVING');
        copy[idx] = {
          ...copy[idx],
          tripId: bus.tripId,
          lat: bus.lat,
          lng: bus.lng,
          bearing: bus.bearing,
          speedKmh: bus.speedKmh,
          vehicleState: nextState,
          batteryPct: bus.batteryPct ?? copy[idx].batteryPct,
          freshness: bus.freshness,
          occupancy: bus.occupancy,
          delayMinutes: bus.delayMinutes,
          busStatusLabel: bus.busStatusLabel,
          currentLocationLabel: bus.currentLocationLabel,
          nextStop: bus.nextStop,
          isLiveTrip: true,
          lastUpdatedAt: new Date().toISOString(),
        };
        this.recomputeCounts(copy);
        return copy;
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

    this.socket.on('service:alert', (alert: any) => {
      if (alert?.title_en) {
        this.latestAlertToast.set({ message: `${alert.title_en}: ${alert.message_en || ''}` });
      }
    });
  }

  private recomputeCounts(list: FleetBus[]): void {
    this.fleetCounts.set({
      total: list.length,
      moving: list.filter((b) => b.vehicleState === 'MOVING').length,
      idle: list.filter((b) => b.vehicleState === 'IDLE').length,
      charging: list.filter((b) => b.vehicleState === 'CHARGING').length,
      offline: list.filter((b) => b.vehicleState === 'OFFLINE').length,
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
