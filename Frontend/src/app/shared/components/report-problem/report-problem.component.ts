import { Component } from '@angular/core';
import { FormBuilder, FormGroup, Validators } from '@angular/forms';
import { TranslateService } from '@ngx-translate/core';
import { finalize } from 'rxjs/operators';
import { LookupOption } from '../../../core/models/technical-support.model';
import { NotificationService } from '../../../core/services/notification.service';
import { TechnicalSupportService } from '../../../modules/technical-support/services/technical-support.service';

@Component({
  selector: 'app-report-problem',
  templateUrl: './report-problem.component.html',
  styleUrls: ['./report-problem.component.scss']
})
export class ReportProblemComponent {
  isOpen = false;
  isSubmitting = false;
  currentUrl = '';
  categories: LookupOption[] = [];
  priorities: LookupOption[] = [];

  readonly form: FormGroup;

  constructor(
    private formBuilder: FormBuilder,
    private supportService: TechnicalSupportService,
    private notifications: NotificationService,
    public translate: TranslateService
  ) {
    this.form = this.formBuilder.group({
      description: ['', [Validators.required, Validators.maxLength(4000)]],
      categoryId: [null as number | null, Validators.required],
      priorityId: [null as number | null, Validators.required]
    });
  }

  open(): void {
    this.currentUrl = window.location.href;
    this.isOpen = true;
    if (!this.categories.length || !this.priorities.length) {
      this.supportService.getTicketLookups().subscribe({
        next: lookups => {
          this.categories = lookups.categories || [];
          this.priorities = lookups.priorities || [];
          this.selectDefaultLookups();
        },
        error: () => this.notifications.error(this.translate.instant('reportProblem.lookupError'))
      });
    }
  }

  close(): void {
    if (!this.isSubmitting) {
      this.isOpen = false;
    }
  }

  submit(): void {
    if (this.form.invalid || this.isSubmitting) {
      this.form.markAllAsTouched();
      return;
    }

    const { description, categoryId, priorityId } = this.form.getRawValue();
    if (!description?.trim()) {
      this.form.controls['description'].setErrors({ required: true });
      this.form.controls['description'].markAsTouched();
      return;
    }
    this.isSubmitting = true;
    this.supportService.createTicket({
      title: 'Problem reported from application',
      message: description.trim(),
      categoryId: categoryId!,
      priorityId: priorityId!,
      pageUrl: this.currentUrl,
      browserInfo: this.supportService.detectBrowserInfo(),
      userAction: 'Report a problem'
    }).pipe(finalize(() => this.isSubmitting = false)).subscribe({
      next: () => {
        this.isOpen = false;
        this.form.reset();
        this.selectDefaultLookups();
        this.supportService.notifyTicketsUpdated();
        this.notifications.success(this.translate.instant('reportProblem.success'));
      },
      error: () => this.notifications.error(this.translate.instant('reportProblem.error'))
    });
  }

  private selectDefaultLookups(): void {
    const categoryId = this.categories.find(item => item.isActive !== false)?.id ?? null;
    const priority = this.priorities.find(item => item.isActive !== false && /normal|medium/i.test(item.nameEn || item.name))
      || this.priorities.find(item => item.isActive !== false);
    this.form.patchValue({
      categoryId,
      priorityId: priority?.id ?? null
    });
  }
}
