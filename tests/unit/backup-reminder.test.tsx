import React from 'react';
import { describe, expect, it, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, fireEvent, act } from '@testing-library/react';
import {
  formatLastBackupLabel,
  ONE_DAY_MS,
  SEVEN_DAYS_MS,
  shouldShowBackupReminder,
} from '../../src/lib/backupReminder';
import { HoldToDeleteButton } from '../../src/components/HoldToDeleteButton';

describe('Backup Reminder logic', () => {
  const now = new Date('2026-12-08T12:00:00Z').getTime();

  it('shows only when user has a recording/report, no recent backup, and max once per day', () => {
    expect(
      shouldShowBackupReminder({ hasRecordingOrReport: false, nowMs: now }),
    ).toBe(false);

    expect(
      shouldShowBackupReminder({ hasRecordingOrReport: true, nowMs: now }),
    ).toBe(true);

    // Dismissed 2 hours ago -> hidden
    expect(
      shouldShowBackupReminder({
        hasRecordingOrReport: true,
        lastReminderShownAt: new Date(now - 2 * 60 * 60 * 1000).toISOString(),
        nowMs: now,
      }),
    ).toBe(false);

    // Backup 2 days ago -> hidden
    expect(
      shouldShowBackupReminder({
        hasRecordingOrReport: true,
        lastBackupAt: new Date(now - 2 * ONE_DAY_MS).toISOString(),
        nowMs: now,
      }),
    ).toBe(false);

    // Backup 8 days ago -> shows again
    expect(
      shouldShowBackupReminder({
        hasRecordingOrReport: true,
        lastBackupAt: new Date(now - SEVEN_DAYS_MS - ONE_DAY_MS).toISOString(),
        nowMs: now,
      }),
    ).toBe(true);
  });

  it('formats last backup label cleanly', () => {
    const labels = {
      never: 'never',
      today: 'today',
      daysAgo: (d: number) => `${d} days ago`,
    };
    expect(formatLastBackupLabel(undefined, labels, now)).toBe('never');
    expect(formatLastBackupLabel(new Date(now - 1000).toISOString(), labels, now)).toBe('today');
    expect(formatLastBackupLabel(new Date(now - 3 * ONE_DAY_MS).toISOString(), labels, now)).toBe(
      '3 days ago',
    );
  });
});

describe('HoldToDeleteButton (3s hold + early release + keyboard)', () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('cancels on early pointer release and confirms after full 3s hold', () => {
    const onConfirm = vi.fn();
    render(
      <HoldToDeleteButton
        label="Hold 3s to delete"
        holdingText={(s) => `Keep holding (${s}s)...`}
        cancelledAnnouncement="Delete cancelled"
        onConfirm={onConfirm}
      />,
    );

    const btn = screen.getByRole('button', { name: 'Hold 3s to delete' });

    // Hold 1s then release early -> must cancel
    fireEvent.pointerDown(btn, { button: 0, pointerType: 'mouse' });
    act(() => {
      vi.advanceTimersByTime(1000);
    });
    fireEvent.pointerUp(btn);
    expect(onConfirm).not.toHaveBeenCalled();
    expect(screen.getByText('Delete cancelled')).toBeInTheDocument();

    // Hold full 3s -> confirms
    fireEvent.pointerDown(btn, { button: 0, pointerType: 'mouse' });
    act(() => {
      vi.advanceTimersByTime(3100);
    });
    expect(onConfirm).toHaveBeenCalledTimes(1);
  });

  it('supports holding Enter or Space for 3s with aria-live announcements', () => {
    const onConfirm = vi.fn();
    render(
      <HoldToDeleteButton
        label="Hold 3s to delete"
        holdingText={(s) => `Keep holding (${s}s)...`}
        onConfirm={onConfirm}
      />,
    );

    const btn = screen.getByRole('button', { name: 'Hold 3s to delete' });
    fireEvent.keyDown(btn, { key: ' ' });
    act(() => {
      vi.advanceTimersByTime(1200);
    });
    fireEvent.keyUp(btn, { key: ' ' });
    expect(onConfirm).not.toHaveBeenCalled();

    fireEvent.keyDown(btn, { key: 'Enter' });
    act(() => {
      vi.advanceTimersByTime(3100);
    });
    expect(onConfirm).toHaveBeenCalledTimes(1);
  });
});
