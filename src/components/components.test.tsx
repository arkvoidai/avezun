import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { Button } from '@/components/Button';
import { Dialog } from '@/components/Dialog';
import { Tabs } from '@/components/Tabs';

describe('Button', () => {
  it('activates via keyboard Enter and Space', async () => {
    const user = userEvent.setup();
    const onClick = vi.fn();

    render(<Button onClick={onClick}>Save campaign</Button>);
    const button = screen.getByRole('button', { name: 'Save campaign' });
    button.focus();

    await user.keyboard('{Enter}');
    await user.keyboard(' ');

    expect(onClick).toHaveBeenCalledTimes(2);
  });

  it('does not activate when disabled or loading', async () => {
    const user = userEvent.setup();
    const onDisabledClick = vi.fn();
    const onLoadingClick = vi.fn();

    render(
      <div>
        <Button disabled onClick={onDisabledClick}>
          Disabled action
        </Button>
        <Button loading onClick={onLoadingClick}>
          Saving action
        </Button>
      </div>,
    );

    const disabledBtn = screen.getByRole('button', { name: 'Disabled action' });
    const loadingBtn = screen.getByRole('button', { name: 'Saving action' });

    expect(disabledBtn).toBeDisabled();
    expect(loadingBtn).toBeDisabled();
    expect(loadingBtn).toHaveAttribute('aria-busy', 'true');

    await user.click(disabledBtn);
    await user.click(loadingBtn);

    expect(onDisabledClick).not.toHaveBeenCalled();
    expect(onLoadingClick).not.toHaveBeenCalled();
  });
});

describe('Dialog', () => {
  it('traps focus inside dialog, closes on Escape, and restores trigger focus', async () => {
    const user = userEvent.setup();

    render(
      <Dialog
        title="Confirm action"
        description="Dialog accessibility test."
        trigger={<Button>Open modal</Button>}
      >
        <Button>Inside action</Button>
      </Dialog>,
    );

    const trigger = screen.getByRole('button', { name: 'Open modal' });
    await user.click(trigger);

    const dialog = await screen.findByRole('dialog');
    expect(dialog).toBeInTheDocument();

    const closeBtn = screen.getByRole('button', { name: 'Close dialog' });
    const insideBtn = screen.getByRole('button', { name: 'Inside action' });

    expect(dialog.contains(document.activeElement)).toBe(true);

    await user.tab();
    expect(dialog.contains(document.activeElement)).toBe(true);
    expect(
      document.activeElement === closeBtn ||
        document.activeElement === insideBtn,
    ).toBe(true);

    await user.keyboard('{Escape}');

    await waitFor(() => {
      expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    });
    expect(trigger).toHaveFocus();
  });
});

describe('Tabs', () => {
  it('switches panels using Left and Right arrow keys', async () => {
    const user = userEvent.setup();

    render(
      <Tabs
        aria-label="Campaign tabs"
        items={[
          { value: 'first', label: 'First', content: <p>First panel</p> },
          { value: 'second', label: 'Second', content: <p>Second panel</p> },
          { value: 'third', label: 'Third', content: <p>Third panel</p> },
        ]}
      />,
    );

    const firstTab = screen.getByRole('tab', { name: 'First' });
    const secondTab = screen.getByRole('tab', { name: 'Second' });
    const thirdTab = screen.getByRole('tab', { name: 'Third' });

    firstTab.focus();
    expect(screen.getByText('First panel')).toBeVisible();

    await user.keyboard('{ArrowRight}');
    expect(secondTab).toHaveFocus();
    expect(screen.getByText('Second panel')).toBeVisible();

    await user.keyboard('{ArrowRight}');
    expect(thirdTab).toHaveFocus();
    expect(screen.getByText('Third panel')).toBeVisible();

    await user.keyboard('{ArrowLeft}');
    expect(secondTab).toHaveFocus();
    expect(screen.getByText('Second panel')).toBeVisible();
  });
});
