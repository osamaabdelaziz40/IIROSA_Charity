import { TranslateModule } from '@ngx-translate/core';
import { Component } from '@angular/core';
import { CommonModule } from '@angular/common';

@Component({ selector: 'lp-news', standalone: true, imports: [CommonModule, TranslateModule], templateUrl: './latest-news-events.component.html', styleUrls: ['./latest-news-events.component.scss'] })
export class NewsComponent {news=[{date:'landing.18_oct_2025',type:'landing.community',title:'landing.a_day_of_care_connection_and_new_beginnings',text:'landing.neighbors_came_together_for_a_day_filled_with_practical_support_and_sh',image:'/assets/LandingPage/img/img_sm_3.jpg'},{date:'landing.02_nov_2025',type:'landing.upcoming_event',title:'landing.join_us_for_our_annual_community_gathering',text:'landing.an_open_invitation_to_celebrate_what_we_can_achieve_when_we_show_up_to',image:'/assets/LandingPage/img/img_sq_6.jpg'},{date:'landing.12_nov_2025',type:'landing.field_notes',title:'landing.making_room_for_every_young_learner',text:'landing.meet_the_volunteers_helping_local_students_find_confidence_in_the_clas',image:'/assets/LandingPage/img/img_sq_3.jpg'}]; }
