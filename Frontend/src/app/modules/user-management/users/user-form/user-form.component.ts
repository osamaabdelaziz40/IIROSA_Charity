import { Component, OnInit, ViewChildren, QueryList } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormBuilder, FormGroup, Validators, ReactiveFormsModule } from '@angular/forms';
import { ActivatedRoute, Router } from '@angular/router';
import { UserManagementService } from '../../services/user-management.service';
import { CharityService } from '../../../charities/services/charity.service';
import { NotificationService } from '../../../../core/services/notification.service';
import { User, CreateUserRequest, UpdateUserRequest } from '../../../../core/models/user.model';
import { Role } from '../../../../core/models/role.model';
import { ApiResponse } from '../../../../core/models/common.model';
import { Observable } from 'rxjs';
import { PageHeaderComponent } from '../../../../shared/components/page-header/page-header.component';
import { LoadingComponent } from '../../../../shared/components/loading/loading.component';
import { TranslateModule, TranslateService } from '@ngx-translate/core';
import { BreadcrumbComponent, BreadcrumbItem, CollapsibleCardComponent } from '../../../../shared/components';
import { DropDownComponent } from '../../../../shared/components/drop-down/drop-down.component';
import { SharedModule } from '../../../../shared/shared.module';
import { AttachmentDto } from '../../../../shared/models';
import { AttachmentFileType } from '../../../../shared/components/attachment-input/attachment-input.component';

@Component({
  selector: 'app-user-form',
  standalone: true,
  imports: [CommonModule, ReactiveFormsModule, PageHeaderComponent, LoadingComponent, TranslateModule, BreadcrumbComponent, DropDownComponent, SharedModule],
  templateUrl: './user-form.component.html',
  styleUrls: ['./user-form.component.scss']
})
export class UserFormComponent implements OnInit {
  // Breadcrumb items
  breadcrumbs: BreadcrumbItem[] = [
    { label: 'common.home', url: '/dashboard' },
    { label: 'userManagement.title', url: '/user-management/users' }
  ];

  get breadcrumbsWithAction(): BreadcrumbItem[] {
    return [
      ...this.breadcrumbs,
      { label: this.isEdit ? 'userManagement.editUser' : 'userManagement.addUser' }
    ];
  }
  userForm: FormGroup;
  loading = false;
  submitting = false;
  loadingRoles = false;
  loadingCharities = false;
  isCharityRoleSelected = false;
  isEdit = false;
  userId?: string;
  allRoles: Role[] = [];
  submitted = false;
  profilePhotoAttachmentId: string | null = null;
  profilePhotoAttachments: AttachmentDto[] = [];
  profilePhotoChanged = false;

  // Dropdown data for roles
  rolesDropdownData: Array<{ id: string; name: string }> = [];
  // Dropdown data for charities
  charitiesDropdownData: Array<{ id: string; name: string }> = [];

  // Collapsible section cards — opened programmatically after a failed submit
  // so invalid fields hidden in collapsed cards are revealed
  @ViewChildren(CollapsibleCardComponent) collapsibleCards?: QueryList<CollapsibleCardComponent>;

  pageActions = [
    {
      label: 'common.back',
      type: 'secondary',
      icon: 'fe-arrow-left',
      click: () => this.cancel()
    }
  ];

  constructor(
    private fb: FormBuilder,
    private route: ActivatedRoute,
    private router: Router,
    private userManagementService: UserManagementService,
    private charityService: CharityService,
    private notification: NotificationService,
    private translate: TranslateService
  ) {
    this.userForm = this.fb.group({
      fullName: ['', Validators.required],
      email: ['', [Validators.required, Validators.email]],
      phoneNumber: [''],
      roles: [[], Validators.required],
      charityId: [null],
      isActive: [true],
      password: [''],
      profilePhoto: [[]]
    });
  }

  ngOnInit() {
    // Page actions are now directly bound

    this.userId = this.route.snapshot.params['id'];

    // Listen to role changes to conditionally require charity selection
    this.userForm.get('roles')?.valueChanges.subscribe(roles => {
      this.updateCharityValidation(roles);
    });

    if (this.userId) {
      this.isEdit = true;
      this.loadRolesAndUser();
    } else {
      this.loadRoles();
      // For new users, password is required
      this.userForm.get('password')?.setValidators([Validators.required, Validators.minLength(6)]);
    }
  }

  // Getter for easy access to form fields
  get f() {
    return this.userForm.controls;
  }

  loadRoles() {
    this.loadingRoles = true;
    this.userManagementService.getAllRoles().subscribe({
      next: (roles: Role[]) => {
        this.allRoles = roles;
        this.rolesDropdownData = roles.map(role => ({ id: role.name, name: role.name }));
        this.loadingRoles = false;
      },
      error: (error: any) => {
        console.error('Error loading roles:', error);
        this.loadingRoles = false;
        // Fallback to static roles if backend fails
        this.allRoles = [
          { id: '1', name: 'SuperAdmin', description: 'Full system access', isSystemRole: true, userCount: 0, permissions: [] },
          { id: '2', name: 'Admin', description: 'Organization management', isSystemRole: true, userCount: 0, permissions: [] },
          { id: '3', name: 'Charity', description: 'Charity operations', isSystemRole: true, userCount: 0, permissions: [] },
          { id: '4', name: 'Accountant', description: 'Financial management', isSystemRole: true, userCount: 0, permissions: [] },
          { id: '5', name: 'FinancialOfficer', description: 'Financial oversight', isSystemRole: true, userCount: 0, permissions: [] }
        ];
        this.rolesDropdownData = this.allRoles.map(role => ({ id: role.name, name: role.name }));
      }
    });
  }

  loadRolesAndUser() {
    // Load roles first, then load user data
    this.loadingRoles = true;
    this.userManagementService.getAllRoles().subscribe({
      next: (roles: Role[]) => {
        this.allRoles = roles;
        this.rolesDropdownData = roles.map(role => ({ id: role.name, name: role.name }));
        this.loadingRoles = false;
        // After roles are loaded, load user data
        this.loadUser();
      },
      error: (error: any) => {
        console.error('Error loading roles:', error);
        this.loadingRoles = false;
        // Fallback to static roles if backend fails
        this.allRoles = [
          { id: '1', name: 'SuperAdmin', description: 'Full system access', isSystemRole: true, userCount: 0, permissions: [] },
          { id: '2', name: 'Admin', description: 'Organization management', isSystemRole: true, userCount: 0, permissions: [] },
          { id: '3', name: 'Charity', description: 'Charity operations', isSystemRole: true, userCount: 0, permissions: [] },
          { id: '4', name: 'Accountant', description: 'Financial management', isSystemRole: true, userCount: 0, permissions: [] },
          { id: '5', name: 'FinancialOfficer', description: 'Financial oversight', isSystemRole: true, userCount: 0, permissions: [] }
        ];
        this.rolesDropdownData = this.allRoles.map(role => ({ id: role.name, name: role.name }));
        this.loadUser();
      }
    });
  }

  loadCharities(): void {
    this.loadingCharities = true;
    this.charityService.getCharities({ pageNumber: 1, pageSize: 1000 }).subscribe({
      next: (response) => {
        this.charitiesDropdownData = (response.items || []).map(c => ({ id: c.id, name: c.name }));
        this.loadingCharities = false;
      },
      error: (error) => {
        console.error('Error loading charities:', error);
        this.loadingCharities = false;
      }
    });
  }

  updateCharityValidation(roles: string[] | null): void {
    const hasCharity = Array.isArray(roles) && roles.includes('Charity');
    this.isCharityRoleSelected = hasCharity;
    const charityControl = this.userForm.get('charityId');
    if (hasCharity) {
      charityControl?.setValidators([Validators.required]);
      if (this.charitiesDropdownData.length === 0 && !this.loadingCharities) {
        this.loadCharities();
      }
    } else {
      charityControl?.clearValidators();
      charityControl?.setValue(null);
    }
    charityControl?.updateValueAndValidity();
  }

  loadUser() {
    this.loading = true;
    this.userManagementService.getUserById(this.userId!).subscribe({
      next: (user: User) => {
        // Filter user roles to only include roles that exist in available roles
        const userRoles = (user.roles || []).filter((role: string) =>
          this.allRoles.some(availableRole => availableRole.name === role)
        );

        this.userForm.patchValue({
          fullName: user.fullName,
          email: user.email,
          phoneNumber: user.phoneNumber || '',
          roles: userRoles,
          charityId: user.charityId || null,
          isActive: user.isActive
        });
        this.profilePhotoAttachmentId = user.profilePhotoAttachmentId || null;
        this.updateCharityValidation(userRoles);
        this.loading = false;
      },
      error: () => {
        this.notification.error('Failed to load user');
        this.loading = false;
      }
    });
  }

  onSubmit() {
    this.submitted = true;
    if (this.userForm.invalid) {
      this.markFormGroupTouched(this.userForm);
      // Reveal the collapsed cards hiding the invalid fields
      this.collapsibleCards?.forEach(card => card.open());
      this.notification.error(this.translate.instant('userManagement.fixValidationErrors'));
      return;
    }

    this.submitting = true;

    if (this.isEdit) {
      const updateRequest: UpdateUserRequest = {
        fullName: this.f['fullName'].value,
        email: this.f['email'].value,
        phoneNumber: this.f['phoneNumber'].value,
        roles: this.f['roles'].value,
        isActive: this.f['isActive'].value,
        charityId: this.isCharityRoleSelected ? this.f['charityId'].value : undefined,
        profilePhotoAttachmentId: this.profilePhotoAttachmentId,
        profilePhotoChanged: this.profilePhotoChanged
      };

      this.userManagementService.updateUser(this.userId!, updateRequest).subscribe({
        next: () => {
          this.notification.success('User updated successfully');
          this.router.navigate(['/user-management/users']);
        },
        error: (error: any) => {
          this.notification.error(error.error?.message || 'Operation failed');
          this.submitting = false;
        }
      });
    } else {
      const createRequest: CreateUserRequest = {
        fullName: this.f['fullName'].value,
        email: this.f['email'].value,
        phoneNumber: this.f['phoneNumber'].value,
        roles: this.f['roles'].value,
        password: this.f['password'].value || 'P@ssw0rd@2022',
        charityId: this.isCharityRoleSelected ? this.f['charityId'].value : undefined,
        profilePhotoAttachmentId: this.profilePhotoAttachmentId || undefined
      };

      this.userManagementService.createUser(createRequest).subscribe({
        next: () => {
          this.notification.success('User created successfully');
          this.router.navigate(['/user-management/users']);
        },
        error: (error: any) => {
          this.notification.error(error.error?.message || 'Operation failed');
          this.submitting = false;
        }
      });
    }
  }

  cancel() {
    this.router.navigate(['/user-management/users']);
  }

  onProfilePhotoIdChange(id: string | null): void {
    this.profilePhotoAttachmentId = id;
    this.profilePhotoChanged = true;
  }

  onProfilePhotoAttachmentsChange(attachments: AttachmentDto[]): void {
    this.profilePhotoAttachments = attachments;
  }

  readonly attachmentFileType = AttachmentFileType;

  /** Mark all fields as touched so invalid feedback renders */
  private markFormGroupTouched(formGroup: FormGroup): void {
    Object.keys(formGroup.controls).forEach(key => {
      formGroup.get(key)?.markAsTouched();
    });
  }
}
