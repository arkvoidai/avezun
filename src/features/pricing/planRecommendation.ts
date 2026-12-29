import { PRICING_PLANS, type PricingPlan } from '@/features/pricing/pricingData';

export type PlanFilterTab = 'all' | 'campaign' | 'annual';
export type EventsPerYearOption = '1' | '2-6' | '7+';
export type ClientsCountOption = '1' | '2-5' | '6-15';

export interface PlanFitAnswers {
  eventsPerYear: EventsPerYearOption;
  clientsCount: ClientsCountOption;
  needsWhiteLabel: boolean;
}

export interface PlanRecommendation {
  planId: string;
  planName: string;
  reason: string;
}

export function filterPlansByBilling(
  tab: PlanFilterTab,
  plans: PricingPlan[] = PRICING_PLANS,
): PricingPlan[] {
  if (tab === 'campaign') {
    return plans.filter((p) => p.billing.toLowerCase().includes('campaign'));
  }
  if (tab === 'annual') {
    return plans.filter((p) => p.billing.toLowerCase().includes('year'));
  }
  return plans;
}

export function recommendPlan(answers: PlanFitAnswers): PlanRecommendation {
  if (answers.clientsCount === '6-15') {
    return {
      planId: 'agency-studio-plus',
      planName: 'Agency Studio Plus',
      reason: 'Covers up to 15 client workspaces with 75,000 annual plays and priority support.',
    };
  }

  if (answers.clientsCount === '2-5') {
    return {
      planId: 'agency-studio',
      planName: 'Agency Studio',
      reason: 'Gives your agency 5 separate client workspaces, custom domains, and white-label controls.',
    };
  }

  if (answers.eventsPerYear === '7+') {
    return {
      planId: 'corporate-annual',
      planName: 'Corporate Annual',
      reason: 'Built for a single brand running up to 12 year-round campaigns with retention controls.',
    };
  }

  if (answers.eventsPerYear === '2-6' || answers.needsWhiteLabel) {
    return {
      planId: 'event-pass-pro',
      planName: 'Event Pass Pro',
      reason: 'Includes white-label branding, 90-day active window, operator console, and big-screen display.',
    };
  }

  return {
    planId: 'event-pass-lite',
    planName: 'Event Pass Lite',
    reason: 'Fits a single exhibition or launch activation with 1,000 included plays and live leaderboard.',
  };
}
