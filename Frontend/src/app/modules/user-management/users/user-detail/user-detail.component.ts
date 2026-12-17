import { Component, OnInit, OnDestroy } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ActivatedRoute, Router } from '@angular/router';
import { UserManagementService } from '../../services/user-management.service';
import { NotificationService } from '../../../../core/services/notification.service';
import { AuditLogService, AuditLogDetail } from '../../../../core/services/audit-log.service';
import { User } from '../../../../core/models/user.model';
import { Role } from '../../../../core/models/role.model';
import { Observable } from 'rxjs';
import { PageHeaderComponent } from '../../../../shared/components/page-header/page-header.component';
import { LoadingComponent } from '../../../../shared/components/loading/loading.component';
import { TranslateModule, TranslateService } from '@ngx-translate/core';
import { AppDatePipe } from '../../../../shared/pipes/date.pipe';
import { SharedPipesModule } from '../../../../shared/pipes/shared-pipes.module';
import { BreadcrumbComponent, BreadcrumbItem, PaginationComponent } from '../../../../shared/components';
import { AuthService } from '../../../../core/services/auth.service';
import { UserAccountSummaryComponent } from '../../../../shared/components/user-account-summary/user-account-summary.component';
import Swal from 'sweetalert2';
import { SignalRService } from '../../../../core/services/signalr.service';
import { Subscription } from 'rxjs';

@Component({
  selector: 'app-user-detail',
  standalone: true,
  imports: [CommonModule, PageHeaderComponent, LoadingComponent, TranslateModule, AppDatePipe, SharedPipesModule, BreadcrumbComponent, UserAccountSummaryComponent, PaginationComponent],
  templateUrl: './user-detail.component.html',
})
export class UserDetailComponent implements OnInit, OnDestroy {
  // Breadcrumb items
  breadcrumbs: BreadcrumbItem[] = [
    { label: 'common.home', url: '/dashboard' },
    { label: 'userManagement.title', url: '/user-management/users' },
    { label: 'userManagement.userDetails' }
  ];
  user?: User;
  userRoles: Role[] = [];
  loading = false;
  userId?: string;
  showActivityLog = false;
  showClaims = false;
  userActivities: AuditLogDetail[] = [];
  userClaims: any[] = [];
  loadingActivities = false;
  loadingClaims = false;
  isUserOnline = false;
  activityPage = 1;
  activityPageSize = 10;
  activityTotalCount = 0;
  activityTotalPages = 0;
  /** Ids of audit entries whose details row is expanded. */
  expandedActivities = new Set<string>();
  private presenceSubscription?: Subscription;
  readonly permissionOptions = [
    { value: 'users.view', label: 'userManagement.permissionLabels.viewUsers' },
    { value: 'users.create', label: 'userManagement.permissionLabels.createUsers' },
    { value: 'users.edit', label: 'userManagement.permissionLabels.editUsers' },
    { value: 'users.activate', label: 'userManagement.permissionLabels.activateUsers' },
    { value: 'users.resetPassword', label: 'userManagement.permissionLabels.resetPasswords' },
    { value: 'users.permissions', label: 'userManagement.permissionLabels.managePermissions' },
    { value: 'users.delete', label: 'userManagement.permissionLabels.deleteUsers' }
  ];

  pageActions = [
    {
      label: 'common.back',
      type: 'secondary',
      icon: 'fe-arrow-left',
      click: () => this.goBack()
    },
    {
      label: 'userManagement.manageRoles',
      type: 'primary',
      icon: 'fe-shield',
      click: () => this.manageRoles()
    },
    {
      label: 'userManagement.editUser',
      type: 'warning',
      icon: 'fe-edit',
      click: () => this.editUser()
    }
  ];

  constructor(
    private route: ActivatedRoute,
    private router: Router,
    private userManagementService: UserManagementService,
    private auditLogService: AuditLogService,
    private notification: NotificationService,
    private translate: TranslateService,
    public auth: AuthService,
    private signalRService: SignalRService
  ) {}

  ngOnInit() {
    this.userId = this.route.snapshot.params['id'];
    this.loadUser();
    this.loadUserRoles();
    this.presenceSubscription = this.signalRService.onlineUserIds$.subscribe(ids => {
      this.isUserOnline = !!this.userId && ids.has(this.userId);
    });
    this.signalRService.refreshOnlineUsers();
  }

  ngOnDestroy(): void {
    this.presenceSubscription?.unsubscribe();
  }

  loadUser() {
    this.loading = true;
    this.userManagementService.getUserById(this.userId!).subscribe({
      next: (user: User) => {
        this.user = user;
        this.loading = false;
      },
      error: (err) => {
        console.log('Full error:', err);
        console.log('Status:', err.status);
        console.log('Message:', err.message);
        console.log('Error body:', err.error);

        this.notification.error(err?.error?.message || this.translate.instant('userManagement.loadUserFailed'));
        this.loading = false;
      }
    });
  }

  loadUserRoles() {
    // Since getUserRoles doesn't exist in the service, we'll use user.roles array
    if (this.user && this.user.roles) {
      // Convert role names to Role objects
      this.userRoles = this.user.roles.map(roleName => ({
        id: roleName,
        name: roleName,
        isSystemRole: false,
        userCount: 0,
        permissions: []
      }));
    }
  }

  goBack() {
    this.router.navigate(['/user-management/users']);
  }

  editUser() {
    if (this.userId) {
      this.router.navigate(['/user-management/users', this.userId, 'edit']);
    }
  }

  manageRoles() {
    if (this.userId) {
      this.router.navigate(['/user-management/users', this.userId, 'roles']);
    }
  }

  toggleUserStatus() {
    if (!this.user) return;

    const action = this.user.isActive ? 'deactivate' : 'activate';
    if (confirm(this.translate.instant('userManagement.confirmToggleUser', { action: this.translate.instant(`userManagement.${action}`) }))) {
      const action$ = this.user.isActive
        ? this.userManagementService.deactivateUser(this.userId!)
        : this.userManagementService.activateUser(this.userId!);

      action$.subscribe({
        next: () => {
          this.notification.success(this.translate.instant(`userManagement.${action}UserSuccess`));
          this.loadUser();
        },
        error: () => {
          this.notification.error(this.translate.instant(`userManagement.${action}UserFailed`));
        }
      });
    }
  }

  /**
   * UC-1.5 — resets to a server-generated password shown once in a modal, mirroring the users
   * grid. (The previous version set a hard-coded password and claimed it had been e-mailed —
   * no mailer exists, and a fixed password handed nothing to the operator.)
   */
  resetPassword(): void {
    if (!this.user || !this.auth.hasAnyRole(['Admin', 'SuperAdmin'])) return;

    Swal.fire({
      title: this.translate.instant('userManagement.resetPassword'),
      text: this.translate.instant('userManagement.enterNewPassword', { name: this.user.fullName || this.user.email }),
      input: 'password',
      inputAttributes: { autocomplete: 'new-password', autocapitalize: 'off' },
      inputPlaceholder: this.translate.instant('userManagement.newPassword'),
      inputValidator: (value) => !value?.trim() ? this.translate.instant('userManagement.passwordRequired') : undefined,
      showCancelButton: true,
      confirmButtonText: this.translate.instant('userManagement.resetPassword'),
      cancelButtonText: this.translate.instant('common.cancel'),
      reverseButtons: document.documentElement.dir === 'rtl'
    }).then((result) => {
      if (!result.isConfirmed || !result.value || !this.userId) return;

      this.userManagementService.resetPassword(this.userId, result.value).subscribe({
        next: (result) => {
        this.notification.showGeneratedPassword({
          title: this.translate.instant('userManagement.passwordReset'),
          loginLabel: this.translate.instant('userManagement.email'),
          login: this.user?.email,
          passwordLabel: this.translate.instant('userManagement.newPassword'),
          password: result.newPassword,
          copyLabel: this.translate.instant('common.copy'),
          copiedLabel: this.translate.instant('common.copied'),
          closeLabel: this.translate.instant('common.close'),
          note: `${this.translate.instant('userManagement.credentialsMessage')} ${this.translate.instant(
            'userManagement.credentialsWarning'
          )}`
        });
        },
        error: (error) => {
        console.error('Error resetting password:', error);
        const failed = this.translate.instant('userManagement.resetPasswordFailed');
        this.notification.error(error?.error?.message ? `${failed}: ${error.error.message}` : failed);
        }
      });
    });
  }

  viewActivity() {
    this.showActivityLog = !this.showActivityLog;
    this.showClaims = false;

    if (this.showActivityLog) {
      this.loadUserActivities(1);
    }
  }

  changeActivityPage(page: number): void {
    if (page < 1 || (this.activityTotalPages > 0 && page > this.activityTotalPages)) return;
    this.loadUserActivities(page);
  }

  /** Expand/collapse the per-entry change details of one audit row. */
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

  /** Translated label for the audit operation; unknown operations fall back to the raw value. */
  getActivityActionLabel(activity: AuditLogDetail): string {
    const key = (activity?.operation || '').toLowerCase();
    const known = ['create', 'update', 'delete', 'login', 'logout', 'failedlogin', 'export', 'restore'];
    if (known.includes(key)) {
      return this.translate.instant(`userManagement.activity.operations.${key}`);
    }
    return activity?.operationDisplayName || activity?.operation || '—';
  }

  /** Context entries worth showing (action/entityState metadata stored per audit row). */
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

  manageClaims() {
    this.showClaims = !this.showClaims;
    this.showActivityLog = false;

    if (this.showClaims) {
      this.loadUserClaims();
    }
  }

  loadUserActivities(page: number = 1): void {
    this.loadingActivities = true;
    this.auditLogService.getUserAuditLogs(this.userId!, page, this.activityPageSize).subscribe({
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

  loadUserClaims() {
    this.loadingClaims = true;
    this.userManagementService.getUserClaims(this.userId!).subscribe({
      next: (response: any) => {
        this.userClaims = response.claims || [];
        this.loadingClaims = false;
      },
      error: () => {
        this.notification.error(this.translate.instant('userManagement.loadClaimsFailed'));
        this.loadingClaims = false;
      }
    });
  }

  addClaim(claimType: string, claimValue: string) {
    this.userManagementService.addUserClaim(this.userId!, claimType, claimValue).subscribe({
      next: () => {
        this.notification.success(this.translate.instant('userManagement.claimAdded'));
        this.loadUserClaims();
      },
      error: () => {
        this.notification.error(this.translate.instant('userManagement.addClaimFailed'));
      }
    });
  }

  removeClaim(claimType: string) {
    if (confirm(this.translate.instant('userManagement.confirmRemoveClaim', { claim: claimType }))) {
      this.userManagementService.removeUserClaim(this.userId!, claimType).subscribe({
        next: () => {
          this.notification.success(this.translate.instant('userManagement.claimRemoved'));
          this.loadUserClaims();
        },
        error: () => {
          this.notification.error(this.translate.instant('userManagement.removeClaimFailed'));
        }
      });
    }
  }

  hasUserPermission(permission: string): boolean {
    return this.userClaims.includes(permission);
  }

  togglePermission(permission: string, enabled: boolean): void {
    if (enabled) this.addClaim('permission', permission);
    else this.removeClaim(permission);
  }

  getStatusClass(): string {
    return this.user?.isActive ? 'bg-success' : 'bg-danger';
  }

  getStatusText(): string {
    return this.translate.instant(this.user?.isActive ? 'common.active' : 'common.inactive');
  }
}
