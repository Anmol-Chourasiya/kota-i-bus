import { Component, inject } from '@angular/core';
import {
  IonTabs,
  IonTabBar,
  IonTabButton,
  IonIcon,
  IonLabel,
} from '@ionic/angular/standalone';
import { addIcons } from 'ionicons';
import { compassOutline, navigateOutline, bookmarkOutline, personOutline } from 'ionicons/icons';
import { LangService } from '../../core/lang.service';
import { AuthService } from '../../core/auth.service';

@Component({
  selector: 'app-tabs',
  standalone: true,
  imports: [IonTabs, IonTabBar, IonTabButton, IonIcon, IonLabel],
  styles: [`
    ion-tab-bar {
      padding-bottom: env(safe-area-inset-bottom, 0px);
    }
  `],
  template: `
    <ion-tabs>
      <ion-tab-bar slot="bottom">
        <ion-tab-button tab="home">
          <ion-icon name="compass-outline"></ion-icon>
          <ion-label>{{ lang.t('Explore', 'एक्सप्लोर') }}</ion-label>
        </ion-tab-button>
        <ion-tab-button tab="search">
          <ion-icon name="navigate-outline"></ion-icon>
          <ion-label>{{ lang.t('Find Bus', 'बस खोजें') }}</ion-label>
        </ion-tab-button>
        <ion-tab-button tab="favorites">
          <ion-icon name="bookmark-outline"></ion-icon>
          <ion-label>{{ lang.t('Saved', 'सेव्ड') }}</ion-label>
        </ion-tab-button>
        <ion-tab-button tab="profile">
          <ion-icon name="person-outline"></ion-icon>
          <ion-label>{{ auth.isLoggedIn() ? lang.t('Account', 'खाता') : lang.t('Sign In', 'लॉगिन') }}</ion-label>
        </ion-tab-button>
      </ion-tab-bar>
    </ion-tabs>
  `,
})
export class TabsPage {
  lang = inject(LangService);
  auth = inject(AuthService);

  constructor() {
    addIcons({ compassOutline, navigateOutline, bookmarkOutline, personOutline });
  }
}
