import { Capacitor } from '@capacitor/core';

export const DEFAULT_CLOUD_API_URL = 'https://kota-live-bus-tracker.onrender.com';

export function getApiBaseUrl(): string {
  const override = localStorage.getItem('kota_api_base');
  if (override && override.trim()) {
    return override.trim().replace(/\/$/, '');
  }
  return Capacitor.isNativePlatform() ? DEFAULT_CLOUD_API_URL : '';
}
