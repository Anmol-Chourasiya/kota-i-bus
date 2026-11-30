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
  nextStop?: { stopId: string; nameEn: string; nameHi: string; etaMinutes: number; etaSec: number } | null;
}

export interface LiveTripSnapshot extends LiveBusSummary {
  originName: string;
  destinationName: string;
  driverName: string;
  lastPingAgeSec: number;
  lastPingAt: string;
  progressPct: number;
  finalArrivalMinutes: number;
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

export interface HomePayload {
  city: string;
  pocNotice: string;
  userCenter: { lat: number; lng: number };
  nearbyStops: KotaStop[];
  activeBuses: LiveBusSummary[];
  activeBusCount: number;
  alerts: ServiceAlert[];
}
