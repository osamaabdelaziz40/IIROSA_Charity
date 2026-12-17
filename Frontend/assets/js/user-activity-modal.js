/**
 * User Activity Modal Component
 * Displays user activity from AuditLog database
 * Shows logins, creates, updates, and deletes
 */

class UserActivityModal {
    constructor() {
        this.modal = null;
        this.userId = null;
        this.baseUrl = '/api/usermanagement';
    }

    /**
     * Initialize the activity modal
     */
    init() {
        // Create modal HTML if it doesn't exist
        if (!document.getElementById('activityModal')) {
            this.createModal();
        }

        // Attach event listeners to activity buttons
        this.attachEventListeners();
    }

    /**
     * Create the modal structure
     */
    createModal() {
        const modalHTML = `
            <div class="modal fade" id="activityModal" tabindex="-1" role="dialog" 
                 aria-labelledby="activityModalLabel" aria-hidden="true">
                <div class="modal-dialog modal-lg" role="document">
                    <div class="modal-content">
                        <!-- Header -->
                        <div class="modal-header">
                            <h5 class="modal-title" id="activityModalLabel">
                                <i class="fe fe-activity mr-2"></i>نشاط المستخدم
                            </h5>
                            <button type="button" class="close" data-dismiss="modal" aria-label="Close">
                                <span aria-hidden="true">&times;</span>
                            </button>
                        </div>

                        <!-- Body -->
                        <div class="modal-body">
                            <div id="activityLoadingSpinner" class="text-center py-5">
                                <div class="spinner-border" role="status">
                                    <span class="sr-only">جاري التحميل...</span>
                                </div>
                            </div>

                            <div id="activityContent" style="display: none;">
                                <!-- User Info Summary -->
                                <div class="card mb-3 bg-light">
                                    <div class="card-body">
                                        <div class="row">
                                            <div class="col-md-6">
                                                <small class="text-muted">المستخدم</small>
                                                <p class="mb-0"><strong id="activityUserName"></strong></p>
                                            </div>
                                            <div class="col-md-6">
                                                <small class="text-muted">الاسم الكامل</small>
                                                <p class="mb-0"><strong id="activityFullName"></strong></p>
                                            </div>
                                        </div>
                                        <div class="row mt-3">
                                            <div class="col-md-6">
                                                <small class="text-muted">عدد الأنشطة</small>
                                                <p class="mb-0"><strong id="activityTotalCount">0</strong></p>
                                            </div>
                                        </div>
                                    </div>
                                </div>

                                <!-- Activities List -->
                                <div id="activitiesList" class="activities-timeline">
                                    <!-- Activities will be populated here -->
                                </div>

                                <!-- No Activities Message -->
                                <div id="noActivitiesMessage" class="alert alert-info" role="alert" style="display: none;">
                                    <i class="fe fe-info mr-2"></i>
                                    لا توجد أنشطة مسجلة لهذا المستخدم
                                </div>
                            </div>

                            <!-- Error Message -->
                            <div id="activityError" class="alert alert-danger" role="alert" style="display: none;">
                                <i class="fe fe-alert-circle mr-2"></i>
                                <span id="activityErrorMessage"></span>
                            </div>
                        </div>

                        <!-- Footer -->
                        <div class="modal-footer">
                            <button type="button" class="btn btn-secondary" data-dismiss="modal">إغلاق</button>
                        </div>
                    </div>
                </div>
            </div>
        `;

        document.body.insertAdjacentHTML('beforeend', modalHTML);

        // Add CSS styles
        this.addStyles();
    }

    /**
     * Add CSS styles for the activity timeline
     */
    addStyles() {
        const style = document.createElement('style');
        style.textContent = `
            .activities-timeline {
                position: relative;
            }

            .activities-timeline::before {
                content: '';
                position: absolute;
                left: 20px;
                top: 0;
                bottom: 0;
                width: 2px;
                background-color: #e9ecef;
            }

            .activity-item {
                position: relative;
                padding-left: 60px;
                padding-bottom: 20px;
                margin-bottom: 20px;
            }

            .activity-item::before {
                content: '';
                position: absolute;
                left: 10px;
                top: 5px;
                width: 20px;
                height: 20px;
                border-radius: 50%;
                background-color: #fff;
                border: 2px solid #0066cc;
            }

            .activity-item.login::before {
                border-color: #28a745;
            }

            .activity-item.logout::before {
                border-color: #dc3545;
            }

            .activity-item.create::before {
                border-color: #17a2b8;
            }

            .activity-item.update::before {
                border-color: #ffc107;
            }

            .activity-item.delete::before {
                border-color: #dc3545;
            }

            .activity-badge {
                display: inline-block;
                padding: 4px 8px;
                border-radius: 4px;
                font-size: 12px;
                font-weight: 500;
                margin-right: 8px;
            }

            .activity-badge.login {
                background-color: #d4edda;
                color: #155724;
            }

            .activity-badge.create {
                background-color: #d1ecf1;
                color: #0c5460;
            }

            .activity-badge.update {
                background-color: #fff3cd;
                color: #856404;
            }

            .activity-badge.delete {
                background-color: #f8d7da;
                color: #721c24;
            }

            .activity-badge.logout {
                background-color: #f8d7da;
                color: #721c24;
            }

            .activity-time {
                font-size: 12px;
                color: #6c757d;
                margin-top: 4px;
            }

            .activity-details {
                font-size: 13px;
                color: #495057;
                margin-top: 4px;
                word-break: break-word;
            }

            .activity-ip {
                font-size: 11px;
                color: #999;
                margin-top: 4px;
            }
        `;
        document.head.appendChild(style);
    }

    /**
     * Attach click event listeners to activity buttons
     */
    attachEventListeners() {
        // Find all activity buttons and attach click handlers
        document.addEventListener('click', (e) => {
            if (e.target.closest('button[data-activity-user-id]')) {
                const btn = e.target.closest('button[data-activity-user-id]');
                const userId = btn.getAttribute('data-activity-user-id');
                this.openActivity(userId);
            }
        });
    }

    /**
     * Open activity modal for a user
     */
    async openActivity(userId) {
        this.userId = userId;
        this.showModal();
        this.resetContent();
        await this.fetchActivities(userId);
    }

    /**
     * Show the modal
     */
    showModal() {
        const modal = document.getElementById('activityModal');
        if (modal) {
            const bootstrapModal = new (window.bootstrap || window.jQuery.fn.modal).Modal(modal);
            bootstrapModal.show();
        }
    }

    /**
     * Reset modal content
     */
    resetContent() {
        document.getElementById('activityLoadingSpinner').style.display = 'block';
        document.getElementById('activityContent').style.display = 'none';
        document.getElementById('activityError').style.display = 'none';
        document.getElementById('activitiesList').innerHTML = '';
    }

    /**
     * Fetch activities from API
     */
    async fetchActivities(userId) {
        try {
            const response = await fetch(`${this.baseUrl}/${userId}/activity`, {
                method: 'GET',
                headers: {
                    'Content-Type': 'application/json',
                    'Authorization': `Bearer ${this.getAuthToken()}`
                }
            });

            if (!response.ok) {
                throw new Error(`API Error: ${response.status} ${response.statusText}`);
            }

            const data = await response.json();
            this.displayActivities(data);
        } catch (error) {
            console.error('Error fetching activities:', error);
            this.showError(error.message || 'Failed to load activities');
        }
    }

    /**
     * Display activities in the modal
     */
    displayActivities(data) {
        // Update user info
        document.getElementById('activityUserName').textContent = data.userName || 'Unknown';
        document.getElementById('activityFullName').textContent = data.fullName || 'Unknown';
        document.getElementById('activityTotalCount').textContent = data.totalCount || 0;

        // Check if there are activities
        if (!data.activities || data.activities.length === 0) {
            document.getElementById('noActivitiesMessage').style.display = 'block';
            document.getElementById('activitiesList').innerHTML = '';
        } else {
            document.getElementById('noActivitiesMessage').style.display = 'none';
            this.renderActivities(data.activities);
        }

        // Hide loading spinner and show content
        document.getElementById('activityLoadingSpinner').style.display = 'none';
        document.getElementById('activityContent').style.display = 'block';
    }

    /**
     * Render activities as HTML
     */
    renderActivities(activities) {
        const container = document.getElementById('activitiesList');
        container.innerHTML = '';

        // Sort by timestamp descending (newest first)
        activities.sort((a, b) => new Date(b.Timestamp) - new Date(a.Timestamp));

        activities.forEach(activity => {
            const item = this.createActivityElement(activity);
            container.appendChild(item);
        });
    }

    /**
     * Create an activity element
     */
    createActivityElement(activity) {
        const div = document.createElement('div');
        const action = (activity.Action || 'Unknown').toLowerCase();

        div.className = `activity-item ${action}`;
        div.innerHTML = `
            <span class="activity-badge ${action}">${this.formatAction(activity.Action)}</span>
            <strong>${activity.Entity || 'Unknown Entity'}</strong>
            ${activity.EntityId ? ` <small class="text-muted">(ID: ${activity.EntityId})</small>` : ''}
            <div class="activity-time">
                ${this.formatDate(activity.Timestamp)}
            </div>
            ${activity.IpAddress ? `<div class="activity-ip">IP: ${activity.IpAddress}</div>` : ''}
            ${activity.UserName ? `<div class="activity-details">المستخدم: ${activity.UserName}</div>` : ''}
            ${activity.Details ? this.renderDetails(activity.Details) : ''}
        `;
        return div;
    }

    /**
     * Render activity details (field changes)
     */
    renderDetails(details) {
        if (!details || typeof details !== 'string') return '';

        try {
            const parsed = JSON.parse(details);
            let html = '<div class="activity-details" style="margin-top: 8px; padding-top: 8px; border-top: 1px solid #eee;">';

            for (const [field, change] of Object.entries(parsed)) {
                if (change.old !== undefined && change.new !== undefined) {
                    html += `<div><small><strong>${field}:</strong> ${change.old} → ${change.new}</small></div>`;
                }
            }

            html += '</div>';
            return html;
        } catch {
            // If not JSON, return as plain text
            return `<div class="activity-details"><small>${details}</small></div>`;
        }
    }

    /**
     * Format action text for display
     */
    formatAction(action) {
        const actions = {
            'login': 'تسجيل الدخول',
            'logout': 'تسجيل الخروج',
            'create': 'إنشاء',
            'update': 'تحديث',
            'delete': 'حذف',
            'failedlogin': 'فشل تسجيل الدخول'
        };

        return actions[(action || '').toLowerCase()] || action || 'نشاط';
    }

    /**
     * Format date for display
     */
    formatDate(timestamp) {
        const date = new Date(timestamp);
        const now = new Date();
        const diffMs = now - date;
        const diffMins = Math.floor(diffMs / 60000);
        const diffHours = Math.floor(diffMs / 3600000);
        const diffDays = Math.floor(diffMs / 86400000);

        let relative = '';
        if (diffMins < 1) {
            relative = 'الآن';
        } else if (diffMins < 60) {
            relative = `منذ ${diffMins} دقيقة`;
        } else if (diffHours < 24) {
            relative = `منذ ${diffHours} ساعة`;
        } else if (diffDays < 7) {
            relative = `منذ ${diffDays} يوم`;
        }

        const time = date.toLocaleString('ar-SA', {
            year: 'numeric',
            month: '2-digit',
            day: '2-digit',
            hour: '2-digit',
            minute: '2-digit',
            second: '2-digit'
        });

        return `${time} ${relative ? `(${relative})` : ''}`;
    }

    /**
     * Show error message
     */
    showError(message) {
        document.getElementById('activityLoadingSpinner').style.display = 'none';
        document.getElementById('activityContent').style.display = 'none';
        document.getElementById('activityError').style.display = 'block';
        document.getElementById('activityErrorMessage').textContent = message;
    }

    /**
     * Get auth token from localStorage (adjust if your auth mechanism is different)
     */
    getAuthToken() {
        return localStorage.getItem('token') || '';
    }
}

// Initialize when DOM is ready
document.addEventListener('DOMContentLoaded', () => {
    window.userActivityModal = new UserActivityModal();
    window.userActivityModal.init();
});
