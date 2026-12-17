import { Component, HostListener, OnDestroy } from '@angular/core';
import { FormBuilder, FormGroup, Validators } from '@angular/forms';
import { ActivatedRoute, Router } from '@angular/router';
import { Subject } from 'rxjs';
import { takeUntil } from 'rxjs/operators';
import { AuthService } from '../../../core/services/auth.service';
import { LanguageService } from '../../../core/services/language.service';
import { TranslateService } from '@ngx-translate/core';

@Component({
  selector: 'app-login',
  templateUrl: './login.component.html',
  styleUrls: ['./login.component.css']
})
export class LoginComponent implements OnDestroy {
  loginForm: FormGroup;
  submitted = false;
  loading = false;
  showPassword = false;
  errorKey: string | null = null;
  currentLang = 'en';
  isLanguageDropdownOpen = false;
  private destroy$ = new Subject<void>();

  constructor(
    private formBuilder: FormBuilder,
    private authService: AuthService,
    private router: Router,
    private route: ActivatedRoute,
    private languageService: LanguageService,
    private translateService: TranslateService
  ) {
    this.loginForm = this.formBuilder.group({
      email: ['', Validators.required],
      password: ['', Validators.required],
      rememberMe: [false]
    });

    // Initialize current language
    this.currentLang = this.languageService.getCurrentLanguage();

    // Subscribe to language changes
    this.languageService.currentLang$
      .pipe(takeUntil(this.destroy$))
      .subscribe(lang => {
        this.currentLang = lang;
      });

    // Clear login error once the user edits their credentials
    this.loginForm.valueChanges
      .pipe(takeUntil(this.destroy$))
      .subscribe(() => {
        if (this.errorKey) {
          this.errorKey = null;
        }
      });
  }

  ngOnDestroy(): void {
    this.destroy$.next();
    this.destroy$.complete();
  }

  get f() {
    return this.loginForm.controls;
  }

  togglePasswordVisibility(): void {
    this.showPassword = !this.showPassword;
  }

  onSubmit(): void {
    this.submitted = true;
    this.errorKey = null;

    if (this.loginForm.invalid) {
      return;
    }

    this.loading = true;
    this.authService.login({
      email: this.f['email'].value,
      password: this.f['password'].value,
      rememberMe: this.f['rememberMe'].value
    }).subscribe({
      next: () => {
        this.router.navigateByUrl(this.postLoginUrl());
        this.loading = false;
      },
      error: (err) => {
        this.loading = false;
        this.errorKey = this.resolveLoginErrorKey(err);
      }
    });
  }

  private resolveLoginErrorKey(err: any): string {
    const rawMessage = (err?.error?.message ?? err?.error?.Message ?? err?.message ?? '')
      .toString()
      .trim()
      .toLowerCase();

    if (rawMessage.includes('inactive') || rawMessage.includes('deactivated') || rawMessage.includes('locked')) {
      return 'auth.accountInactive';
    }

    if (
      rawMessage.includes('pass error') ||
      rawMessage.includes('user not exist') ||
      rawMessage.includes('invalid') ||
      rawMessage.includes('unauthorized') ||
      err?.status === 401
    ) {
      return 'auth.invalidCredentials';
    }

    return 'auth.loginFailed';
  }

  /**
   * Where a successful login lands: the returnUrl the 401 redirect preserved,
   * falling back to the dashboard. Only in-app paths count — anything external
   * or pointing back at the auth pages (the stale nested chains) is ignored.
   */
  private postLoginUrl(): string {
    const requested = this.route.snapshot.queryParamMap.get('returnUrl') ?? '';
    const isAppRoute = requested.startsWith('/') && !requested.startsWith('//')
      && !requested.startsWith('/auth');
    return isAppRoute ? requested : '/dashboard';
  }

  /**
   * Change language
   */
  changeLanguage(lang: string): void {
    this.languageService.setLanguage(lang);
    this.isLanguageDropdownOpen = false;
  }

  /**
   * Toggle language dropdown
   */
  toggleLanguageDropdown(): void {
    this.isLanguageDropdownOpen = !this.isLanguageDropdownOpen;
  }

  /**
   * Close dropdown when clicking outside
   */
  @HostListener('document:click', ['$event'])
  onDocumentClick(event: MouseEvent): void {
    const target = event.target as HTMLElement;
    const dropdownElement = document.querySelector('.dropdown-language');
    if (dropdownElement && !dropdownElement.contains(target)) {
      this.isLanguageDropdownOpen = false;
    }
  }

  /**
   * Toggle between Arabic and English
   */
  toggleLanguage(): void {
    this.languageService.toggleLanguage();
  }

  /**
   * Get current language display name
   */
  getLanguageDisplay(): string {
    return this.languageService.getLanguageDisplay();
  }

  /**
   * Check if current language is RTL
   */
  isCurrentLangRTL(): boolean {
    return this.languageService.isRTL();
  }
}
