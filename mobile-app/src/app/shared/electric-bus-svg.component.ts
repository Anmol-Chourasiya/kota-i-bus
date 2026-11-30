import { Component } from '@angular/core';

@Component({
  selector: 'app-electric-bus-svg',
  standalone: true,
  template: `
    <svg width="92" height="54" viewBox="0 0 120 70" fill="none" xmlns="http://www.w3.org/2000/svg">
      <!-- Ground shadow -->
      <ellipse cx="60" cy="63" rx="50" ry="4.5" fill="#CBD5E1" fill-opacity="0.75"/>
      <!-- Bus body (perspective 3/4 view matching Kota Electric Bus) -->
      <path d="M10 24C10 17 15 13 22 12L86 8C95 8 103 11 107 18L113 36C114 40 113 49 108 52L96 55H18C12 55 10 51 10 46V24Z" fill="#F8FAFC" stroke="#1E293B" stroke-width="1.8"/>
      <!-- Eco green lower stripe -->
      <path d="M10 43H112L108 52L96 55H18C13 55 10 51 10 46V43Z" fill="#059669"/>
      <!-- Roof AC pod -->
      <rect x="34" y="6" width="38" height="6" rx="3" fill="#E2E8F0" stroke="#64748B" stroke-width="1.2"/>
      <!-- Side tinted windows -->
      <path d="M16 20L76 16V37H16V20Z" fill="#1E293B"/>
      <path d="M29 19V37M44 18V37M59 17V37" stroke="#475569" stroke-width="1.5"/>
      <!-- Front windshield -->
      <path d="M80 15.5L101 15C105 15 108 18 109 23L111 35H80V15.5Z" fill="#334155"/>
      <path d="M84 18L102 18L106 32H84V18Z" fill="#64748B" fill-opacity="0.35"/>
      <!-- Electric bolt badge on side -->
      <circle cx="52" cy="48" r="6" fill="#FFFFFF"/>
      <path d="M53 43.5L49.5 48.5H52.5L51.2 52.5L55 47.2H52L53 43.5Z" fill="#059669"/>
      <!-- Headlights & front grille -->
      <rect x="85" y="42" width="22" height="5" rx="2" fill="#0F172A"/>
      <circle cx="88" cy="44.5" r="2" fill="#FEF08A"/>
      <circle cx="104" cy="44.5" r="2" fill="#FEF08A"/>
      <!-- Wheels -->
      <circle cx="30" cy="54" r="8.5" fill="#0F172A"/>
      <circle cx="30" cy="54" r="4" fill="#94A3B8"/>
      <circle cx="77" cy="54" r="8.5" fill="#0F172A"/>
      <circle cx="77" cy="54" r="4" fill="#94A3B8"/>
    </svg>
  `,
})
export class ElectricBusSvgComponent {}
