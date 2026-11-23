import { TranslateModule } from '@ngx-translate/core';
import { Component } from '@angular/core';
import { CommonModule } from '@angular/common';

@Component({ selector: 'lp-faq', standalone: true, imports: [CommonModule, TranslateModule], templateUrl: './faq.component.html', styleUrls: ['./faq.component.scss'] })
export class FaqComponent {opened=0;faqs=[{q:'landing.how_can_i_support_iirosa',a:'landing.you_can_support_a_campaign_volunteer_your_time_or_share_our_work_with'},{q:'landing.how_do_you_choose_the_projects_you_support',a:'landing.our_teams_listen_to_communities_and_work_with_local_partners_to_unders'},{q:'landing.can_i_volunteer_with_your_organization',a:'landing.yes_we_welcome_people_with_different_skills_and_availability_reach_out'},{q:'landing.where_can_i_learn_more_about_your_impact',a:'landing.our_annual_reviews_and_financial_reports_are_available_in_the_transpar'}]; }
