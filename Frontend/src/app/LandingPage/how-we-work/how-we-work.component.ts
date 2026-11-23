import { TranslateModule } from '@ngx-translate/core';
import { Component } from '@angular/core';
import { CommonModule } from '@angular/common';

@Component({ selector: 'lp-workflow', standalone: true, imports: [CommonModule, TranslateModule], templateUrl: './how-we-work.component.html', styleUrls: ['./how-we-work.component.scss'] })
export class WorkflowComponent {steps=[{n:'01',title:'landing.you_make_it_possible',text:'landing.your_generosity_and_time_give_a_community_project_its_start'},{n:'02',title:'landing.we_listen_and_plan',text:'landing.local_teams_identify_needs_and_shape_a_practical_response'},{n:'03',title:'landing.support_reaches_people',text:'landing.we_work_with_trusted_partners_to_deliver_help_with_dignity'},{n:'04',title:'landing.we_share_the_impact',text:'landing.updates_and_reports_show_what_your_kindness_made_possible'}];}
