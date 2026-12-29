import { type ReactNode } from 'react';
import { cn } from '@/lib/cn';

export interface StageShellProps {
  layout?: 'centered' | 'fullscreen';
  children: ReactNode;
  className?: string;
}

export function StageShell({
  layout = 'centered',
  children,
  className,
}: StageShellProps) {
  return (
    <div
      data-surface="stage"
      data-tone="dark"
      style={{
        paddingTop: 'max(16px, env(safe-area-inset-top))',
        paddingRight: 'max(16px, env(safe-area-inset-right))',
        paddingBottom: 'max(16px, env(safe-area-inset-bottom))',
        paddingLeft: 'max(16px, env(safe-area-inset-left))',
      }}
      className={cn(
        'min-h-[100dvh] w-full bg-[var(--bg-dark)] text-[var(--text-inv)] flex flex-col',
        className,
      )}
    >
      <a href="#main-content" className="skip-link">
        Skip to content
      </a>
      <main
        id="main-content"
        tabIndex={-1}
        className={cn(
          'flex-1 w-full focus:outline-none',
          layout === 'centered'
            ? 'mx-auto flex max-w-[var(--container-visual)] items-center justify-center'
            : 'flex flex-col',
        )}
      >
        {children}
      </main>
    </div>
  );
}
