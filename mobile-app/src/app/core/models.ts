export type VehicleState = 'MOVING' | 'IDLE' | 'CHARGING' | 'OFFLINE';

export interface KotaStop {
  id: string;
  code: string;
  name_en: string;
  name_hi: string;
  aliases: string;
  area: string;
  lat: number;
  lng: number;
  is_major_hub: number;
  distanceM?: number;
  walkMin?: number;
  servingRoutes?: Array<{ id: string; bus_number: string; code: string; name_en: string; color: string }>;
  incomingBuses?: Array<{
    tripId: string;
    busNumber: string;
    routeId: string;
    routeNameEn: string;
    routeColor: string;
    etaMinutes: number;
    freshness: string;
    occupancy: string;
  }>;
}

export interface TimelineStop {
  stopId: string;
  code: string;
  nameEn: string;
  nameHi: string;
  area: string;
  lat: number;
  lng: number;
  sequence: number;
  distanceFromStartM: number;
  status: 'DEPARTED' | 'AT_STOP' | 'UPCOMING';
  actualTime: string | null;
  etaSec: number;
  etaMinutes: number;
  expectedArrivalIso: string | null;
}

export interface LiveBusSummary {
  tripId: string;
  busId: string;
  busNumber: string;
  regNo?: string;
  busType: string;
  batteryPct?: number;
  vehicleState?: VehicleState;
  depotName?: string;
  routeId: string;
  routeCode: string;
  routeNameEn: string;
  routeNameHi?: string;
  routeColor: string;
  lat: number;
  lng: number;
  bearing: number;
  speedKmh: number;
  freshness: 'LIVE' | 'LAGGING' | 'STALE' | 'OFFLINE' | 'MANUAL';
  status?: string;
  busStatusLabel: string;
  occupancy: 'LOW' | 'MODERATE' | 'HIGH';
  delayMinutes: number;
  currentLocationLabel: string;
  lastUpdatedAt?: string;
  nextStop?: { stopId: string; nameEn: string; nameHi: string; etaMinutes: number; etaSec: number } | null;
}

export interface FleetBus {
  tripId: string | null;
  busId: string;
  busNumber: string;
  regNo: string;
  busType: string;
  capacity: number;
  batteryPct: number;
  vehicleState: VehicleState;
  routeId: string | null;
  routeCode: string;
  routeNameEn: string;
  routeNameHi?: string;
  routeColor: string;
  lat: number;
  lng: number;
  bearing: number;
  speedKmh: number;
  freshness: string;
  status: string;
  busStatusLabel: string;
  occupancy: 'LOW' | 'MODERATE' | 'HIGH';
  delayMinutes: number;
  currentLocationLabel: string;
  depotName?: string;
  lastUpdatedAt: string;
  driverName?: string;
  isLiveTrip: boolean;
  progressPct?: number;
  nextStop?: { stopId: string; nameEn: string; nameHi: string; etaMinutes: number; etaSec: number } | null;
}

export interface FleetCounts {
  total: number;
  moving: number;
  idle: number;
  charging: number;
  offline: number;
}

export interface FleetOverview {
  fleetBuses: FleetBus[];
  fleetCounts: FleetCounts;
  updatedAt: string;
}

export interface LiveTripSnapshot extends LiveBusSummary {
  originName: string;
  destinationName: string;
  driverName: string;
  lastPingAgeSec: number;
  lastPingAt: string;
  progressPct: number;
  finalArrivalMinutes: number;
  firstBus?: string;
  lastBus?: string;
  frequencyMin?: number;
  avgDurationMin?: number;
  incidentType: string | null;
  manualOverrideNote: string | null;
  pairRouteId: string | null;
  polyline: [number, number][];
  timeline: TimelineStop[];
  siblingBuses?: Array<{
    tripId: string;
    busNumber: string;
    regNo: string;
    nextStopName: string;
    nextStopEtaMin: number;
    freshness: string;
  }>;
}

export interface ServiceAlert {
  id: string;
  scope: string;
  route_id: string | null;
  severity: 'INFO' | 'WARNING' | 'CRITICAL';
  title_en: string;
  title_hi: string;
  message_en: string;
  message_hi: string;
  created_at: string;
}

export interface NotificationItem {
  id: string;
  category: 'ARRIVAL' | 'DELAY' | 'DIVERSION' | 'SERVICE';
  severity: 'INFO' | 'WARNING' | 'CRITICAL';
  titleEn: string;
  titleHi: string;
  messageEn: string;
  messageHi: string;
  tripId: string | null;
  routeId: string | null;
  createdAt: string;
}

export interface RouteSummary {
  id: string;
  code: string;
  bus_number: string;
  direction: 'UP' | 'DOWN';
  pair_route_id?: string | null;
  name_en: string;
  name_hi: string;
  origin_stop_id: string;
  dest_stop_id: string;
  avg_duration_min: number;
  frequency_min: number;
  first_bus: string;
  last_bus: string;
  color: string;
  polyline: [number, number][];
  activeTrips: Array<{
    tripId: string;
    busNumber: string;
    freshness: string;
    nextStop?: { stopId: string; nameEn: string; nameHi: string; etaMinutes: number } | null;
    occupancy: string;
  }>;
}

export interface RouteTimetable {
  route: {
    id: string;
    code: string;
    busNumber: string;
    direction: string;
    pairRouteId: string | null;
    nameEn: string;
    nameHi: string;
    color: string;
    firstBus: string;
    lastBus: string;
    firstBus24: string;
    lastBus24: string;
    frequencyMin: number;
    avgDurationMin: number;
    totalTripsPerDay: number;
  };
  nextDeparture: {
    minutesFromMidnight: number;
    time24: string;
    time12: string;
    period: 'MORNING' | 'AFTERNOON' | 'EVENING';
    isPast: boolean;
    isNext: boolean;
  } | null;
  departures: Array<{
    minutesFromMidnight: number;
    time24: string;
    time12: string;
    period: 'MORNING' | 'AFTERNOON' | 'EVENING';
    isPast: boolean;
    isNext: boolean;
  }>;
  stopTimetable: Array<{
    stopId: string;
    code: string;
    nameEn: string;
    nameHi: string;
    area: string;
    sequence: number;
    offsetMin: number;
    firstBusAtStop: string;
    lastBusAtStop: string;
    nextTimes: string[];
  }>;
}

export interface ActiveJourney {
  id: string;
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
  startedAt: string;
  alertStopsBefore: number;
  getOffAlertEnabled: boolean;
  getOffAlertTriggered: boolean;
}

export interface CompletedJourneySummary {
  tripId: string;
  busNumber: string;
  routeId: string;
  routeNameEn: string;
  boardingStopName: string;
  destinationStopName: string;
  startedAt: string;
  endedAt: string;
  durationMin: number;
  stopsCovered: number;
}

export interface HomePayload {
  city: string;
  pocNotice: string;
  userCenter: { lat: number; lng: number };
  nearbyStops: KotaStop[];
  activeBuses: LiveBusSummary[];
  activeBusCount: number;
  fleetBuses?: FleetBus[];
  fleetCounts?: FleetCounts;
  alerts: ServiceAlert[];
}
