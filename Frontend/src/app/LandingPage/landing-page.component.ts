import { Component, HostListener, OnDestroy, OnInit, ViewEncapsulation } from '@angular/core';
import { LanguageService } from '../core/services/language.service';
import { HeaderComponent } from './header/header.component';
import { HeroComponent } from './hero-slider/hero-slider.component';
import { AboutComponent } from './about-organization/about-organization.component';
import { StatisticsComponent } from './impact-statistics/impact-statistics.component';
import { ProgramsComponent } from './our-programs/our-programs.component';
import { CampaignsComponent } from './donation-campaigns/donation-campaigns.component';
import { WorkflowComponent } from './how-we-work/how-we-work.component';
import { StoriesComponent } from './success-stories/success-stories.component';
import { VolunteerComponent } from './volunteer-join/volunteer-join.component';
import { NewsComponent } from './latest-news-events/latest-news-events.component';
import { PartnersComponent } from './partners/partners.component';
import { ReportsComponent } from './transparency-reports/transparency-reports.component';
import { FaqComponent } from './faq/faq.component';
import { ContactComponent } from './contact-us/contact-us.component';
import { FooterComponent } from './footer/footer.component';
import { TemplateServicesComponent, TemplateImpactComponent, TemplateTestimonyComponent, TemplateGalleryComponent } from './template-design-sections.component';

@Component({ selector: 'app-landing-page', standalone: true, imports: [HeaderComponent, HeroComponent, TemplateServicesComponent, AboutComponent, StatisticsComponent, ProgramsComponent, CampaignsComponent, TemplateImpactComponent, WorkflowComponent, TemplateTestimonyComponent, StoriesComponent, VolunteerComponent, NewsComponent, TemplateGalleryComponent, PartnersComponent, ReportsComponent, FaqComponent, ContactComponent, FooterComponent], templateUrl: './landing-page.component.html', styleUrls: ['./landing-page.scss'], encapsulation: ViewEncapsulation.None })
export class LandingPageComponent implements OnInit, OnDestroy {
  currentLang = 'ar';
  private languageSubscription?: { unsubscribe(): void };

  constructor(private readonly languageService: LanguageService) {}

  @HostListener('document:click', ['$event'])
  scrollToLandingSection(event: MouseEvent): void {
    const target = event.target;
    if (!(target instanceof Element)) return;

    const link = target.closest('a[href^="#"]');
    if (!(link instanceof HTMLAnchorElement)) return;

    const sectionId = decodeURIComponent(link.getAttribute('href')!.slice(1));
    const section = document.getElementById(sectionId);
    if (!section) return;

    event.preventDefault();
    section.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }

  ngOnInit(): void {
    this.currentLang = this.languageService.getCurrentLanguage();
    this.languageSubscription = this.languageService.currentLang$.subscribe(lang => this.currentLang = lang);
  }

  ngOnDestroy(): void {
    this.languageSubscription?.unsubscribe();
  }
}
