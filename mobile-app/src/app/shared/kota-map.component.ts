import {
  Component,
  Input,
  Output,
  EventEmitter,
  AfterViewInit,
  OnChanges,
  OnDestroy,
  ElementRef,
  ViewChild,
  inject,
  signal,
} from '@angular/core';
import { CommonModule } from '@angular/common';
import * as L from 'leaflet';
import { GoogleMapsService } from '../core/google-maps.service';
import { VehicleState } from '../core/models';

export interface MapBusPin {
  tripId: string;
  busId?: string;
  busNumber: string;
  lat: number;
  lng: number;
  subtitle: string;       // e.g., "8 min", "Live", "Idle", "Chg 72%", "Offline"
  highlight?: boolean;    // Amber orange highlight (Bus 101) vs state color
  color?: string;
  vehicleState?: VehicleState;
}

export interface MapStopPin {
  stopId: string;
  name: string;
  lat: number;
  lng: number;
  isDestination?: boolean;
  isMajor?: boolean;
  isCurrent?: boolean;
}

const GOOGLE_CLEAN_TRANSIT_STYLE = [
  { featureType: 'poi.business', stylers: [{ visibility: 'off' }] },
  { featureType: 'water', elementType: 'geometry', stylers: [{ color: '#bae6fd' }] },
  { featureType: 'landscape.natural', elementType: 'geometry', stylers: [{ color: '#eef7f1' }] },
  { featureType: 'road.highway', elementType: 'geometry', stylers: [{ color: '#fde68a' }] },
  { featureType: 'road.arterial', elementType: 'geometry', stylers: [{ color: '#ffffff' }] },
];

@Component({
  selector: 'app-kota-map',
  standalone: true,
  imports: [CommonModule],
  styles: [`
    .map-shell {
      position: relative;
      width: 100%;
      border-radius: 16px;
      overflow: hidden;
      border: 1px solid #dbe7e3;
      background: #e6f2ed;
      box-shadow: 0 4px 14px rgba(15, 23, 42, 0.06);
    }
    .map-shell.flat {
      border-radius: 0;
      border: none;
      box-shadow: none;
    }
    .map-canvas {
      width: 100%;
      height: 100%;
    }
    .recenter-btn {
      position: absolute;
      right: 10px;
      bottom: 10px;
      z-index: 500;
      width: 44px;
      height: 44px;
      border-radius: 50%;
      background: #ffffff;
      border: 1px solid #d1e3dd;
      box-shadow: 0 4px 12px rgba(15, 23, 42, 0.16);
      display: flex;
      align-items: center;
      justify-content: center;
      cursor: pointer;
      color: #007554;
    }
    .provider-chip {
      position: absolute;
      left: 8px;
      bottom: 8px;
      z-index: 450;
      background: rgba(255, 255, 255, 0.90);
      border: 1px solid #dbe7e3;
      border-radius: 999px;
      padding: 2px 8px;
      font-size: 9px;
      font-weight: 700;
      color: #475569;
    }
  `],
  template: `
    <div class="map-shell" [class.flat]="flat" [style.height]="heightCss || (height + 'px')">
      <div #canvas class="map-canvas"></div>
      <span class="provider-chip" *ngIf="mode() === 'google'">Google Maps Live</span>
      <button type="button" class="recenter-btn pressable" (click)="recenter()" aria-label="Recenter map on Kota route">
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" aria-hidden="true">
          <circle cx="12" cy="12" r="4"/>
          <path d="M12 2v3M12 19v3M2 12h3M19 12h3"/>
        </svg>
      </button>
    </div>
  `,
})
export class KotaMapComponent implements AfterViewInit, OnChanges, OnDestroy {
  @ViewChild('canvas') canvasEl!: ElementRef<HTMLDivElement>;

  @Input() height = 225;
  @Input() heightCss = '';
  @Input() flat = false;
  @Input() centerLat = 25.174;
  @Input() centerLng = 75.854;
  @Input() zoom = 12;
  @Input() userLocation?: { lat: number; lng: number } | null;
  @Input() polylines: Array<{ coords: [number, number][]; color?: string }> = [];
  @Input() stops: MapStopPin[] = [];
  @Input() buses: MapBusPin[] = [];
  @Input() fitPolyline = false;

  @Output() busClick = new EventEmitter<string>();
  @Output() stopClick = new EventEmitter<string>();

  private gmaps = inject(GoogleMapsService);
  mode = signal<'google' | 'fallback'>('fallback');

  // Fallback Leaflet refs
  private lMap?: L.Map;
  private lRouteLayer?: L.LayerGroup;
  private lStopLayer?: L.LayerGroup;
  private lBusMarkers = new Map<string, L.Marker>();
  private lUserMarker?: L.Marker;

  // Google Maps refs
  private gMap?: any;
  private gPolylines: any[] = [];
  private gStopOverlays: any[] = [];
  private gBusOverlays = new Map<string, any>();
  private gUserOverlay?: any;

  private fitted = false;
  private ready = false;

  async ngAfterViewInit(): Promise<void> {
    const hasGoogle = await this.gmaps.load();
    this.mode.set(hasGoogle ? 'google' : 'fallback');
    if (hasGoogle) {
      this.initGoogleMap();
    } else {
      this.initLeafletMap();
    }
    this.ready = true;
    this.syncAll();
    setTimeout(() => this.lMap?.invalidateSize(), 180);
  }

  ngOnChanges(): void {
    if (this.ready) {
      this.syncAll();
    }
  }

  ngOnDestroy(): void {
    this.lMap?.remove();
    this.clearGoogleOverlays();
  }

  recenter(): void {
    if (this.buses.length === 1 && this.buses[0].lat) {
      const b = this.buses[0];
      if (this.gMap) {
        this.gMap.panTo({ lat: b.lat, lng: b.lng });
        this.gMap.setZoom(14);
      } else if (this.lMap) {
        this.lMap.setView([b.lat, b.lng], 14, { animate: true });
      }
      return;
    }
    const lat = this.userLocation?.lat || this.centerLat;
    const lng = this.userLocation?.lng || this.centerLng;
    if (this.gMap) {
      this.gMap.panTo({ lat, lng });
      this.gMap.setZoom(this.zoom);
    } else if (this.lMap) {
      this.lMap.setView([lat, lng], this.zoom, { animate: true });
    }
  }

  private getStateVisual(bus: MapBusPin): { ring: string; cls: string; subColor: string; dotIcon: string; bubbleIcon: string } {
    const st = bus.vehicleState || 'MOVING';
    if (st === 'CHARGING') {
      const ring = '#0284c7';
      const boltSmall = `<svg width="14" height="14" viewBox="0 0 24 24" fill="${ring}" aria-hidden="true"><path d="M13 2L4 14h7l-1 8 10-12h-7l0-8z"/></svg>`;
      const boltDot = `<svg width="13" height="13" viewBox="0 0 24 24" fill="#ffffff" aria-hidden="true"><path d="M13 2L4 14h7l-1 8 10-12h-7l0-8z"/></svg>`;
      return { ring, cls: 'charging', subColor: '#0369a1', dotIcon: boltDot, bubbleIcon: boltSmall };
    }
    if (st === 'IDLE') {
      const ring = '#d97706';
      const pauseSmall = `<svg width="14" height="14" viewBox="0 0 24 24" fill="${ring}" aria-hidden="true"><rect x="6" y="4" width="4" height="16" rx="1.5"/><rect x="14" y="4" width="4" height="16" rx="1.5"/></svg>`;
      const pauseDot = `<svg width="12" height="12" viewBox="0 0 24 24" fill="#ffffff" aria-hidden="true"><rect x="6" y="4" width="4" height="16" rx="1.5"/><rect x="14" y="4" width="4" height="16" rx="1.5"/></svg>`;
      return { ring, cls: 'idle', subColor: '#92400e', dotIcon: pauseDot, bubbleIcon: pauseSmall };
    }
    if (st === 'OFFLINE') {
      const ring = '#64748b';
      const offSmall = `<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="${ring}" stroke-width="2.4" stroke-linecap="round" aria-hidden="true"><circle cx="12" cy="12" r="8"/><path d="M7 7l10 10"/></svg>`;
      const offDot = `<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="#ffffff" stroke-width="2.5" stroke-linecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg>`;
      return { ring, cls: 'offline', subColor: '#475569', dotIcon: offDot, bubbleIcon: offSmall };
    }
    const isOrange = Boolean(bus.highlight);
    const ring = isOrange ? '#ea8a1a' : '#007554';
    const subColor = bus.subtitle.toLowerCase() === 'live' ? '#007554' : '#334155';
    const busSvgSmall = `<svg width="14" height="14" viewBox="0 0 24 24" fill="${ring}" aria-hidden="true"><rect x="4" y="3" width="16" height="14" rx="3"/><rect x="6.5" y="6" width="11" height="5" rx="1" fill="#fff"/><circle cx="8" cy="14" r="1.3" fill="#fff"/><circle cx="16" cy="14" r="1.3" fill="#fff"/></svg>`;
    const busSvgDot = `<svg width="14" height="14" viewBox="0 0 24 24" fill="#ffffff" aria-hidden="true"><rect x="4" y="3" width="16" height="14" rx="3"/><rect x="6.5" y="6" width="11" height="5" rx="1" fill="${ring}"/><circle cx="8" cy="14" r="1.3" fill="${ring}"/><circle cx="16" cy="14" r="1.3" fill="${ring}"/></svg>`;
    return { ring, cls: isOrange ? 'orange' : 'green', subColor, dotIcon: busSvgDot, bubbleIcon: busSvgSmall };
  }

  private buildBusBubbleHtml(bus: MapBusPin): string {
    const v = this.getStateVisual(bus);
    return `
      <div class="mock-bus-wrap">
        <div class="mock-bubble ${v.cls}">
          <span class="mock-b-ico">${v.bubbleIcon}</span>
          <span class="mock-b-txt">
            <strong>Bus ${bus.busNumber}</strong>
            <small style="color:${v.subColor}">${bus.subtitle}</small>
          </span>
        </div>
        <div class="mock-bus-dot" style="background:${v.ring}">${v.dotIcon}</div>
      </div>
    `;
  }

  private buildDestPinHtml(): string {
    return `<div class="mock-dest-pin" aria-hidden="true"><svg width="24" height="28" viewBox="0 0 24 28" fill="none"><path d="M12 0C5.4 0 0 5.3 0 11.9C0 20.3 12 28 12 28C12 28 24 20.3 24 11.9C24 5.3 18.6 0 12 0Z" fill="#DC2626"/><circle cx="12" cy="11.5" r="4.5" fill="#FFFFFF"/></svg></div>`;
  }

  private pinKey(b: MapBusPin): string {
    return b.tripId || b.busId || `${b.busNumber}_${b.lat}_${b.lng}`;
  }

  private initGoogleMap(): void {
    const gm = window.google.maps;
    this.gMap = new gm.Map(this.canvasEl.nativeElement, {
      center: { lat: this.centerLat, lng: this.centerLng },
      zoom: this.zoom,
      disableDefaultUI: true,
      gestureHandling: 'greedy',
      styles: GOOGLE_CLEAN_TRANSIT_STYLE,
    });
  }

  private createGoogleHtmlOverlay(lat: number, lng: number, html: string, onClick?: () => void, zIndex = 100): any {
    const gm = window.google.maps;
    class HtmlPin extends gm.OverlayView {
      private div?: HTMLDivElement;
      private pos = new gm.LatLng(lat, lng);

      onAdd() {
        this.div = document.createElement('div');
        this.div.style.position = 'absolute';
        this.div.style.cursor = onClick ? 'pointer' : 'default';
        this.div.style.zIndex = String(zIndex);
        this.div.innerHTML = html;
        if (onClick) {
          this.div.addEventListener('click', (e) => {
            e.stopPropagation();
            onClick();
          });
        }
        this.getPanes().overlayMouseTarget.appendChild(this.div);
      }

      draw() {
        if (!this.div) return;
        const proj = this.getProjection();
        if (!proj) return;
        const pt = proj.fromLatLngToDivPixel(this.pos);
        if (pt) {
          this.div.style.left = `${pt.x}px`;
          this.div.style.top = `${pt.y}px`;
          this.div.style.transform = 'translate(-50%, -88%)';
        }
      }

      onRemove() {
        if (this.div?.parentNode) this.div.parentNode.removeChild(this.div);
        this.div = undefined;
      }

      updatePosition(newLat: number, newLng: number, newHtml?: string) {
        this.pos = new gm.LatLng(newLat, newLng);
        if (newHtml && this.div) this.div.innerHTML = newHtml;
        this.draw();
      }
    }

    const overlay = new HtmlPin();
    overlay.setMap(this.gMap);
    return overlay;
  }

  private clearGoogleOverlays(): void {
    this.gPolylines.forEach((p) => p.setMap(null));
    this.gPolylines = [];
    this.gStopOverlays.forEach((o) => o.setMap(null));
    this.gStopOverlays = [];
    this.gBusOverlays.forEach((o) => o.setMap(null));
    this.gBusOverlays.clear();
    if (this.gUserOverlay) {
      this.gUserOverlay.setMap(null);
      this.gUserOverlay = undefined;
    }
  }

  private initLeafletMap(): void {
    this.lMap = L.map(this.canvasEl.nativeElement, {
      center: [this.centerLat, this.centerLng],
      zoom: this.zoom,
      zoomControl: false,
    });
    L.tileLayer('https://{s}.basemaps.cartocdn.com/rastertiles/voyager/{z}/{x}/{y}{r}.png', {
      attribution: '© OSM © CARTO',
      maxZoom: 19,
    }).addTo(this.lMap);
    this.lRouteLayer = L.layerGroup().addTo(this.lMap);
    this.lStopLayer = L.layerGroup().addTo(this.lMap);
  }

  private syncAll(): void {
    if (this.mode() === 'google') this.syncGoogle();
    else this.syncLeaflet();
  }

  private syncGoogle(): void {
    if (!this.gMap) return;
    const gm = window.google.maps;

    this.gPolylines.forEach((p) => p.setMap(null));
    this.gPolylines = [];
    const bounds = new gm.LatLngBounds();

    for (const pl of this.polylines) {
      const path = pl.coords.map(([lat, lng]) => {
        bounds.extend({ lat, lng });
        return { lat, lng };
      });
      const line = new gm.Polyline({
        path,
        geodesic: true,
        strokeColor: pl.color || '#009e73',
        strokeOpacity: 0.92,
        strokeWeight: 5,
        map: this.gMap,
      });
      this.gPolylines.push(line);
    }

    if (this.fitPolyline && !this.fitted && this.polylines.length > 0) {
      this.fitted = true;
      this.gMap.fitBounds(bounds, 34);
    }

    this.gStopOverlays.forEach((o) => o.setMap(null));
    this.gStopOverlays = [];
    for (const s of this.stops) {
      const html = s.isDestination
        ? this.buildDestPinHtml()
        : `<div class="mock-stop-dot ${s.isCurrent ? 'current' : ''}"></div>`;
      const ov = this.createGoogleHtmlOverlay(s.lat, s.lng, html, () => this.stopClick.emit(s.stopId), 200);
      this.gStopOverlays.push(ov);
    }

    if (this.userLocation) {
      if (this.gUserOverlay) {
        this.gUserOverlay.updatePosition(this.userLocation.lat, this.userLocation.lng);
      } else {
        this.gUserOverlay = this.createGoogleHtmlOverlay(
          this.userLocation.lat,
          this.userLocation.lng,
          `<div class="kb-user-dot"></div>`,
          undefined,
          250
        );
      }
    }

    const activeIds = new Set(this.buses.map((b) => this.pinKey(b)));
    for (const [id, ov] of this.gBusOverlays.entries()) {
      if (!activeIds.has(id)) {
        ov.setMap(null);
        this.gBusOverlays.delete(id);
      }
    }
    for (const b of this.buses) {
      if (!b.lat || !b.lng) continue;
      const key = this.pinKey(b);
      const html = this.buildBusBubbleHtml(b);
      const existing = this.gBusOverlays.get(key);
      if (existing) {
        existing.updatePosition(b.lat, b.lng, html);
      } else {
        const ov = this.createGoogleHtmlOverlay(
          b.lat,
          b.lng,
          html,
          () => this.busClick.emit(b.tripId || b.busId || b.busNumber),
          b.highlight ? 600 : 400
        );
        this.gBusOverlays.set(key, ov);
      }
    }
  }

  private syncLeaflet(): void {
    if (!this.lMap || !this.lRouteLayer || !this.lStopLayer) return;

    this.lRouteLayer.clearLayers();
    let fitLine: L.Polyline | null = null;
    for (const pl of this.polylines) {
      const line = L.polyline(pl.coords, {
        color: pl.color || '#009e73',
        weight: 5,
        opacity: 0.9,
      }).addTo(this.lRouteLayer);
      fitLine = line;
    }
    if (this.fitPolyline && !this.fitted && fitLine) {
      this.fitted = true;
      this.lMap.fitBounds(fitLine.getBounds(), { padding: [30, 30] });
    }

    this.lStopLayer.clearLayers();
    for (const s of this.stops) {
      const html = s.isDestination
        ? this.buildDestPinHtml()
        : `<div class="mock-stop-dot ${s.isCurrent ? 'current' : ''}"></div>`;
      const icon = L.divIcon({
        className: '',
        html,
        iconSize: s.isDestination ? [24, 24] : [14, 14],
        iconAnchor: s.isDestination ? [12, 22] : [7, 7],
      });
      L.marker([s.lat, s.lng], { icon })
        .bindTooltip(s.name, { direction: 'top', offset: [0, -8] })
        .on('click', () => this.stopClick.emit(s.stopId))
        .addTo(this.lStopLayer);
    }

    if (this.userLocation) {
      if (this.lUserMarker) {
        this.lUserMarker.setLatLng([this.userLocation.lat, this.userLocation.lng]);
      } else {
        const icon = L.divIcon({ className: '', html: `<div class="kb-user-dot"></div>`, iconSize: [16, 16], iconAnchor: [8, 8] });
        this.lUserMarker = L.marker([this.userLocation.lat, this.userLocation.lng], { icon }).addTo(this.lMap);
      }
    }

    const activeIds = new Set(this.buses.map((b) => this.pinKey(b)));
    for (const [id, m] of this.lBusMarkers.entries()) {
      if (!activeIds.has(id)) {
        m.remove();
        this.lBusMarkers.delete(id);
      }
    }
    for (const b of this.buses) {
      if (!b.lat || !b.lng) continue;
      const key = this.pinKey(b);
      const html = this.buildBusBubbleHtml(b);
      const existing = this.lBusMarkers.get(key);
      const icon = L.divIcon({ className: '', html, iconSize: [112, 68], iconAnchor: [56, 58] });
      if (existing) {
        existing.setLatLng([b.lat, b.lng]);
        existing.setIcon(icon);
      } else {
        const m = L.marker([b.lat, b.lng], { icon, zIndexOffset: b.highlight ? 1000 : 700 })
          .on('click', () => this.busClick.emit(b.tripId || b.busId || b.busNumber))
          .addTo(this.lMap);
        this.lBusMarkers.set(key, m);
      }
    }
  }
}
