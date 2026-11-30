import { Injectable, signal } from '@angular/core';

@Injectable({ providedIn: 'root' })
export class LangService {
  readonly lang = signal<'en' | 'hi'>((localStorage.getItem('kota_lang') as 'en' | 'hi') || 'en');

  toggle(): void {
    const next = this.lang() === 'en' ? 'hi' : 'en';
    this.lang.set(next);
    localStorage.setItem('kota_lang', next);
  }

  t(en: string, hi: string): string {
    return this.lang() === 'hi' && hi ? hi : en;
  }
}
