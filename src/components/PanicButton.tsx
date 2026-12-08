import React, { useEffect } from 'react';

export interface PanicButtonProps {
  redirectUrl?: string;
  onPanic?: () => void;
  className?: string;
  variant?: 'default' | 'warm';
}

export const PanicButton: React.FC<PanicButtonProps> = ({
  redirectUrl = 'https://www.google.com',
  onPanic,
  className = '',
  variant = 'default',
}) => {
  const triggerQuickExit = React.useCallback(() => {
    try {
      onPanic?.();
      sessionStorage.clear();
    } catch {
      // ignore
    }
    // Instantly replace window history so back button does not reopen this page
    window.location.replace(redirectUrl);
  }, [redirectUrl, onPanic]);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        triggerQuickExit();
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [triggerQuickExit]);

  return (
    <button
      type="button"
      data-panic-button="true"
      onClick={triggerQuickExit}
      title="Quick Exit (Esc): Leaves site immediately"
      aria-label="Quick Exit: Leaves site immediately and purges active session keys"
      className={`inline-flex min-h-[48px] items-center gap-1.5 rounded-lg border px-3.5 py-2 text-base font-bold text-white transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 focus-visible:ring-offset-background ${
        variant === 'warm'
          ? 'border-quick-exit bg-quick-exit hover:bg-quick-exit-hover'
          : 'border-strong bg-strong hover:opacity-90'
      } ${className}`}
    >
      <svg
        className="h-4 w-4 text-white"
        fill="none"
        viewBox="0 0 24 24"
        stroke="currentColor"
        strokeWidth="1.75"
        aria-hidden="true"
      >
        <path strokeLinecap="round" strokeLinejoin="round" d="M17 16l4-4m0 0l-4-4m4 4H7m6 4v1a3 3 0 01-3 3H6a3 3 0 01-3-3V7a3 3 0 013-3h4a3 3 0 013 3v1" />
      </svg>
      <span>Quick Exit</span>
      <kbd className="hidden sm:inline-block rounded bg-white/15 px-1.5 py-0.5 text-[11px] font-mono text-white ml-1">
        Esc
      </kbd>
    </button>
  );
};

