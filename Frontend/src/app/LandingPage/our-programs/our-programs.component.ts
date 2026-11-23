import { TranslateModule } from '@ngx-translate/core';
import { Component } from '@angular/core';
import { CommonModule } from '@angular/common';

@Component({ selector: 'lp-programs', standalone: true, imports: [CommonModule, TranslateModule], templateUrl: './our-programs.component.html', styleUrls: ['./our-programs.component.scss'] })
export class ProgramsComponent {items=[{icon:'♡',label:'landing.care_wellbeing',title:'landing.family_support',text:'landing.essential_help_and_compassionate_care_for_families_navigating_difficul',image:'/assets/LandingPage/img/img_sm_2.jpg'},{icon:'⌂',label:'landing.a_place_to_call_home',title:'landing.safe_housing',text:'landing.building_safer_homes_and_stronger_foundations_for_families_to_flourish',image:'/assets/LandingPage/img/img_sq_2.jpg'},{icon:'✎',label:'landing.learning_for_all',title:'landing.education',text:'landing.creating_access_to_learning_school_supplies_and_brighter_possibilities',image:'/assets/LandingPage/img/img_sq_3.jpg'},{icon:'✳',label:'landing.help_when_it_matters',title:'landing.seasonal_giving',text:'landing.bringing_food_warmth_and_joy_to_neighbors_during_special_seasons',image:'/assets/LandingPage/img/img_sq_4.jpg'}]; }
