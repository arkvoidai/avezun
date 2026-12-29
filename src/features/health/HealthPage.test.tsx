import { render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { describe, expect, it } from 'vitest';
import { AppRoutes } from '@/app/AppRoutes';

describe('AppRoutes', () => {
  it('renders Avezun OK and build timestamp on /health', async () => {
    render(
      <MemoryRouter initialEntries={['/health']}>
        <AppRoutes />
      </MemoryRouter>,
    );

    expect(
      await screen.findByRole('heading', { level: 1, name: 'Avezun OK' }),
    ).toBeInTheDocument();
    expect(screen.getByText(/Build timestamp:/i)).toBeInTheDocument();
  });

  it('renders Page not found with a home link on unknown routes', async () => {
    render(
      <MemoryRouter initialEntries={['/anything-unknown']}>
        <AppRoutes />
      </MemoryRouter>,
    );

    expect(
      await screen.findByRole('heading', { level: 1, name: 'Page not found' }),
    ).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Return home' })).toHaveAttribute(
      'href',
      '/',
    );
  });

  it('renders redesigned marketing home headline and positioning sub-line on /', async () => {
    render(
      <MemoryRouter initialEntries={['/']}>
        <AppRoutes />
      </MemoryRouter>,
    );

    expect(
      await screen.findByRole('heading', {
        level: 1,
        name: 'Branded games for every event.',
      }),
    ).toBeInTheDocument();
    expect(
      screen.getAllByText(
        'The campaign workspace for agencies running branded event games.',
      ).length,
    ).toBeGreaterThanOrEqual(1);

    await waitFor(() => {
      expect(document.body.textContent).toContain('Event Leaderboard');
    });
  });
});
