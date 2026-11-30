import { Component, inject } from '@angular/core';
import {
  IonTabs,
  IonTabBar,
  IonTabButton,
  IonIcon,
  IonLabel,
} from '@ionic/angular/standalone';
import { addIcons } from 'ionicons';
import { compass, compassOutline, navigate, navigateOutline, bookmark, bookmarkOutline } from 'ionicons/icons';
import { LangService } from '../../core/lang.service';

@Component({
  selector: 'app-tabs',
  standalone: true,
  imports: [IonTabs, IonTabBar, IonTabButton, IonIcon, IonLabel],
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
      </ion-tab-bar>
    </ion-tabs>
  `,
})
export class TabsPage {
  lang = inject(LangService);

  constructor() {
    addIcons({ compass, compassOutline, navigate, navigateOutline, bookmark, bookmarkOutline });
  }
}
