import { Component, inject } from '@angular/core';
import {
  IonTabs,
  IonTabBar,
  IonTabButton,
  IonIcon,
  IonLabel,
} from '@ionic/angular/standalone';
import { addIcons } from 'ionicons';
import {
  compassOutline,
  navigateOutline,
  bookmarkOutline,
  notificationsOutline,
  personOutline,
} from 'ionicons/icons';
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
          <ion-label>{{ lang.t('Home', 'होम') }}</ion-label>
        </ion-tab-button>
        <ion-tab-button tab="search">
          <ion-icon name="navigate-outline"></ion-icon>
          <ion-label>{{ lang.t('Plan', 'प्लान') }}</ion-label>
        </ion-tab-button>
        <ion-tab-button tab="favorites">
          <ion-icon name="bookmark-outline"></ion-icon>
          <ion-label>{{ lang.t('Saved', 'सेव्ड') }}</ion-label>
        </ion-tab-button>
        <ion-tab-button tab="notifications">
          <ion-icon name="notifications-outline"></ion-icon>
          <ion-label>{{ lang.t('Alerts', 'अलर्ट्स') }}</ion-label>
        </ion-tab-button>
        <ion-tab-button tab="profile">
          <ion-icon name="person-outline"></ion-icon>
          <ion-label>{{ auth.isLoggedIn() ? lang.t('Profile', 'प्रोफ़ाइल') : lang.t('Account', 'खाता') }}</ion-label>
        </ion-tab-button>
      </ion-tab-bar>
    </ion-tabs>
  `,
})
export class TabsPage {
  lang = inject(LangService);
  auth = inject(AuthService);

  constructor() {
    addIcons({ compassOutline, navigateOutline, bookmarkOutline, notificationsOutline, personOutline });
  }
}
