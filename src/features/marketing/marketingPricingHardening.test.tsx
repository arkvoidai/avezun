import { act, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import axe from 'axe-core';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { AppRoutes } from '@/app/AppRoutes';
import { GlobalErrorBoundary } from '@/components/ErrorBoundary';
import {
  clearFlippedMismatch,
  createInitialDemoState,
  flipDemoCard,
  getCardAccessibleName,
} from '@/features/marketing/demoMemoryGame';
import { MarketingDemoSection } from '@/features/marketing/MarketingDemoSection';
import MarketingHomePage from '@/features/marketing/MarketingHomePage';
import {
  filterPlansByBilling,
  recommendPlan,
} from '@/features/pricing/planRecommendation';
import PricingPage from '@/features/pricing/PricingPage';

function installScrollToMock() {
  if (!Element.prototype.scrollTo) {
    Element.prototype.scrollTo = vi.fn();
  }
}

describe('demoMemoryGame & MarketingDemoSection', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('tracks flips, matches pairs, clears mismatches, and resets state cleanly', () => {
    const initial = createInitialDemoState();
    expect(initial.cards).toHaveLength(6);
    expect(getCardAccessibleName(initial, initial.cards[0]!)).toBe(
      'Card 1, face down',
    );

    // Mismatch: d1 (diamond) + d2 (circle)
    const first = flipDemoCard(initial, 'd1');
    expect(getCardAccessibleName(first.nextState, first.nextState.cards[0]!)).toBe(
      'Card 1, Diamond, face up',
    );
    const mismatch = flipDemoCard(first.nextState, 'd2');
    expect(mismatch.needsMismatchReset).toBe(true);
    expect(mismatch.nextState.moves).toBe(1);

    const cleared = clearFlippedMismatch(mismatch.nextState);
    expect(cleared.flippedIds).toHaveLength(0);

    // Match all three pairs: d1+d5, d2+d4, d3+d6
    let state = cleared;
    for (const [a, b] of [
      ['d1', 'd5'],
      ['d2', 'd4'],
      ['d3', 'd6'],
    ]) {
      state = flipDemoCard(state, a!).nextState;
      state = flipDemoCard(state, b!).nextState;
    }

    expect(state.cards.every((c) => c.matched)).toBe(true);
    expect(state.statusMessage).toContain('All 3 pairs matched');
    expect(getCardAccessibleName(state, state.cards[0]!)).toBe(
      'Card 1, Diamond, matched',
    );
  });

  it('lets visitors flip cards, match a pair, and reset inside MarketingDemoSection', async () => {
    const user = userEvent.setup();
    render(<MarketingDemoSection />);

    expect(
      screen.getByText(
        'This is a demo. Real campaigns are branded and verified.',
      ),
    ).toBeInTheDocument();
    expect(screen.getByText('0/3 pairs')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Card 1, face down' }));
    await user.click(screen.getByRole('button', { name: 'Card 5, face down' }));

    expect(screen.getByText('1/3 pairs')).toBeInTheDocument();
    expect(screen.getByText(/Matched Diamond!/)).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Reset' }));
    expect(screen.getByText('0/3 pairs')).toBeInTheDocument();
    expect(
      screen.getByRole('button', { name: 'Card 1, face down' }),
    ).toBeInTheDocument();
  });
});

describe('PricingPage & planRecommendation', () => {
  it('recommends the expected plan for each scenario and filters billing cadences', () => {
    expect(
      recommendPlan({
        eventsPerYear: '1',
        clientsCount: '1',
        needsWhiteLabel: false,
      }).planName,
    ).toBe('Event Pass Lite');

    expect(
      recommendPlan({
        eventsPerYear: '1',
        clientsCount: '1',
        needsWhiteLabel: true,
      }).planName,
    ).toBe('Event Pass Pro');

    expect(
      recommendPlan({
        eventsPerYear: '2-6',
        clientsCount: '2-5',
        needsWhiteLabel: true,
      }).planName,
    ).toBe('Agency Studio');

    expect(
      recommendPlan({
        eventsPerYear: '7+',
        clientsCount: '6-15',
        needsWhiteLabel: true,
      }).planName,
    ).toBe('Agency Studio Plus');

    expect(
      recommendPlan({
        eventsPerYear: '7+',
        clientsCount: '1',
        needsWhiteLabel: true,
      }).planName,
    ).toBe('Corporate Annual');

    expect(filterPlansByBilling('campaign')).toHaveLength(2);
    expect(filterPlansByBilling('annual')).toHaveLength(3);
  });

  it('supports segmented control switching, 3-question helper highlighting, GST note, and untouched plans/prices', async () => {
    const user = userEvent.setup();

    render(
      <MemoryRouter initialEntries={['/pricing']}>
        <PricingPage />
      </MemoryRouter>,
    );

    expect(screen.getAllByText(/Prices exclude GST/i).length).toBeGreaterThanOrEqual(
      1,
    );

    for (const expectedText of [
      'Event Pass Lite',
      '₹24,999',
      'Event Pass Pro',
      '₹59,999',
      'Agency Studio',
      '₹1,99,000',
      'Agency Studio Plus',
      '₹3,99,000',
      'Corporate Annual',
      '₹2,49,000',
    ]) {
      expect(screen.getAllByText(expectedText).length).toBeGreaterThanOrEqual(1);
    }

    const tabsGroup = screen.getByRole('radiogroup', {
      name: 'Filter plans by billing cadence',
    });
    const perCampaignRadio = within(tabsGroup).getByRole('radio', {
      name: 'Per campaign',
    });
    const annualRadio = within(tabsGroup).getByRole('radio', {
      name: 'Annual',
    });

    await user.click(perCampaignRadio);
    expect(perCampaignRadio).toHaveAttribute('aria-checked', 'true');
    expect(screen.queryByText('₹1,99,000')).not.toBeInTheDocument();

    perCampaignRadio.focus();
    await user.keyboard('{ArrowRight}');
    expect(annualRadio).toHaveAttribute('aria-checked', 'true');
    expect(screen.queryByText('₹24,999')).not.toBeInTheDocument();
    expect(screen.getByText('₹1,99,000')).toBeInTheDocument();

    // Answer helper to trigger Agency Studio Plus recommendation & highlight
    await user.click(screen.getByRole('button', { name: '6–15 clients' }));
    expect(
      screen.getByText('Suggested fit: Agency Studio Plus'),
    ).toBeInTheDocument();
    expect(screen.getByText('Matches your answers')).toBeInTheDocument();
  });
});

describe('Legal pages & ErrorBoundary', () => {
  it('renders /privacy and /terms with draft counsel disclaimer', async () => {
    const { unmount } = render(
      <MemoryRouter initialEntries={['/privacy']}>
        <AppRoutes />
      </MemoryRouter>,
    );
    expect(
      await screen.findByRole('heading', { level: 1, name: 'Privacy Notice' }),
    ).toBeInTheDocument();
    expect(
      screen.getByText('Draft: to be reviewed by counsel'),
    ).toBeInTheDocument();
    unmount();

    render(
      <MemoryRouter initialEntries={['/terms']}>
        <AppRoutes />
      </MemoryRouter>,
    );
    expect(
      await screen.findByRole('heading', {
        level: 1,
        name: 'Terms of Service',
      }),
    ).toBeInTheDocument();
    expect(
      screen.getByText('Draft: to be reviewed by counsel'),
    ).toBeInTheDocument();
  });

  it('catches render errors inside GlobalErrorBoundary and renders Reload action', () => {
    const consoleSpy = vi.spyOn(console, 'error').mockImplementation(() => {});

    function Thrower() {
      throw new Error('Synthetic failure');
      return null;
    }

    render(
      <GlobalErrorBoundary>
        <Thrower />
      </GlobalErrorBoundary>,
    );

    expect(screen.getByRole('alert')).toBeInTheDocument();
    expect(
      screen.getByRole('heading', { level: 1, name: 'Something went wrong' }),
    ).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Reload' })).toBeInTheDocument();
    consoleSpy.mockRestore();
  });
});

describe('Automated accessibility audit (axe-core)', () => {
  it('reports zero serious or critical violations on homepage /', async () => {
    installScrollToMock();
    const { container } = render(
      <MemoryRouter initialEntries={['/']}>
        <MarketingHomePage />
      </MemoryRouter>,
    );

    await waitFor(() => {
      expect(
        screen.getByRole('heading', {
          level: 2,
          name: 'Common questions before an event goes live.',
        }),
      ).toBeInTheDocument();
    });

    await act(async () => {
      const results = await axe.run(container, {
        rules: {
          'color-contrast': { enabled: false },
        },
      });
      const severe = results.violations.filter(
        (v) => v.impact === 'serious' || v.impact === 'critical',
      );
      expect(severe).toEqual([]);
    });
  });

  it('reports zero serious or critical violations on /pricing', async () => {
    const { container } = render(
      <MemoryRouter initialEntries={['/pricing']}>
        <PricingPage />
      </MemoryRouter>,
    );

    await act(async () => {
      const results = await axe.run(container, {
        rules: {
          'color-contrast': { enabled: false },
        },
      });
      const severe = results.violations.filter(
        (v) => v.impact === 'serious' || v.impact === 'critical',
      );
      expect(severe).toEqual([]);
    });
  });
});
