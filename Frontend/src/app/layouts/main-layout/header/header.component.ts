import { Component, Input } from '@angular/core';
import type { MainLayoutComponent } from '../main-layout.component';

@Component({
  selector: 'app-main-layout-header',
  templateUrl: './header.component.html',
  styleUrls: ['./header.component.scss']
})
export class MainLayoutHeaderComponent {
  @Input({ required: true }) layout!: MainLayoutComponent;

  readonly showQuickImpersonation = false;
  readonly showActiveImpersonationSessions = false;
  readonly showImpersonationHistory = false;
}
