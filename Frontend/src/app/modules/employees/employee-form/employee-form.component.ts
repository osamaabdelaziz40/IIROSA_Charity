import { Component, OnDestroy, OnInit, ViewChildren, QueryList } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormBuilder, FormGroup, Validators, ReactiveFormsModule } from '@angular/forms';
import { ActivatedRoute, Router } from '@angular/router';
import { first, Subscription } from 'rxjs';
import { EmployeeService } from '../services/employee.service';
import { NotificationService } from '../../../core/services/notification.service';
import {
  Employee,
  CreateEmployeeRequest,
  UpdateEmployeeRequest,
  DepartmentLookup,
  RoleListItem
} from '../../../core/models/employee.model';
import { TranslateModule, TranslateService } from '@ngx-translate/core';
import { PageHeaderComponent } from '../../../shared/components/page-header/page-header.component';
import { BreadcrumbComponent, BreadcrumbItem, DropDownComponent, CollapsibleCardComponent } from '../../../shared/components';
import { LoadingComponent } from '../../../shared/components/loading/loading.component';
import { employeeUserNameUniqueValidator, passwordStrengthValidator } from '../../../shared/validators';

@Component({
  selector: 'app-employee-form',
  standalone: true,
  imports: [CommonModule, ReactiveFormsModule, TranslateModule, PageHeaderComponent, BreadcrumbComponent, LoadingComponent, DropDownComponent, CollapsibleCardComponent],
  templateUrl: './employee-form.component.html',
  styleUrls: ['./employee-form.component.scss']
})
export class EmployeeFormComponent implements OnInit, OnDestroy {
  employeeForm: FormGroup;
  loading = false;
  isEditMode = false;
  hasExistingAccount = false;
  employeeId?: string;
  allDepartments: DepartmentLookup[] = [];
  allRoles: RoleListItem[] = [];

  // Collapsible section cards — opened programmatically after a failed submit
  // so invalid fields hidden in collapsed cards are revealed
  @ViewChildren(CollapsibleCardComponent) collapsibleCards?: QueryList<CollapsibleCardComponent>;

  // Select2 option arrays ({id, name}) fed to app-drop-down.
  departmentOptions: Array<{ id: number; name: string }> = [];
  roleOptions: Array<{ id: string; name: string }> = [];
  genderOptions: Array<{ id: string; name: string }> = [];

  /** Rebuilds translated gender labels on language switch; torn down in ngOnDestroy. */
  private langChangeSubscription?: Subscription;
  private loginUserToggleSubscription?: Subscription;

  /** True while waiting for the email availability check to settle; see onSubmit(). */
  awaitingValidation = false;
  /** Held so it can be torn down; see the PENDING branch of onSubmit(). */
  private pendingValidationSubscription?: Subscription;

  pageActions = [
    {
      label: 'common.back',
      type: 'secondary',
      icon: 'fe-arrow-left',
      click: () => this.goBack()
    },
    {
      label: 'common.save',
      type: 'primary',
      icon: 'fe-save',
      click: () => this.onSubmit()
    }
  ];

  breadcrumbs: BreadcrumbItem[] = [
    { label: 'common.home', url: '/dashboard' },
    { label: 'employees.title', url: '/employees' },
    { label: 'employees.addEmployee' }
  ];

  constructor(
    private fb: FormBuilder,
    private route: ActivatedRoute,
    private router: Router,
    private employeeService: EmployeeService,
    private notification: NotificationService,
    private translate: TranslateService
  ) {
    this.employeeForm = this.createForm();
  }

  ngOnInit(): void {
    this.loadRoles();
    this.loadDepartments();
    this.initializeGenderOptions();

    // Gender labels are pre-translated (app-drop-down renders raw text), so a
    // language switch needs a rebuild — the translate pipe can't refresh them.
    this.langChangeSubscription = this.translate.onLangChange.subscribe(() => {
      this.initializeGenderOptions();
    });

    // Toggle login-account validators when the user checks/unchecks "Is employee a login user?"
    this.loginUserToggleSubscription = this.employeeForm.get('createUserAccount')?.valueChanges.subscribe((enabled: boolean) => {
      this.updateAccountValidators(!!enabled);
    });

    this.employeeId = this.route.snapshot.params['id'];
    if (this.employeeId) {
      this.isEditMode = true;
      this.breadcrumbs = [
        { label: 'common.home', url: '/dashboard' },
        { label: 'employees.title', url: '/employees' },
        { label: 'employees.editEmployee' }
      ];
      this.loadEmployeeData();
    }
  }

  ngOnDestroy(): void {
    this.pendingValidationSubscription?.unsubscribe();
    this.langChangeSubscription?.unsubscribe();
    this.loginUserToggleSubscription?.unsubscribe();
  }

  get showAccountFields(): boolean {
    return this.hasExistingAccount || !!this.employeeForm.get('createUserAccount')?.value;
  }

  createForm(): FormGroup {
    return this.fb.group({
      // Default unchecked: adding an employee creates only an Employee record unless
      // the operator opts in to creating a login account.
      createUserAccount: [false],
      email: [''],
      password: [''],
      fullName: ['', [Validators.required, Validators.minLength(3)]],
      code: [''],
      position: ['', Validators.required],
      departmentId: [null],
      phoneNumber: [''],
      dateOfBirth: [''],
      gender: [''],
      address: [''],
      hireDate: [new Date().toISOString().split('T')[0], Validators.required],
      salary: ['', [Validators.min(0)]],
      notes: [''],
      role: ['']
    });
  }

  private updateAccountValidators(enabled: boolean): void {
    const emailCtrl = this.employeeForm.get('email');
    const passwordCtrl = this.employeeForm.get('password');
    const roleCtrl = this.employeeForm.get('role');

    if (enabled) {
      emailCtrl?.setValidators([Validators.required, Validators.email]);
      emailCtrl?.setAsyncValidators([employeeUserNameUniqueValidator(
        this.employeeService,
        () => this.employeeId
      )]);
      if (!this.isEditMode || !this.hasExistingAccount) {
        passwordCtrl?.setValidators([Validators.required, passwordStrengthValidator(3)]);
      } else {
        passwordCtrl?.clearValidators();
        passwordCtrl?.setValue('');
      }
      roleCtrl?.setValidators([Validators.required]);
    } else {
      emailCtrl?.clearValidators();
      emailCtrl?.clearAsyncValidators();
      emailCtrl?.setValue('');
      emailCtrl?.markAsPristine();
      emailCtrl?.markAsUntouched();

      passwordCtrl?.clearValidators();
      passwordCtrl?.setValue('');
      passwordCtrl?.markAsPristine();
      passwordCtrl?.markAsUntouched();

      roleCtrl?.clearValidators();
      roleCtrl?.setValue('');
      roleCtrl?.markAsPristine();
      roleCtrl?.markAsUntouched();
    }

    emailCtrl?.updateValueAndValidity();
    passwordCtrl?.updateValueAndValidity();
    roleCtrl?.updateValueAndValidity();
  }

  /** Gender ids are the API values ('Male'/'Female'); names are translated labels. */
  initializeGenderOptions(): void {
    this.genderOptions = [
      { id: 'Male', name: this.translate.instant('employees.male') },
      { id: 'Female', name: this.translate.instant('employees.female') }
    ];
  }

  loadDepartments(): void {
    this.employeeService.getDepartments().subscribe({
      next: (departments: DepartmentLookup[]) => {
        this.allDepartments = departments;
        this.departmentOptions = departments.map(dept => ({ id: dept.id, name: this.departmentLabel(dept) }));
      },
      error: () => {
        // No static fallback: an unreachable lookup must be visible as an empty select,
        // not silently replaced with a hard-coded list that drifts from the database.
        this.allDepartments = [];
        this.departmentOptions = [];
        this.notification.warning(this.translate.instant('employees.departmentsLoadFailed'));
      }
    });
  }

  loadRoles(): void {
    this.employeeService.getRoles().subscribe({
      next: (roles: RoleListItem[]) => {
        this.allRoles = roles;
        // Role control holds the role NAME (what the API filters/echo), not its id.
        this.roleOptions = roles.map(role => ({ id: role.name, name: this.roleLabel(role) }));
      },
      error: () => {
        this.allRoles = [];
        this.roleOptions = [];
        this.notification.warning(this.translate.instant('employees.rolesLoadFailed'));
      }
    });
  }

  loadEmployeeData(): void {
    this.loading = true;
    this.employeeService.getEmployeeById(this.employeeId!).subscribe({
      next: (employee: Employee) => {
        this.hasExistingAccount = !!employee.hasAccount;
        this.employeeForm.patchValue({
          createUserAccount: this.hasExistingAccount,
          email: employee.email || '',
          fullName: employee.fullName || '',
          code: employee.code || '',
          position: employee.position || '',
          departmentId: employee.departmentId ?? null,
          phoneNumber: employee.phoneNumber || '',
          dateOfBirth: employee.dateOfBirth ? employee.dateOfBirth.split('T')[0] : '',
          gender: employee.gender || '',
          address: employee.address || '',
          hireDate: employee.hireDate ? employee.hireDate.split('T')[0] : '',
          salary: employee.salary ?? '',
          notes: employee.notes || '',
          role: employee.roles && employee.roles.length > 0 ? employee.roles[0] : ''
        }, { emitEvent: false });
        this.updateAccountValidators(this.hasExistingAccount);
        this.loading = false;
      },
      error: (error: any) => {
        console.error('Error loading employee:', error);
        this.notification.error(this.translate.instant('employees.employeeLoadFailed'));
        // Do not leave the create-only required password wedging a form we failed to populate
        this.employeeForm.get('password')?.clearValidators();
        this.employeeForm.get('password')?.setValue('');
        this.employeeForm.get('password')?.updateValueAndValidity();
        this.loading = false;
      }
    });
  }

  onSubmit(): void {
    // A control whose async validator is still running is PENDING, not INVALID, so the guard
    // below would let the save through and bypass the availability check entirely. Wait for
    // the pending validators to settle, then re-enter.
    if (this.employeeForm.pending) {
      if (this.awaitingValidation) {
        return;
      }

      this.awaitingValidation = true;
      this.loading = true;

      this.pendingValidationSubscription = this.employeeForm.statusChanges
        .pipe(first(status => status !== 'PENDING'))
        .subscribe(() => {
          this.awaitingValidation = false;
          this.loading = false;
          this.onSubmit();
        });
      return;
    }

    if (this.employeeForm.invalid) {
      this.employeeForm.markAllAsTouched();
      // Reveal the collapsed cards hiding the invalid fields
      this.collapsibleCards?.forEach(card => card.open());
      this.notification.error(this.translate.instant('validation.fixErrors'));
      return;
    }

    const formValue = this.employeeForm.value;
    this.loading = true;

    if (this.isEditMode) {
      const roleDirty = this.employeeForm.get('role')?.dirty ?? false;
      const creatingAccount = !this.hasExistingAccount && !!formValue.createUserAccount;
      const request: UpdateEmployeeRequest = {
        createUserAccount: creatingAccount,
        email: this.showAccountFields ? formValue.email : null,
        password: creatingAccount ? formValue.password : null,
        fullName: formValue.fullName,
        code: formValue.code || undefined,
        position: formValue.position,
        departmentId: formValue.departmentId ?? null,
        phoneNumber: formValue.phoneNumber ?? null,
        dateOfBirth: formValue.dateOfBirth || null,
        gender: formValue.gender || null,
        address: formValue.address ?? null,
        hireDate: formValue.hireDate,
        salary: formValue.salary !== '' ? formValue.salary : null,
        notes: formValue.notes ?? null,
        roles: creatingAccount
          ? (formValue.role ? [formValue.role] : [])
          : (roleDirty ? (formValue.role ? [formValue.role] : []) : undefined)
      };

      this.employeeService.updateEmployee(this.employeeId!, request).subscribe({
        next: () => {
          this.notification.success(this.translate.instant('employees.employeeUpdated'));
          this.router.navigate(['/employees']);
          this.loading = false;
        },
        error: (error: any) => {
          console.error('Error updating employee:', error);
          this.notification.error(error?.error?.message || this.translate.instant('employees.employeeUpdateFailed'));
          this.loading = false;
        }
      });
    } else {
      const createAccount = !!formValue.createUserAccount;
      const request: CreateEmployeeRequest = {
        createUserAccount: createAccount,
        email: createAccount ? formValue.email : null,
        password: createAccount ? formValue.password : null,
        fullName: formValue.fullName,
        code: formValue.code || undefined,
        position: formValue.position,
        departmentId: formValue.departmentId ?? null,
        phoneNumber: formValue.phoneNumber || undefined,
        dateOfBirth: formValue.dateOfBirth || undefined,
        gender: formValue.gender || undefined,
        address: formValue.address || undefined,
        hireDate: formValue.hireDate,
        salary: formValue.salary !== '' ? formValue.salary : null,
        notes: formValue.notes || undefined,
        roles: createAccount && formValue.role ? [formValue.role] : []
      };

      this.employeeService.createEmployee(request).subscribe({
        next: () => {
          this.notification.success(this.translate.instant('employees.employeeCreated'));
          this.router.navigate(['/employees']);
          this.loading = false;
        },
        error: (error: any) => {
          console.error('Error creating employee:', error);
          this.notification.error(error?.error?.message || this.translate.instant('employees.employeeCreateFailed'));
          this.loading = false;
        }
      });
    }
  }

  goBack(): void {
    this.router.navigate(['/employees']);
  }

  isFieldInvalid(field: string): boolean {
    const formControl = this.employeeForm.get(field);
    return formControl ? formControl.invalid && (formControl.dirty || formControl.touched) : false;
  }

  /** Bilingual display name for a lookup row — Arabic first (RTL-first platform). */
  departmentLabel(dept: DepartmentLookup): string {
    return dept.nameAr || dept.nameEn || dept.name;
  }

  roleLabel(role: RoleListItem): string {
    return role.displayNameAr || role.displayNameEn || role.name;
  }
}
