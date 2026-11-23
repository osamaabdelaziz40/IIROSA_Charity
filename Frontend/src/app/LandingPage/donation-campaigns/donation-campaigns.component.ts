import { TranslateModule } from '@ngx-translate/core';
import { Component } from '@angular/core';
import { CommonModule } from '@angular/common';

@Component({ selector: 'lp-campaigns', standalone: true, imports: [CommonModule, TranslateModule], templateUrl: './donation-campaigns.component.html', styleUrls: ['./donation-campaigns.component.scss'] })
export class CampaignsComponent {campaigns=[{tag:'landing.education',title:'landing.a_classroom_for_every_child',description:'landing.give_children_the_tools_and_welcoming_spaces_they_need_to_learn_and_gr',raised:'EGP 186,400',goal:'EGP 250,000',percent:74,image:'/assets/LandingPage/img/img_sm_1.jpg'},{tag:'landing.family_care',title:'landing.warmth_for_every_home',description:'landing.help_families_meet_essential_needs_and_make_home_a_little_safer',raised:'EGP 92,750',goal:'EGP 150,000',percent:62,image:'/assets/LandingPage/img/img_sm_2.jpg'},{tag:'landing.community',title:'landing.a_fresh_start_together',description:'landing.support_practical_skills_and_opportunities_for_a_more_secure_future',raised:'EGP 142,000',goal:'EGP 200,000',percent:71,image:'/assets/LandingPage/img/img_sm_3.jpg'}]; }
