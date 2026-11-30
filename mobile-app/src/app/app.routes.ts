import { Routes } from '@angular/router';

export const routes: Routes = [
  // Group A — Opening Flow
  {
    path: '',
    redirectTo: 'splash',
    pathMatch: 'full',
  },
  {
    path: 'splash',
    loadComponent: () => import('./pages/splash/splash.page').then((m) => m.SplashPage),
  },
  {
    path: 'language',
    loadComponent: () => import('./pages/language/language.page').then((m) => m.LanguagePage),
  },
  {
    path: 'onboarding',
    loadComponent: () => import('./pages/onboarding/onboarding.page').then((m) => m.OnboardingPage),
  },
  {
    path: 'permissions',
    loadComponent: () => import('./pages/permissions/permissions.page').then((m) => m.PermissionsPage),
  },

  // Bottom Navigation Tabs (Home, Journey Planner/Search, Favourites, Notifications, Profile & Settings)
  {
    path: 'tabs',
    loadComponent: () => import('./pages/tabs/tabs.page').then((m) => m.TabsPage),
    children: [
      {
        path: 'home',
        loadComponent: () => import('./pages/home/home.page').then((m) => m.HomePage),
      },
      {
        path: 'search',
        loadComponent: () => import('./pages/search/search.page').then((m) => m.SearchPage),
      },
      {
        path: 'favorites',
        loadComponent: () => import('./pages/favorites/favorites.page').then((m) => m.FavoritesPage),
      },
      {
        path: 'notifications',
        loadComponent: () => import('./pages/notifications/notifications.page').then((m) => m.NotificationsPage),
      },
      {
        path: 'profile',
        loadComponent: () => import('./pages/profile/profile.page').then((m) => m.ProfilePage),
      },
      {
        path: '',
        redirectTo: 'home',
        pathMatch: 'full',
      },
    ],
  },

  // Group B — Bus Search & Discovery
  {
    path: 'available-buses',
    loadComponent: () => import('./pages/available-buses/available-buses.page').then((m) => m.AvailableBusesPage),
  },
  {
    path: 'nearby-stops',
    loadComponent: () => import('./pages/nearby-stops/nearby-stops.page').then((m) => m.NearbyStopsPage),
  },
  {
    path: 'routes',
    loadComponent: () => import('./pages/routes/routes.page').then((m) => m.RoutesPage),
  },

  // Group C — Bus Details, Live Fleet Map, Live Tracking, Complete Route & Stops, Stop Board, Timetable
  {
    path: 'bus/:tripId',
    loadComponent: () => import('./pages/bus-details/bus-details.page').then((m) => m.BusDetailsPage),
  },
  {
    path: 'live-map',
    loadComponent: () => import('./pages/fleet-map/fleet-map.page').then((m) => m.FleetMapPage),
  },
  {
    path: 'track/:tripId',
    loadComponent: () => import('./pages/track/track.page').then((m) => m.TrackPage),
  },
  {
    path: 'route-stops/route/:routeId',
    loadComponent: () => import('./pages/route-stops/route-stops.page').then((m) => m.RouteStopsPage),
  },
  {
    path: 'route-stops/:tripId',
    loadComponent: () => import('./pages/route-stops/route-stops.page').then((m) => m.RouteStopsPage),
  },
  {
    path: 'stop/:stopId',
    loadComponent: () => import('./pages/stop-board/stop-board.page').then((m) => m.StopBoardPage),
  },
  {
    path: 'timetable/:routeId',
    loadComponent: () => import('./pages/timetable/timetable.page').then((m) => m.TimetablePage),
  },

  // Group D — Journey Management
  {
    path: 'active-journey',
    loadComponent: () => import('./pages/active-journey/active-journey.page').then((m) => m.ActiveJourneyPage),
  },
  {
    path: 'get-off-alert',
    loadComponent: () => import('./pages/get-off-alert/get-off-alert.page').then((m) => m.GetOffAlertPage),
  },
  {
    path: 'journey-completed',
    loadComponent: () => import('./pages/journey-completed/journey-completed.page').then((m) => m.JourneyCompletedPage),
  },

  // Group E — Support & Legal
  {
    path: 'help',
    loadComponent: () => import('./pages/help/help.page').then((m) => m.HelpPage),
  },
  {
    path: 'about',
    loadComponent: () => import('./pages/about/about.page').then((m) => m.AboutPage),
  },
];
