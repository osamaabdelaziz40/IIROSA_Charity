import { Component, Input } from '@angular/core';

@Component({
  selector: 'app-main-layout-footer',
  templateUrl: './footer.component.html'
})
export class MainLayoutFooterComponent {
  @Input({ required: true }) currentYear!: number;
  @Input({ required: true }) appVersion!: string;
}
