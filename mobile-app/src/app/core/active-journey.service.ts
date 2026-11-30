import { Injectable, computed, signal } from '@angular/core';
import { ActiveJourney, CompletedJourneySummary } from './models';

@Injectable({ providedIn: 'root' })
export class ActiveJourneyService {
  private readonly activeKey = 'kota_active_journey';
  private readonly completedKey = 'kota_last_completed_journey';

  readonly activeJourney = signal<ActiveJourney | null>(this.readJson(this.activeKey, null));
  readonly lastCompleted = signal<CompletedJourneySummary | null>(this.readJson(this.completedKey, null));
  readonly hasActiveJourney = computed(() => Boolean(this.activeJourney()));

  private readJson<T>(key: string, fallback: T): T {
    try {
      const raw = localStorage.getItem(key);
      return raw ? (JSON.parse(raw) as T) : fallback;
    } catch {
      return fallback;
    }
  }

  private saveActive(j: ActiveJourney | null): void {
    this.activeJourney.set(j);
    if (j) localStorage.setItem(this.activeKey, JSON.stringify(j));
    else localStorage.removeItem(this.activeKey);
  }

  startJourney(params: {
    tripId: string;
    busNumber: string;
    busType: string;
    routeId: string;
    routeNameEn: string;
    routeNameHi?: string;
    boardingStopId: string;
    boardingStopName: string;
    destinationStopId: string;
    destinationStopName: string;
    alertStopsBefore?: number;
  }): ActiveJourney {
    const journey: ActiveJourney = {
      id: `jrny_${Date.now()}`,
      tripId: params.tripId,
      busNumber: params.busNumber,
      busType: params.busType || 'Electric AC',
      routeId: params.routeId,
      routeNameEn: params.routeNameEn,
      routeNameHi: params.routeNameHi,
      boardingStopId: params.boardingStopId,
      boardingStopName: params.boardingStopName,
      destinationStopId: params.destinationStopId,
      destinationStopName: params.destinationStopName,
      startedAt: new Date().toISOString(),
      alertStopsBefore: params.alertStopsBefore ?? 2,
      getOffAlertEnabled: true,
      getOffAlertTriggered: false,
    };
    this.saveActive(journey);
    return journey;
  }

  updateGetOffConfig(enabled: boolean, alertStopsBefore?: number): void {
    const cur = this.activeJourney();
    if (!cur) return;
    this.saveActive({
      ...cur,
      getOffAlertEnabled: enabled,
      alertStopsBefore: alertStopsBefore ?? cur.alertStopsBefore,
      getOffAlertTriggered: false,
    });
  }

  markGetOffTriggered(): void {
    const cur = this.activeJourney();
    if (!cur || cur.getOffAlertTriggered) return;
    this.saveActive({ ...cur, getOffAlertTriggered: true });
  }

  snoozeGetOffAlert(): void {
    const cur = this.activeJourney();
    if (!cur) return;
    this.saveActive({
      ...cur,
      alertStopsBefore: 1,
      getOffAlertTriggered: false,
    });
  }

  completeJourney(stopsCovered = 4): CompletedJourneySummary | null {
    const cur = this.activeJourney();
    if (!cur) return null;
    const endedAt = new Date().toISOString();
    const diffMin = Math.max(
      4,
      Math.round((new Date(endedAt).getTime() - new Date(cur.startedAt).getTime()) / 60000)
    );
    const summary: CompletedJourneySummary = {
      tripId: cur.tripId,
      busNumber: cur.busNumber,
      routeId: cur.routeId,
      routeNameEn: cur.routeNameEn,
      boardingStopName: cur.boardingStopName,
      destinationStopName: cur.destinationStopName,
      startedAt: cur.startedAt,
      endedAt,
      durationMin: diffMin,
      stopsCovered: Math.max(1, stopsCovered),
    };
    this.lastCompleted.set(summary);
    localStorage.setItem(this.completedKey, JSON.stringify(summary));
    this.saveActive(null);
    return summary;
  }

  cancelJourney(): void {
    this.saveActive(null);
  }
}
