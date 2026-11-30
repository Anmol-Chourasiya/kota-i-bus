import { Injectable, signal } from '@angular/core';

@Injectable({ providedIn: 'root' })
export class LangService {
  readonly lang = signal<'en' | 'hi'>((localStorage.getItem('kota_lang') as 'en' | 'hi') || 'en');

  setLang(next: 'en' | 'hi'): void {
    this.lang.set(next);
    localStorage.setItem('kota_lang', next);
  }

  toggle(): void {
    const next = this.lang() === 'en' ? 'hi' : 'en';
    this.setLang(next);
  }

  t(en: string, hi: string): string {
    return this.lang() === 'hi' && hi ? hi : en;
  }
}
