import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { describe, expect, it } from 'vitest';
import { Carousel } from '@/components/Carousel';
import { SiteNav } from '@/components/SiteNav';

describe('MobileMenu', () => {
  it('opens sheet, closes on Escape restoring trigger focus, and closes when clicking a link', async () => {
    const user = userEvent.setup();

    render(
      <MemoryRouter>
        <SiteNav />
      </MemoryRouter>,
    );

    const menuButton = screen.getByRole('button', {
      name: 'Open navigation menu',
    });
    await user.click(menuButton);

    const dialog = await screen.findByRole('dialog', {
      name: 'Site navigation',
    });
    expect(dialog).toBeInTheDocument();

    await user.keyboard('{Escape}');
    await waitFor(() => {
      expect(
        screen.queryByRole('dialog', { name: 'Site navigation' }),
      ).not.toBeInTheDocument();
    });
    expect(menuButton).toHaveFocus();

    await user.click(menuButton);
    const reopenedDialog = await screen.findByRole('dialog', {
      name: 'Site navigation',
    });
    const pricingLink = within(reopenedDialog).getByRole('link', {
      name: 'Pricing',
    });
    await user.click(pricingLink);

    await waitFor(() => {
      expect(
        screen.queryByRole('dialog', { name: 'Site navigation' }),
      ).not.toBeInTheDocument();
    });
  });
});

describe('Carousel', () => {
  it('advances and returns slides via ArrowRight and ArrowLeft keys', async () => {
    const user = userEvent.setup();

    render(
      <Carousel
        label="Sample formats"
        items={[
          { id: 'one', content: <p>Slide 1</p> },
          { id: 'two', content: <p>Slide 2</p> },
          { id: 'three', content: <p>Slide 3</p> },
          { id: 'four', content: <p>Slide 4</p> },
        ]}
      />,
    );

    expect(screen.getByText('1 of 4')).toBeInTheDocument();

    const nextButton = screen.getByRole('button', { name: 'Next slide' });
    nextButton.focus();

    await user.keyboard('{ArrowRight}');
    expect(screen.getByText('2 of 4')).toBeInTheDocument();

    await user.keyboard('{ArrowRight}');
    expect(screen.getByText('3 of 4')).toBeInTheDocument();

    await user.keyboard('{ArrowLeft}');
    expect(screen.getByText('2 of 4')).toBeInTheDocument();
  });
});
