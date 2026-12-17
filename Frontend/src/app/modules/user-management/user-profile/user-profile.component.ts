import { Component, OnInit } from '@angular/core';
import { FormBuilder, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { CommonModule } from '@angular/common';
import { RouterModule } from '@angular/router';
import { TranslateModule, TranslateService } from '@ngx-translate/core';
import Swal from 'sweetalert2';
import { NotificationService } from '../../../core/services/notification.service';
import { AuthService } from '../../../core/services/auth.service';
import { AuditLogService, AuditLogDetail } from '../../../core/services/audit-log.service';
import { UserManagementService } from '../services/user-management.service';
import { CharityService } from '../../charities/services/charity.service';
import { User } from '../../../core/models/user.model';
import { CharityDto } from '../../charities/models/charity.model';
import { PageHeaderComponent } from '../../../shared/components/page-header/page-header.component';
import { BreadcrumbComponent, BreadcrumbItem, PaginationComponent } from '../../../shared/components';
import { UserAccountSummaryComponent } from '../../../shared/components/user-account-summary/user-account-summary.component';
import { AppDatePipe } from '../../../shared/pipes/date.pipe';
import { SharedPipesModule } from '../../../shared/pipes/shared-pipes.module';

@Component({
  selector: 'app-user-profile',
  standalone: true,
  imports: [CommonModule, RouterModule, ReactiveFormsModule, TranslateModule, PageHeaderComponent, BreadcrumbComponent, UserAccountSummaryComponent, PaginationComponent, AppDatePipe, SharedPipesModule],
  templateUrl: './user-profile.component.html',
})
export class UserProfileComponent implements OnInit {
  user?: User;
  charity?: CharityDto;
  loading = true;
  error = '';
  editing = false;
  saving = false;
  showActivityLog = false;
  userActivities: AuditLogDetail[] = [];
  loadingActivities = false;
  activityPage = 1;
  activityPageSize = 10;
  activityTotalCount = 0;
  activityTotalPages = 0;
  expandedActivities = new Set<string>();
  profileForm: FormGroup;
  breadcrumbs: BreadcrumbItem[] = [
    { label: 'common.home', url: '/dashboard' },
    { label: 'common.profile' }
  ];

  constructor(
    private auth: AuthService,
    private users: UserManagementService,
    private auditLogService: AuditLogService,
    private charities: CharityService,
    private fb: FormBuilder,
    private notification: NotificationService,
    private translate: TranslateService
  ) {
    this.profileForm = this.fb.group({
      fullName: ['', Validators.required],
      email: ['', [Validators.required, Validators.email]],
      phoneNumber: ['']
    });
  }

  ngOnInit(): void {
    const signedIn = this.auth.getCurrentUser();
    if (!signedIn?.id) {
      this.error = this.translate.instant('userProfile.identifyUserFailed');
      this.loading = false;
      return;
    }

    this.users.getMyProfile().subscribe({
      next: user => {
        this.user = user;
        this.profileForm.patchValue({ fullName: user.fullName, email: user.email, phoneNumber: user.phoneNumber || '' });
        const charityId = user.charityId || signedIn.charityId;
        if (!charityId) {
          this.loading = false;
          return;
        }
        this.charities.getCharity(charityId).subscribe({
          next: charity => { this.charity = charity; this.loading = false; },
          error: () => { this.loading = false; }
        });
      },
      error: () => { this.error = this.translate.instant('userProfile.loadFailed'); this.loading = false; }
    });
  }

  saveProfile(): void {
    if (!this.user || this.profileForm.invalid || this.saving) {
      this.profileForm.markAllAsTouched();
      return;
    }
    this.saving = true;
    this.users.updateMyProfile(this.profileForm.getRawValue()).subscribe({
      next: user => {
        this.user = { ...this.user!, ...user };
        this.profileForm.patchValue({ fullName: user.fullName, email: user.email, phoneNumber: user.phoneNumber || '' });
        this.editing = false;
        this.saving = false;
        this.notification.success(this.translate.instant('userProfile.updateSuccess'));
      },
      error: () => {
        this.saving = false;
        // The API answers failures with fixed English strings (UserManagementController);
        // show the localized equivalents instead of surfacing them raw in the Arabic UI.
        this.notification.error(this.translate.instant('userProfile.updateFailed'));
      }
    });
  }

  cancelEdit(): void {
    this.editing = false;
    this.profileForm.reset({
      fullName: this.user?.fullName || '',
      email: this.user?.email || '',
      phoneNumber: this.user?.phoneNumber || ''
    });
  }

  async changePassword(): Promise<void> {
    const escapeHtml = (value: string) => value.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
    const currentLabel = escapeHtml(this.translate.instant('userProfile.currentPassword'));
    const newLabel = escapeHtml(this.translate.instant('userProfile.newPassword'));
    const confirmLabel = escapeHtml(this.translate.instant('userProfile.confirmNewPassword'));
    const result = await Swal.fire({
      title: this.translate.instant('userProfile.changePassword'),
      html: `<input id="profile-current-password" class="swal2-input" type="password" autocomplete="current-password" placeholder="${currentLabel}">
             <input id="profile-new-password" class="swal2-input" type="password" autocomplete="new-password" placeholder="${newLabel}">
             <input id="profile-confirm-password" class="swal2-input" type="password" autocomplete="new-password" placeholder="${confirmLabel}">`,
      focusConfirm: false,
      showCancelButton: true,
      confirmButtonText: this.translate.instant('userProfile.changePassword'),
      cancelButtonText: this.translate.instant('common.cancel'),
      reverseButtons: document.documentElement.dir === 'rtl',
      preConfirm: () => {
        const oldPassword = (document.getElementById('profile-current-password') as HTMLInputElement)?.value;
        const newPassword = (document.getElementById('profile-new-password') as HTMLInputElement)?.value;
        const confirmPassword = (document.getElementById('profile-confirm-password') as HTMLInputElement)?.value;
        if (!oldPassword || !newPassword || !confirmPassword) {
          Swal.showValidationMessage(this.translate.instant('userProfile.passwordsRequired'));
          return;
        }
        if (newPassword !== confirmPassword) {
          Swal.showValidationMessage(this.translate.instant('userProfile.passwordsDoNotMatch'));
          return;
        }
        return { oldPassword, newPassword };
      }
    });

    if (!result.isConfirmed || !result.value) return;
    this.users.changeMyPassword(result.value.oldPassword, result.value.newPassword).subscribe({
      next: () => this.notification.success(this.translate.instant('userProfile.passwordChanged')),
      error: err => {
        // The API's only meaningful failure body is the fixed English string from
        // UserManagementController.ChangeMyPassword ("current password is incorrect or
        // ... password policy") — map it to its localized equivalent; anything else
        // (401, network, 500) falls back to the generic localized failure.
        const rejected = err?.error?.message ===
          'The current password is incorrect or the new password does not meet the password policy.';
        this.notification.error(this.translate.instant(
          rejected ? 'userProfile.passwordIncorrectOrPolicy' : 'userProfile.passwordChangeFailed'
        ));
      }
    });
  }

  viewActivity(): void {
    this.showActivityLog = !this.showActivityLog;
    if (this.showActivityLog) {
      this.loadUserActivities(1);
    }
  }

  loadUserActivities(page: number = 1): void {
    const userId = this.user?.id || this.auth.getCurrentUser()?.id;
    const request$ = userId && this.auth.hasAnyRole(['SuperAdmin', 'Admin'])
      ? this.auditLogService.getUserAuditLogs(userId, page, this.activityPageSize)
      : this.auditLogService.getMyAuditLogs(page, this.activityPageSize);

    this.loadingActivities = true;
    request$.subscribe({
      next: (response) => {
        this.userActivities = response.items || [];
        this.activityPage = response.pageNumber || page;
        this.activityTotalCount = response.totalCount || 0;
        this.activityTotalPages = response.totalPages || 0;
        this.expandedActivities.clear();
        this.loadingActivities = false;
      },
      error: () => {
        this.notification.error(this.translate.instant('userManagement.loadActivityFailed'));
        this.loadingActivities = false;
      }
    });
  }

  changeActivityPage(page: number): void {
    if (page < 1 || (this.activityTotalPages > 0 && page > this.activityTotalPages)) return;
    this.loadUserActivities(page);
  }

  toggleActivityDetails(auditLogId: string): void {
    if (this.expandedActivities.has(auditLogId)) {
      this.expandedActivities.delete(auditLogId);
    } else {
      this.expandedActivities.add(auditLogId);
    }
  }

  getActivityBadgeClass(action: string | undefined): string {
    switch ((action || '').toLowerCase()) {
      case 'create': return 'badge-success';
      case 'update': return 'badge-info';
      case 'delete': return 'badge-danger';
      case 'login': return 'badge-primary';
      case 'logout': return 'badge-secondary';
      case 'failedlogin': return 'badge-warning';
      default: return 'badge-secondary';
    }
  }

  getActivityActionLabel(activity: AuditLogDetail): string {
    const key = (activity?.operation || '').toLowerCase();
    const known = ['create', 'update', 'delete', 'login', 'logout', 'failedlogin', 'export', 'restore'];
    if (known.includes(key)) {
      return this.translate.instant(`userManagement.activity.operations.${key}`);
    }
    return activity?.operationDisplayName || activity?.operation || '—';
  }

  activityContextEntries(activity: AuditLogDetail): { key: string; value: string }[] {
    const context = activity?.parsedContext;
    if (!context || typeof context !== 'object') return [];
    return Object.entries(context)
      .filter(([, value]) => value !== null && value !== undefined && `${value}`.trim() !== '')
      .map(([key, value]) => ({ key, value: typeof value === 'object' ? JSON.stringify(value) : `${value}` }));
  }

  trackActivity(index: number, activity: AuditLogDetail): string {
    return activity?.auditLogId || `${index}`;
  }

  trackFieldChange(index: number, change: { fieldName: string }): string {
    return `${change?.fieldName}-${index}`;
  }

  get userFields(): { label: string; value: unknown }[] {
    if (!this.user) return [];
    return [
      { label: 'userProfile.fields.fullName', value: this.user.fullName },
      { label: 'userProfile.fields.username', value: this.user.userName },
      { label: 'common.email', value: this.user.email },
      { label: 'common.phoneNumber', value: this.user.phoneNumber },
      { label: 'userProfile.fields.roles', value: this.user.roles?.join(', ') },
      { label: 'common.status', value: this.user.isActive ? 'common.active' : 'common.inactive' },
      { label: 'userProfile.fields.emailVerified', value: this.user.emailConfirmed === undefined ? undefined : (this.user.emailConfirmed ? 'common.yes' : 'common.no') },
      { label: 'userProfile.fields.preferredLanguage', value: this.user.preferredNotificationLanguage },
      { label: 'userProfile.fields.country', value: this.user.countryId },
      { label: 'common.createdDate', value: this.user.createdOn },
      { label: 'common.modifiedDate', value: this.user.updatedOn }
    ];
  }

  get charityFields(): { label: string; value: unknown }[] {
    if (!this.charity) return [];
    const c = this.charity;
    return [
      { label: 'userProfile.charityFields.referenceCode', value: c.code }, { label: 'userProfile.charityFields.type', value: c.ngoType },
      { label: 'userProfile.charityFields.address', value: [c.address, c.streetName, c.village, c.city, c.postalCode].filter(Boolean).join(', ') },
      { label: 'userProfile.charityFields.country', value: c.countryName || c.countryId }, { label: 'userProfile.charityFields.region', value: c.regionName || c.regionId },
      { label: 'userProfile.charityFields.center', value: c.centerName || c.centerId }, { label: 'common.email', value: c.email },
      { label: 'common.phoneNumber', value: c.phone }, { label: 'userProfile.charityFields.secondaryPhone', value: c.phone2 },
      { label: 'userProfile.charityFields.homePhone', value: c.homePhone }, { label: 'userProfile.charityFields.fax', value: c.fax },
      { label: 'userProfile.charityFields.mailbox', value: c.mailBox }, { label: 'userProfile.charityFields.mapLocation', value: c.ngoMapLocation },
      { label: 'userProfile.charityFields.bank', value: c.bankName || c.bankId }, { label: 'userProfile.charityFields.bankAccount', value: c.bankAccount },
      { label: 'userProfile.charityFields.iban', value: c.iban }, { label: 'userProfile.charityFields.chairperson', value: c.bossName },
      { label: 'userProfile.charityFields.chairpersonJobTitle', value: c.bossJobName }, { label: 'userProfile.charityFields.chairpersonPhones', value: [c.bossPhone1, c.bossPhone2].filter(Boolean).join(', ') },
      { label: 'userProfile.charityFields.responsibleJobTitle', value: c.responsibleJobName }, { label: 'userProfile.charityFields.responsiblePhones', value: [c.responsiblePhone1, c.responsiblePhone2].filter(Boolean).join(', ') },
      { label: 'userProfile.charityFields.receivingDonations', value: c.receivingDonations ? 'common.yes' : 'common.no' },
      { label: 'common.status', value: c.isActive ? 'common.active' : 'common.inactive' },
      { label: 'userProfile.charityFields.locked', value: c.isLocked ? 'common.yes' : 'common.no' }, { label: 'userProfile.charityFields.notes', value: c.notes },
      { label: 'common.createdDate', value: c.createdOn }, { label: 'common.modifiedDate', value: c.modifiedOn },
      { label: 'userProfile.charityFields.familyCount', value: c.familyCount }, { label: 'userProfile.charityFields.orphanCount', value: c.orphanCount }
    ];
  }
}
