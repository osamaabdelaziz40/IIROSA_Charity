/**
 * Notification List Component (UC-NTF list / my notifications)
 * One screen, two reads: Admin/SuperAdmin get the full register with the edit
 * and resend actions; everyone else gets their own notifications via /my.
 * The SignalR stream refreshes the grid live — a push arriving while the screen
 * is open appears without a manual reload.
 */

import { Component, OnInit, OnDestroy, HostListener } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormBuilder, FormGroup, FormsModule, ReactiveFormsModule } from '@angular/forms';
import { ActivatedRoute, Router } from '@angular/router';
import { TranslateModule, TranslateService } from '@ngx-translate/core';
import { Subject } from 'rxjs';
import { takeUntil } from 'rxjs/operators';

import { NotificationLogService } from '../services/notification-log.service';
import { NotificationsLog, NotificationsLogStatistics } from '../models/notification.model';
import { AuthService } from '../../../core/services/auth.service';
import { SignalRService } from '../../../core/services/signalr.service';
import { NotificationService } from '../../../core/services/notification.service';
import { LanguageService } from '../../../core/services/language.service';
import { PaginationComponent, BreadcrumbComponent, PageHeaderComponent, BreadcrumbItem } from '../../../shared/components';
import type { PageAction } from '../../../shared/components/page-header/page-header.component';
import { SharedModule } from '../../../shared/shared.module';

@Component({
  selector: 'app-notification-list',
  standalone: true,
  imports: [CommonModule, FormsModule, ReactiveFormsModule, TranslateModule, PaginationComponent, BreadcrumbComponent, PageHeaderComponent, SharedModule],
  templateUrl: './notification-list.component.html',
  styleUrls: ['./notification-list.component.scss']
})
export class NotificationListComponent implements OnInit, OnDestroy {
  private destroy$ = new Subject<void>();

  notifications: NotificationsLog[] = [];
  loading = false;
  resendingId: string | null = null;
  openRowMenuId: string | null = null;
  selectedNotificationIds = new Set<string>();
  markingRead = false;

  currentPage = 1;
  pageSize = 20;
  totalCount = 0;
  totalPages = 0;

  filterForm: FormGroup;

  /**
   * Register statistics band (UC-NTF list) — admin register only: the endpoint sits
   * behind the same Admin/SuperAdmin roles as the register read, so it is loaded (and
   * shown) exclusively for managers. Silent-fail; not tied to the filters.
   */
  statistics: NotificationsLogStatistics | null = null;

  /** Admin/SuperAdmin see the register and the management actions (server-authorised). */
  canManage = false;
  recipientOnly = false;

  breadcrumbs: BreadcrumbItem[] = [
    { label: 'common.home', url: '/dashboard' },
    { label: 'notifications.title' }
  ];

  pageActions: PageAction[] = [];

  constructor(
    private fb: FormBuilder,
    private notificationLogService: NotificationLogService,
    private auth: AuthService,
    private signalRService: SignalRService,
    private router: Router,
    private route: ActivatedRoute,
    private translate: TranslateService,
    private notification: NotificationService,
    private languageService: LanguageService
  ) {
    this.filterForm = this.fb.group({
      search: ['']
    });
  }

  ngOnInit(): void {
    this.recipientOnly = this.route.snapshot.data['recipientOnly'] === true;
    this.canManage = !this.recipientOnly && this.auth.hasAnyRole(['Admin', 'SuperAdmin']);

    if (this.canManage) {
      this.pageActions = [
        {
          label: 'notifications.addNotification',
          icon: 'fe-plus',
          type: 'primary',
          click: () => this.router.navigate(['/notifications/create'])
        }
      ];
    }

    this.loadNotifications();

    if (this.canManage) {
      this.loadStatistics();
    }

    // Live refresh: a push landing while the screen is open belongs in the grid
    // immediately (for the admin register too — it lists every pushed row).
    this.signalRService.notifications$
      .pipe(takeUntil(this.destroy$))
      .subscribe(() => this.loadNotifications(this.currentPage));
  }

  ngOnDestroy(): void {
    this.destroy$.next();
    this.destroy$.complete();
  }

  get pageTitleKey(): string {
    return this.canManage ? 'notifications.title' : 'notifications.myNotifications';
  }

  /**
   * Load the applicable read — the register for admins, /my for everyone else.
   */
  loadNotifications(page: number = 1): void {
    this.loading = true;
    this.currentPage = page;

    const request = {
      search: this.filterForm.value.search?.trim() || undefined,
      page: this.currentPage,
      pageSize: this.pageSize
    };

    const read$ = this.canManage
      ? this.notificationLogService.getNotifications(request)
      : this.notificationLogService.getMyNotifications(request);

    read$.pipe(takeUntil(this.destroy$)).subscribe({
      next: response => {
        this.notifications = response.items || [];
        const visibleIds = new Set(this.notifications.map(item => item.id));
        this.selectedNotificationIds = new Set([...this.selectedNotificationIds].filter(id => visibleIds.has(id)));
        this.totalCount = response.totalCount || 0;
        this.totalPages = Math.ceil(this.totalCount / Math.max(1, this.pageSize));
        this.loading = false;
      },
      error: () => {
        this.loading = false;
        this.notification.error(this.translate.instant('notifications.loadFailed'));
      }
    });
  }

  /**
   * Register statistics band — describes the whole admin register (not the active
   * filters). Silent-fail: the band is decorative context and must not surface toasts.
   */
  loadStatistics(): void {
    this.notificationLogService.getStatistics()
      .pipe(takeUntil(this.destroy$))
      .subscribe({
        next: statistics => this.statistics = statistics,
        error: () => console.error('Error loading notification statistics')
      });
  }

  onSearch(): void {
    this.loadNotifications(1);
  }

  clearFilters(): void {
    this.filterForm.reset({ search: '' });
    this.loadNotifications(1);
  }

  hasActiveFilters(): boolean {
    return !!this.filterForm.value.search?.trim();
  }

  serial(index: number): number {
    return (this.currentPage - 1) * this.pageSize + index + 1;
  }

  editNotification(id: string): void {
    this.router.navigate(['/notifications', id, 'edit']);
  }

  /**
   * Resend (UC-NTF resend) — confirm first; declining pushes nothing.
   */
  async resendNotification(id: string): Promise<void> {
    const confirmed = await this.notification.confirm(
      this.translate.instant('notifications.confirmResend'),
      this.translate.instant('notifications.resend')
    );
    if (!confirmed) return;

    this.resendingId = id;
    this.notificationLogService.resendNotification(id)
      .pipe(takeUntil(this.destroy$))
      .subscribe({
        next: () => {
          this.resendingId = null;
          this.notification.success(this.translate.instant('notifications.resent'));
          this.loadNotifications(this.currentPage);
        },
        error: () => {
          this.resendingId = null;
          this.notification.error(this.translate.instant('notifications.resendFailed'));
        }
      });
  }

  getLocalizedTitle(item: NotificationsLog): string {
    return this.languageService.pickLocalized(item.titleAr, item.titleEn);
  }

  getLocalizedMessage(item: NotificationsLog): string {
    return this.languageService.pickLocalized(item.messageAr, item.messageEn);
  }

  trackNotification(index: number, item: NotificationsLog): string {
    return item.id;
  }

  onPageChange(page: number): void {
    this.openRowMenuId = null;
    this.loadNotifications(page);
  }

  onPageSizeChange(size: number): void {
    this.pageSize = Number(size) || 20;
    this.openRowMenuId = null;
    this.loadNotifications(1);
  }

  getDisplayEnd(): number {
    return Math.min(this.currentPage * this.pageSize, this.totalCount);
  }

  toggleRowMenu(id: string): void {
    this.openRowMenuId = this.openRowMenuId === id ? null : id;
  }

  @HostListener('document:click')
  closeRowMenu(): void {
    this.openRowMenuId = null;
  }

  toggleNotificationSelection(id: string, checked: boolean): void {
    if (checked) this.selectedNotificationIds.add(id);
    else this.selectedNotificationIds.delete(id);
  }

  get selectedUnreadIds(): string[] {
    return this.notifications.filter(item => this.selectedNotificationIds.has(item.id) && !item.isRead).map(item => item.id);
  }

  markNotificationRead(item: NotificationsLog): void {
    if (item.isRead || this.markingRead) return;
    this.markingRead = true;
    this.notificationLogService.markMyNotificationsRead([item.id]).pipe(takeUntil(this.destroy$)).subscribe({
      next: () => { item.isRead = true; this.markingRead = false; this.selectedNotificationIds.delete(item.id); },
      error: () => { this.markingRead = false; this.notification.error(this.translate.instant('notifications.markReadFailed')); }
    });
  }

  markSelectedRead(): void {
    const ids = this.selectedUnreadIds;
    if (!ids.length || this.markingRead) return;
    this.markingRead = true;
    this.notificationLogService.markMyNotificationsRead(ids).pipe(takeUntil(this.destroy$)).subscribe({
      next: () => {
        this.notifications.filter(item => ids.includes(item.id)).forEach(item => item.isRead = true);
        ids.forEach(id => this.selectedNotificationIds.delete(id));
        this.markingRead = false;
      },
      error: () => { this.markingRead = false; this.notification.error(this.translate.instant('notifications.markReadFailed')); }
    });
  }

  markAllRead(): void {
    if (this.markingRead) return;
    this.markingRead = true;
    this.notificationLogService.markAllMyNotificationsRead().pipe(takeUntil(this.destroy$)).subscribe({
      next: () => {
        this.notifications.forEach(item => item.isRead = true);
        this.selectedNotificationIds.clear();
        this.markingRead = false;
      },
      error: () => { this.markingRead = false; this.notification.error(this.translate.instant('notifications.markReadFailed')); }
    });
  }
}
