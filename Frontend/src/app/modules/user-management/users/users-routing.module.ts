import { NgModule } from '@angular/core';
import { RouterModule, Routes } from '@angular/router';
import { UserListComponent } from './user-list/user-list.component';
import { UserDetailComponent } from './user-detail/user-detail.component';
import { UserFormComponent } from './user-form/user-form.component';
import { RoleAssignmentDialogComponent } from '../roles/role-assignment-dialog/role-assignment-dialog.component';
import { PermissionGuard } from '../../../core/guards/permission.guard';

const routes: Routes = [
  {
    path: '',
    component: UserListComponent,
    pathMatch: 'full',
    canActivate: [PermissionGuard],
    data: { permission: 'users.view' }
  },
  {
    path: 'create',
    component: UserFormComponent,
    canActivate: [PermissionGuard],
    data: { permission: 'users.create' }
  },
  {
    path: ':id',
    component: UserDetailComponent,
    canActivate: [PermissionGuard],
    data: { permission: 'users.view' }
  },
  {
    path: ':id/edit',
    component: UserFormComponent,
    canActivate: [PermissionGuard],
    data: { permission: 'users.edit' }
  },
  {
    path: ':id/roles',
    component: RoleAssignmentDialogComponent,
    canActivate: [PermissionGuard],
    data: { permission: 'users.permissions' }
  }
];

@NgModule({
  imports: [RouterModule.forChild(routes)],
  exports: [RouterModule]
})
export class UsersRoutingModule {}
