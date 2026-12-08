import React, { useCallback, useEffect, useRef, useState } from 'react';

export interface HoldToDeleteButtonProps {
  label: string;
  holdingText: (secondsLeft: number) => string;
  cancelledAnnouncement?: string;
  onConfirm: () => void | Promise<void>;
  disabled?: boolean;
  isLoading?: boolean;
  holdDurationMs?: number;
}

export const HoldToDeleteButton: React.FC<HoldToDeleteButtonProps> = ({
  label,
  holdingText,
  cancelledAnnouncement = 'Cancelled',
  onConfirm,
  disabled = false,
  isLoading = false,
  holdDurationMs = 3000,
}) => {
  const [progress, setProgress] = useState(0);
  const [isHolding, setIsHolding] = useState(false);
  const [announcement, setAnnouncement] = useState('');

  const timerRef = useRef<number | null>(null);
  const startTimeRef = useRef<number>(0);
  const completedRef = useRef(false);
  const lastAnnouncedSecRef = useRef<number | null>(null);

  const stopHold = useCallback(
    (wasCancelled = true) => {
      if (timerRef.current !== null) {
        window.clearInterval(timerRef.current);
        timerRef.current = null;
      }
      setIsHolding(false);
      setProgress(0);
      lastAnnouncedSecRef.current = null;
      if (wasCancelled && !completedRef.current) {
        setAnnouncement(cancelledAnnouncement);
      }
    },
    [cancelledAnnouncement],
  );

  useEffect(() => {
    return () => {
      if (timerRef.current !== null) {
        window.clearInterval(timerRef.current);
      }
    };
  }, []);

  const startHold = useCallback(() => {
    if (disabled || isLoading || timerRef.current !== null) return;
    completedRef.current = false;
    setIsHolding(true);
    startTimeRef.current = Date.now();

    const initialSec = Math.ceil(holdDurationMs / 1000);
    lastAnnouncedSecRef.current = initialSec;
    setAnnouncement(holdingText(initialSec));

    timerRef.current = window.setInterval(() => {
      const elapsed = Date.now() - startTimeRef.current;
      const pct = Math.min(1, elapsed / holdDurationMs);
      setProgress(pct);

      const secondsLeft = Math.max(0, Math.ceil((holdDurationMs - elapsed) / 1000));
      if (secondsLeft !== lastAnnouncedSecRef.current && secondsLeft > 0) {
        lastAnnouncedSecRef.current = secondsLeft;
        setAnnouncement(holdingText(secondsLeft));
      }

      if (elapsed >= holdDurationMs) {
        completedRef.current = true;
        if (timerRef.current !== null) {
          window.clearInterval(timerRef.current);
          timerRef.current = null;
        }
        setIsHolding(false);
        setProgress(1);
        void onConfirm();
      }
    }, 50);
  }, [disabled, holdDurationMs, holdingText, isLoading, onConfirm]);

  const radius = 10;
  const circumference = 2 * Math.PI * radius;
  const strokeDashoffset = circumference * (1 - progress);
  const secondsLeft = Math.max(1, Math.ceil(((1 - progress) * holdDurationMs) / 1000));

  return (
    <div className="inline-flex flex-col items-end">
      <button
        type="button"
        disabled={disabled || isLoading}
        onPointerDown={(e) => {
          if (e.button !== 0 && e.pointerType === 'mouse') return;
          startHold();
        }}
        onPointerUp={() => {
          if (isHolding) stopHold(true);
        }}
        onPointerLeave={() => {
          if (isHolding) stopHold(true);
        }}
        onPointerCancel={() => {
          if (isHolding) stopHold(true);
        }}
        onKeyDown={(e) => {
          if ((e.key === 'Enter' || e.key === ' ') && !e.repeat) {
            e.preventDefault();
            startHold();
          }
        }}
        onKeyUp={(e) => {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            if (isHolding) stopHold(true);
          }
        }}
        onBlur={() => {
          if (isHolding) stopHold(true);
        }}
        aria-label={label}
        className="inline-flex min-h-[48px] items-center justify-center gap-2.5 rounded-lg bg-danger px-4 py-2 text-base font-bold text-danger-foreground hover:opacity-90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 focus-visible:ring-offset-background disabled:opacity-50 select-none"
      >
        <svg className="h-5 w-5 shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.75} aria-hidden="true">
          <path strokeLinecap="round" strokeLinejoin="round" d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
        </svg>
        <svg className="h-6 w-6 shrink-0 -rotate-90" viewBox="0 0 24 24" aria-hidden="true">
          <circle
            cx="12"
            cy="12"
            r={radius}
            fill="none"
            stroke="currentColor"
            strokeOpacity="0.3"
            strokeWidth="3"
          />
          <circle
            cx="12"
            cy="12"
            r={radius}
            fill="none"
            stroke="currentColor"
            strokeWidth="3"
            strokeDasharray={circumference}
            strokeDashoffset={strokeDashoffset}
            strokeLinecap="round"
          />
        </svg>
        <span>{isHolding ? holdingText(secondsLeft) : label}</span>
      </button>
      <span className="sr-only" aria-live="polite">
        {announcement}
      </span>
    </div>
  );
};
