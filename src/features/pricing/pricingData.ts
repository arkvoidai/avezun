export interface PricingPlan {
  id: string;
  name: string;
  price: string;
  billing: string;
  summary: string;
  features: string[];
  featured?: boolean;
}

export const PRICING_PLANS: PricingPlan[] = [
  {
    id: 'event-pass-lite',
    name: 'Event Pass Lite',
    price: '₹24,999',
    billing: 'per campaign',
    summary: 'Single exhibition or launch activation.',
    features: [
      '1 campaign',
      '30 days active window',
      '1,000 plays included',
      '1 game format',
      'Live leaderboard',
      'CSV export',
      'Basic report',
    ],
  },
  {
    id: 'event-pass-pro',
    name: 'Event Pass Pro',
    price: '₹59,999',
    billing: 'per campaign',
    summary: 'Multi-day booths with stage display and branding.',
    featured: true,
    features: [
      '90 days active window',
      '5,000 plays included',
      'White-label branding',
      'Operator console',
      'Big-screen display',
      'PDF report',
      '2 game formats',
    ],
  },
  {
    id: 'agency-studio',
    name: 'Agency Studio',
    price: '₹1,99,000',
    billing: 'per year',
    summary: 'Dedicated client workspaces for experiential agencies.',
    features: [
      '5 client workspaces',
      'White-label branding',
      'Custom domain',
      'Reusable templates',
      '20,000 plays per year',
    ],
  },
  {
    id: 'agency-studio-plus',
    name: 'Agency Studio Plus',
    price: '₹3,99,000',
    billing: 'per year',
    summary: 'High-volume agency operations across multiple events.',
    features: [
      '15 client workspaces',
      '75,000 plays per year',
      'Priority support',
    ],
  },
  {
    id: 'corporate-annual',
    name: 'Corporate Annual',
    price: '₹2,49,000',
    billing: 'per year',
    summary: 'One brand organisation running year-round activations.',
    features: [
      'One organisation',
      '12 campaigns per year',
      'Campaign reports',
      'Data retention controls',
    ],
  },
];

export function buildInvoiceMailto(planName: string): string {
  const subject = encodeURIComponent(`Invoice request: ${planName}`);
  return `mailto:heyarkvoid@gmail.com?subject=${subject}`;
}
