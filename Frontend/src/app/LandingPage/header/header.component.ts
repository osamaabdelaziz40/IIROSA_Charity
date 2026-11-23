import { Component } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterModule } from '@angular/router';
import { TranslateModule } from '@ngx-translate/core';
import { LanguageService } from '../../core/services/language.service';
import { AuthService } from '../../core/services/auth.service';

@Component({ selector: 'lp-header', standalone: true, imports: [CommonModule, RouterModule, TranslateModule], templateUrl: './header.component.html', styleUrls: ['./header.component.scss'] })
export class HeaderComponent {
  open = false;
  currentLang: string;

  constructor(private readonly languageService: LanguageService, private readonly authService: AuthService) {
    this.currentLang = this.languageService.getCurrentLanguage();
    this.languageService.currentLang$.subscribe(lang => this.currentLang = lang);
  }

  get isAuthenticated(): boolean {
    return this.authService.isAuthenticated();
  }

  toggleLanguage(): void {
    this.languageService.toggleLanguage();
  }
}
