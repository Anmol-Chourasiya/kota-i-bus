import { bootstrapApplication } from '@angular/platform-browser';
import { provideRouter, withComponentInputBinding } from '@angular/router';
import { provideHttpClient } from '@angular/common/http';
import { provideIonicAngular } from '@ionic/angular/standalone';
import { Capacitor } from '@capacitor/core';
import { CapacitorUpdater } from '@capgo/capacitor-updater';
import { AppComponent } from './app/app.component';
import { routes } from './app/app.routes';

// Notify CapacitorUpdater immediately on boot so successful OTA bundles never roll back.
if (Capacitor.isNativePlatform()) {
  CapacitorUpdater.notifyAppReady().catch(() => {});
}

bootstrapApplication(AppComponent, {
  providers: [
    provideIonicAngular({ mode: 'md' }),
    provideHttpClient(),
    provideRouter(routes, withComponentInputBinding()),
  ],
}).catch((err) => console.error(err));
