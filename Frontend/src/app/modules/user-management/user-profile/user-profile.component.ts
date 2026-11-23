import { Component, OnInit } from '@angular/core';
import { FormBuilder, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { CommonModule } from '@angular/common';
import { RouterModule } from '@angular/router';
import { TranslateModule } from '@ngx-translate/core';
import { NotificationService } from '../../../core/services/notification.service';
import { AuthService } from '../../../core/services/auth.service';
import { UserManagementService } from '../services/user-management.service';
import { CharityService } from '../../charities/services/charity.service';
import { User } from '../../../core/models/user.model';
import { CharityDto } from '../../charities/models/charity.model';
import { PageHeaderComponent } from '../../../shared/components/page-header/page-header.component';
import { BreadcrumbComponent, BreadcrumbItem } from '../../../shared/components';

@Component({
  selector: 'app-user-profile',
  standalone: true,
  imports: [CommonModule, RouterModule, ReactiveFormsModule, TranslateModule, PageHeaderComponent, BreadcrumbComponent],
  templateUrl: './user-profile.component.html',
  styleUrls: ['./user-profile.component.scss']
})
export class UserProfileComponent implements OnInit {
  user?: User;
  charity?: CharityDto;
  loading = true;
  error = '';
  editing = false;
  saving = false;
  profileForm: FormGroup;
  breadcrumbs: BreadcrumbItem[] = [
    { label: 'common.home', url: '/dashboard' },
    { label: 'common.profile' }
  ];

  constructor(
    private auth: AuthService,
    private users: UserManagementService,
    private charities: CharityService,
    private fb: FormBuilder,
    private notification: NotificationService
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
      this.error = 'Unable to identify the signed-in user.';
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
      error: () => { this.error = 'Unable to load your profile.'; this.loading = false; }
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
        this.notification.success('Profile updated successfully');
      },
      error: err => {
        this.saving = false;
        this.notification.error(err?.error?.message || 'Failed to update profile');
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

  get userFields(): { label: string; value: unknown }[] {
    if (!this.user) return [];
    return [
      { label: 'Full name', value: this.user.fullName },
      { label: 'Username', value: this.user.userName },
      { label: 'Email', value: this.user.email },
      { label: 'Phone number', value: this.user.phoneNumber },
      { label: 'Roles', value: this.user.roles?.join(', ') },
      { label: 'Status', value: this.user.isActive ? 'Active' : 'Inactive' },
      { label: 'Email verified', value: this.user.emailConfirmed === undefined ? undefined : (this.user.emailConfirmed ? 'Yes' : 'No') },
      { label: 'Preferred language', value: this.user.preferredNotificationLanguage },
      { label: 'Country ID', value: this.user.countryId },
      { label: 'Created on', value: this.user.createdOn },
      { label: 'Updated on', value: this.user.updatedOn },
      { label: 'User ID', value: this.user.id }
    ];
  }

  get charityFields(): { label: string; value: unknown }[] {
    if (!this.charity) return [];
    const c = this.charity;
    return [
      { label: 'Reference code', value: c.code }, { label: 'Type', value: c.ngoType },
      { label: 'Address', value: [c.address, c.streetName, c.village, c.city, c.postalCode].filter(Boolean).join(', ') },
      { label: 'Country', value: c.countryName || c.countryId }, { label: 'Region', value: c.regionName || c.regionId },
      { label: 'Center', value: c.centerName || c.centerId }, { label: 'Email', value: c.email },
      { label: 'Phone', value: c.phone }, { label: 'Secondary phone', value: c.phone2 },
      { label: 'Home phone', value: c.homePhone }, { label: 'Fax', value: c.fax },
      { label: 'Mailbox', value: c.mailBox }, { label: 'Map location', value: c.ngoMapLocation },
      { label: 'Bank', value: c.bankName || c.bankId }, { label: 'Bank account', value: c.bankAccount },
      { label: 'IBAN', value: c.iban }, { label: 'Chairperson', value: c.bossName },
      { label: 'Chairperson job title', value: c.bossJobName }, { label: 'Chairperson phones', value: [c.bossPhone1, c.bossPhone2].filter(Boolean).join(', ') },
      { label: 'Responsible job title', value: c.responsibleJobName }, { label: 'Responsible phones', value: [c.responsiblePhone1, c.responsiblePhone2].filter(Boolean).join(', ') },
      { label: 'Receiving donations', value: c.receivingDonations ? 'Yes' : 'No' },
      { label: 'Status', value: c.isActive ? 'Active' : 'Inactive' },
      { label: 'Locked', value: c.isLocked ? 'Yes' : 'No' }, { label: 'Notes', value: c.notes },
      { label: 'Created on', value: c.createdOn }, { label: 'Modified on', value: c.modifiedOn },
      { label: 'Family count', value: c.familyCount }, { label: 'Orphan count', value: c.orphanCount },
      { label: 'Charity ID', value: c.id }
    ];
  }
}
