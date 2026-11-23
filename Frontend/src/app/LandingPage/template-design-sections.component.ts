import { CommonModule } from '@angular/common';
import { Component } from '@angular/core';
import { TranslateModule } from '@ngx-translate/core';

@Component({
  selector: 'lp-template-services',
  standalone: true,
  imports: [TranslateModule],
  template: `<section class="template-services" [attr.aria-label]="'landing.how_we_help' | translate"><article><span>♡</span><div><h2>{{ 'landing.family_support' | translate }}</h2><p>{{ 'landing.essential_help_and_compassionate_care_for_families_navigating_difficul' | translate }}</p><a href="#programs">{{ 'landing.learn_more' | translate }} →</a></div></article><article><span>⌂</span><div><h2>{{ 'landing.safe_housing' | translate }}</h2><p>{{ 'landing.building_safer_homes_and_stronger_foundations_for_families_to_flourish' | translate }}</p><a href="#programs">{{ 'landing.learn_more' | translate }} →</a></div></article><article><span>✎</span><div><h2>{{ 'landing.education' | translate }}</h2><p>{{ 'landing.creating_access_to_learning_school_supplies_and_brighter_possibilities' | translate }}</p><a href="#programs">{{ 'landing.learn_more' | translate }} →</a></div></article></section>`,
  styles: [`.template-services{position:relative;z-index:1;max-width:1180px;margin:-48px auto 0;padding:0 28px;display:grid;grid-template-columns:repeat(3,1fr);background:#fff;box-shadow:0 12px 36px #1d332018}.template-services article{display:flex;gap:18px;padding:28px 22px;border-right:1px solid #ececee}.template-services article:last-child{border:0}.template-services article>span{flex:0 0 45px;height:45px;display:grid;place-items:center;background:#fff6e6;color:#d6890b;border-radius:50%;font-size:22px}.template-services h2{font:600 18px/1.3 Montserrat,Arial,sans-serif;margin:0 0 8px;color:#1b1e24}.template-services p{font-size:13px;line-height:1.6;margin:0 0 8px;color:#68717c}.template-services a{font-size:12px;font-weight:700;color:#d6890b}.landing[dir=rtl] .template-services article{border-right:0;border-left:1px solid #ececee}.landing[dir=rtl] .template-services article:last-child{border:0}@media(max-width:760px){.template-services{margin:0;padding:0 6%;grid-template-columns:1fr;box-shadow:none}.template-services article{padding:20px 8px;border-right:0;border-bottom:1px solid #ececee}.landing[dir=rtl] .template-services article{border-left:0;border-bottom:1px solid #ececee}}`]
})
export class TemplateServicesComponent {}

@Component({
  selector: 'lp-template-impact',
  standalone: true,
  imports: [TranslateModule],
  template: `<section class="template-impact"><div class="template-impact__intro"><span>{{ 'landing.our_impact' | translate }}</span><h2>{{ 'landing.real_change' | translate }} {{ 'landing.made_together' | translate }}</h2></div><div><b>28<span>{{ 'landing.k' | translate }}</span></b><small>{{ 'landing.people_supported' | translate }}</small></div><div><b>146</b><small>{{ 'landing.projects_completed' | translate }}</small></div><div><b>840<span>+</span></b><small>{{ 'landing.volunteers' | translate }}</small></div></section>`,
  styles: [`.template-impact{padding:50px max(calc((100vw - 1180px)/2),5.5%);background:#191d23;color:#fff;display:grid;grid-template-columns:1.5fr repeat(3,1fr);gap:25px;align-items:center}.template-impact__intro>span{font-size:11px;letter-spacing:.14em;text-transform:uppercase;color:#f0a017;font-weight:700}.template-impact h2{font:600 26px/1.25 Montserrat,Arial,sans-serif;color:#fff;margin:8px 0 0}.template-impact b{display:block;font:600 36px/1.1 Montserrat,Arial,sans-serif;color:#fff}.template-impact b span{color:#f0a017}.template-impact small{display:block;font-size:13px;color:#c5c9cf;margin-top:8px}@media(max-width:700px){.template-impact{grid-template-columns:1fr 1fr;padding:40px 6%}.template-impact__intro{grid-column:1/-1}.template-impact h2{font-size:23px}}`]
})
export class TemplateImpactComponent {}

@Component({
  selector: 'lp-template-testimony',
  standalone: true,
  imports: [TranslateModule],
  template: `<section class="template-testimony"><span class="template-testimony__mark">“</span><p>{{ 'landing.now_i_can_dream_about_what_i_want_to_become' | translate }}</p><small>{{ 'landing.a_story_from_our_education_program' | translate }}</small></section>`,
  styles: [`.template-testimony{padding:54px 8%;text-align:center;background:#fff6e6}.template-testimony__mark{font:72px/0.8 Georgia,serif;color:#f0a017}.template-testimony p{max-width:820px;margin:12px auto;font:italic 28px/1.45 Georgia,serif;color:#1b1e24}.template-testimony small{font-size:12px;color:#68717c}@media(max-width:640px){.template-testimony{padding:42px 7%}.template-testimony p{font-size:22px}}`]
})
export class TemplateTestimonyComponent {}

@Component({
  selector: 'lp-template-gallery',
  standalone: true,
  imports: [CommonModule, TranslateModule],
  template: `<section class="template-gallery"><div><span>{{ 'landing.from_our_community' | translate }}</span><h2>{{ 'landing.the_difference_we_make' | translate }}</h2></div><div class="template-gallery__images"><img *ngFor="let image of images" [src]="image" alt="IIROSA community and charity work"></div></section>`,
  styles: [`.template-gallery{padding:66px max(calc((100vw - 1180px)/2),5.5%);background:#f7f6f2}.template-gallery>div:first-child{text-align:center;margin-bottom:24px}.template-gallery>div:first-child span{color:#d6890b;font-size:11px;font-weight:700;letter-spacing:.14em;text-transform:uppercase}.template-gallery h2{font:600 28px/1.3 Montserrat,Arial,sans-serif;color:#1b1e24;margin:7px 0}.template-gallery__images{display:grid;grid-template-columns:repeat(6,1fr);gap:12px}.template-gallery img{width:100%;height:135px;object-fit:cover;border-radius:4px}@media(max-width:760px){.template-gallery{padding:48px 6%}.template-gallery__images{grid-template-columns:repeat(3,1fr)}.template-gallery img{height:110px}}`]
})
export class TemplateGalleryComponent {
  readonly images = [1, 2, 3, 4, 5, 6].map(index => `/assets/LandingPage/img/img_sq_${index}.jpg`);
}
