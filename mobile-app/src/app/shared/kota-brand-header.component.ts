import { Component, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { LangService } from '../core/lang.service';

@Component({
  selector: 'app-kota-brand-header',
  standalone: true,
  imports: [CommonModule],
  styles: [`
    .kb-header {
      position: relative;
      background: #ffffff;
      padding: calc(12px + env(safe-area-inset-top, 0px)) 14px 10px;
      display: flex;
      justify-content: space-between;
      align-items: center;
      border-bottom: 1px solid #e6f0ec;
      overflow: hidden;
    }
    .brand-left {
      display: flex;
      align-items: center;
      gap: 10px;
      position: relative;
      z-index: 2;
    }
    .logo-tile {
      width: 40px;
      height: 40px;
      border-radius: 12px;
      background: linear-gradient(145deg, #0a8f68 0%, #056b4d 100%);
      display: flex;
      align-items: center;
      justify-content: center;
      box-shadow: 0 4px 10px rgba(5, 107, 77, 0.25);
      flex-shrink: 0;
    }
    .brand-name {
      font-size: 17px;
      font-weight: 800;
      color: #0f172a;
      line-height: 1.15;
      letter-spacing: -0.02em;
    }
    .brand-sub {
      font-size: 12px;
      font-weight: 600;
      color: #475569;
      margin-top: 1px;
    }
    .heritage-art {
      position: absolute;
      right: 0;
      bottom: 0;
      width: 158px;
      height: 60px;
      pointer-events: none;
      z-index: 1;
    }
    .lang-toggle {
      position: relative;
      z-index: 3;
      background: rgba(255, 255, 255, 0.92);
      border: 1px solid #cbd5e1;
      color: #056b4d;
      border-radius: 999px;
      padding: 4px 9px;
      font-size: 10px;
      font-weight: 800;
      cursor: pointer;
      box-shadow: 0 2px 6px rgba(0, 0, 0, 0.08);
    }
  `],
  template: `
    <header class="kb-header">
      <div class="brand-left">
        <div class="logo-tile">
          <svg width="24" height="24" viewBox="0 0 24 24" fill="none">
            <rect x="4" y="3" width="16" height="14" rx="3.5" fill="#ffffff"/>
            <rect x="6.5" y="6" width="11" height="5.5" rx="1.2" fill="#057a55"/>
            <circle cx="8" cy="14.2" r="1.3" fill="#057a55"/>
            <circle cx="16" cy="14.2" r="1.3" fill="#057a55"/>
            <path d="M7 17.5V20M17 17.5V20" stroke="#ffffff" stroke-width="2" stroke-linecap="round"/>
          </svg>
        </div>
        <div>
          <div class="brand-name">{{ lang.t('Kota Live Bus Tracker', 'कोटा लाइव बस ट्रैकर') }}</div>
          <div class="brand-sub">{{ lang.t('Kota, Rajasthan', 'कोटा, राजस्थान') }}</div>
        </div>
      </div>

      <button class="lang-toggle" (click)="lang.toggle()">
        {{ lang.lang() === 'en' ? 'हिंदी' : 'EN' }}
      </button>

      <!-- Custom Kota Heritage Chhatri & Pavilion Skyline Illustration -->
      <svg class="heritage-art" viewBox="0 0 200 72" fill="none" xmlns="http://www.w3.org/2000/svg">
        <path d="M0 72C42 66 74 52 114 48C145 45 174 44 200 46V72H0Z" fill="#FEF3C7" fill-opacity="0.75"/>
        <!-- Distant domes -->
        <path d="M72 60V50C72 44 79 41 84 41C89 41 96 44 96 50V60H72Z" fill="#FDE68A"/>
        <path d="M84 35L86 41H82L84 35Z" fill="#D97706"/>
        <rect x="64" y="54" width="44" height="18" fill="#FCD34D" fill-opacity="0.55"/>
        <!-- Iconic Kota Chhatri Pavilion -->
        <path d="M126 30C126 20 137 14 148 14C159 14 170 20 170 30H126Z" fill="#EA8A1A"/>
        <path d="M148 6L151 14H145L148 6Z" fill="#B45309"/>
        <rect x="122" y="29" width="52" height="4" rx="2" fill="#D97706"/>
        <rect x="129" y="33" width="4" height="22" fill="#F59E0B"/>
        <rect x="140" y="33" width="4" height="22" fill="#F59E0B"/>
        <rect x="152" y="33" width="4" height="22" fill="#F59E0B"/>
        <rect x="163" y="33" width="4" height="22" fill="#F59E0B"/>
        <path d="M133 40C135 35 138 35 140 40M144 40C147 34 149 34 152 40M156 40C158 35 161 35 163 40" stroke="#B45309" stroke-width="1.5"/>
        <rect x="118" y="55" width="60" height="17" fill="#FBBF24" fill-opacity="0.8"/>
        <!-- Lush Kota green trees -->
        <circle cx="114" cy="63" r="10" fill="#10B981" fill-opacity="0.7"/>
        <circle cx="182" cy="56" r="13" fill="#059669" fill-opacity="0.85"/>
        <circle cx="195" cy="64" r="12" fill="#047857" fill-opacity="0.9"/>
        <circle cx="101" cy="67" r="8" fill="#34D399" fill-opacity="0.65"/>
      </svg>
    </header>
  `,
})
export class KotaBrandHeaderComponent {
  lang = inject(LangService);
}
