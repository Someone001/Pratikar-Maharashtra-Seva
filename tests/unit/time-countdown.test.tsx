import React from 'react';
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, act } from '@testing-library/react';
import { Countdown } from '../../src/components/Countdown';
import {
  formatLocalDateTime,
  parseLocalDateTimeInput,
  resolveEpochMs,
  toLocalDateTimeInputValue,
  TWENTY_FOUR_HOURS_MS,
} from '../../src/lib/time';

describe('Local time helpers & 24-hour Countdown', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date(2026, 11, 9, 13, 18, 0, 0));
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('round-trips datetime-local values using local parts without UTC offset shift', () => {
    const nowMs = Date.now();
    const inputVal = toLocalDateTimeInputValue(nowMs);
    expect(inputVal).toBe('2026-12-09T13:18');

    const parsedMs = parseLocalDateTimeInput(inputVal);
    expect(parsedMs).toBe(nowMs);
  });

  it('starts Countdown at 24:00:00 for a notice sent now and reaches 19:00:00 after 5 hours', () => {
    const sentAtMs = Date.now();
    const dueAtMs = sentAtMs + TWENTY_FOUR_HOURS_MS;

    render(<Countdown sentAtMs={sentAtMs} dueAtMs={dueAtMs} />);
    expect(screen.getByRole('timer')).toHaveTextContent('24:00:00');

    act(() => {
      vi.advanceTimersByTime(5 * 60 * 60 * 1000);
    });
    expect(screen.getByRole('timer')).toHaveTextContent('19:00:00');
  });

  it('fires onExpire at 24 hours and shows 00:00:00', () => {
    const sentAtMs = Date.now();
    const dueAtMs = sentAtMs + TWENTY_FOUR_HOURS_MS;
    const onExpire = vi.fn();

    render(<Countdown sentAtMs={sentAtMs} dueAtMs={dueAtMs} onExpire={onExpire} />);

    act(() => {
      vi.advanceTimersByTime(TWENTY_FOUR_HOURS_MS);
    });
    expect(screen.getByRole('timer')).toHaveTextContent('00:00:00');
    expect(onExpire).toHaveBeenCalled();
  });

  it('preserves legacy ISO strings via resolveEpochMs and formats local date/time with timezone', () => {
    const legacyIso = '2026-12-09T07:48:00.000Z';
    expect(resolveEpochMs(undefined, legacyIso)).toBe(new Date(legacyIso).getTime());

    const formatted = formatLocalDateTime(Date.now(), 'en-IN');
    expect(formatted.length).toBeGreaterThan(10);
  });
});
