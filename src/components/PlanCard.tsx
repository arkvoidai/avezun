import { Check } from 'lucide-react';
import { DarkCard } from '@/components/DarkCard';
import { pillButtonVariants } from '@/components/PillButton';
import { SoftCard } from '@/components/SoftCard';
import {
  buildInvoiceMailto,
  type PricingPlan,
} from '@/features/pricing/pricingData';
import { cn } from '@/lib/cn';

export interface PlanCardProps {
  plan: PricingPlan;
  highlighted?: boolean;
  className?: string;
}

export function PlanCard({ plan, highlighted = false, className }: PlanCardProps) {
  const isFeatured = Boolean(plan.featured);
  const CardWrapper = isFeatured ? DarkCard : SoftCard;

  return (
    <CardWrapper
      radius="lg"
      padding="lg"
      data-recommended={highlighted ? 'true' : 'false'}
      className={cn(
        'flex h-full flex-col justify-between gap-8 !p-6 lg:!p-8 transition-shadow',
        !isFeatured && 'avezun-card-hover',
        highlighted && 'ring-2 ring-[var(--blue)] shadow-[var(--shadow-card-hover)]',
        className,
      )}
    >
      <div>
        <div className="min-h-[24px]">
          {highlighted ? (
            <p className="text-[14px] font-semibold text-[var(--surface-link)]">
              Matches your answers
            </p>
          ) : isFeatured ? (
            <p className="text-[14px] font-semibold text-[var(--link-dark)]">
              Recommended for multi-day events
            </p>
          ) : null}
        </div>

        <h3 className="mt-2 text-[22px] md:text-[24px] font-semibold tracking-[-0.02em] text-[var(--surface-fg)]">
          {plan.name}
        </h3>

        <div className="mt-4 flex flex-wrap items-baseline gap-x-2 gap-y-0.5">
          <span className="text-[28px] lg:text-[34px] xl:text-[36px] font-semibold tracking-[-0.03em] text-[var(--surface-fg)] tabular-nums">
            {plan.price}
          </span>
          <span className="text-[14px] text-[var(--surface-fg-muted)] whitespace-nowrap">
            {plan.billing}
          </span>
        </div>

        <p className="mt-3 text-[15px] leading-[1.47] text-[var(--surface-fg-muted)]">
          {plan.summary}
        </p>

        <ul className="mt-6 space-y-3 border-t border-[var(--surface-line)] pt-6">
          {plan.features.map((feature) => (
            <li
              key={feature}
              className="flex items-start gap-2.5 text-[15px] leading-snug text-[var(--surface-fg)]"
            >
              <Check
                aria-hidden="true"
                className={cn(
                  'mt-0.5 h-4 w-4 shrink-0',
                  isFeatured ? 'text-[var(--link-dark)]' : 'text-[var(--blue)]',
                )}
                strokeWidth={2}
              />
              <span>{feature}</span>
            </li>
          ))}
        </ul>
      </div>

      <div>
        <a
          href={buildInvoiceMailto(plan.name)}
          className={pillButtonVariants({
            variant: 'primary',
            size: 'md',
            className: 'w-full',
          })}
        >
          Request an invoice
        </a>
      </div>
    </CardWrapper>
  );
}
