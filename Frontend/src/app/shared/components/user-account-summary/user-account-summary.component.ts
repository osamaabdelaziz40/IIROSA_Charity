import { Component, Input } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterModule } from '@angular/router';
import { TranslateModule } from '@ngx-translate/core';
import { User } from '../../../core/models/user.model';
import { FileViewerComponent } from '../file-viewer';

@Component({
  selector: 'app-user-account-summary',
  standalone: true,
  imports: [CommonModule, RouterModule, TranslateModule, FileViewerComponent],
  template: `
    <div class="card mb-4">
      <div class="card-body">
        <div class="row align-items-center">
          <div class="col-auto">
            <div class="avatar avatar-xl mb-3">
              <app-file-viewer
                *ngIf="user.profilePhotoAttachmentId && !photoLoadFailed; else defaultPhoto"
                [attachmentId]="user.profilePhotoAttachmentId"
                [contentType]="'image/jpeg'"
                [alt]="user.fullName"
                [options]="{ imageClass: 'avatar-img rounded-circle' }"
                (error)="photoLoadFailed = true">
              </app-file-viewer>
              <ng-template #defaultPhoto>
                <img src="assets/images/user-avatar.jpg" [alt]="user.fullName" class="avatar-img rounded-circle">
              </ng-template>
            </div>
          </div>
          <div class="col">
            <h3 class="mb-1">{{ user.fullName }}</h3>
            <p class="text-muted mb-2">{{ user.email }}</p>
            <span class="badge badge-primary mr-1" *ngFor="let role of user.roles">{{ role }}</span>
            <span class="badge badge-primary mr-1" *ngIf="!user.roles?.length">{{ 'userManagement.noRolesAssigned' | translate }}</span>
            <span class="badge" [ngClass]="user.isActive ? 'badge-success' : 'badge-danger'">
              {{ (user.isActive ? 'common.active' : 'common.inactive') | translate }}
            </span>
          </div>
          <div class="col-md-auto mt-3 mt-md-0" *ngIf="charityId && charityName">
            <small class="text-muted d-block">{{ 'userProfile.linkedCharity' | translate }}</small>
            <a [routerLink]="['/charities', charityId]">{{ charityName }} <i class="fe fe-arrow-up-right"></i></a>
            <small class="text-muted d-block">{{ 'userProfile.reference' | translate }} {{ charityCode }}</small>
          </div>
        </div>
      </div>
    </div>
  `
})
export class UserAccountSummaryComponent {
  photoLoadFailed = false;
  @Input({ required: true }) user!: User;
  @Input() charityId?: string;
  @Input() charityName?: string;
  @Input() charityCode?: string;
}
