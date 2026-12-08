export const SEVEN_DAYS_MS = 7 * 24 * 60 * 60 * 1000;
export const ONE_DAY_MS = 24 * 60 * 60 * 1000;

export function shouldShowBackupReminder(params: {
  hasRecordingOrReport: boolean;
  lastBackupAt?: string;
  lastReminderShownAt?: string;
  nowMs?: number;
}): boolean {
  const { hasRecordingOrReport, lastBackupAt, lastReminderShownAt, nowMs = Date.now() } = params;
  if (!hasRecordingOrReport) return false;

  if (lastReminderShownAt) {
    const lastRemMs = new Date(lastReminderShownAt).getTime();
    if (!Number.isNaN(lastRemMs) && nowMs - lastRemMs < ONE_DAY_MS) {
      return false;
    }
  }

  if (!lastBackupAt) {
    return true;
  }

  const lastBackupMs = new Date(lastBackupAt).getTime();
  if (Number.isNaN(lastBackupMs)) return true;
  return nowMs - lastBackupMs > SEVEN_DAYS_MS;
}

export function formatLastBackupLabel(
  lastBackupAt: string | undefined,
  labels: {
    never: string;
    today: string;
    daysAgo: (days: number) => string;
  },
  nowMs = Date.now(),
): string {
  if (!lastBackupAt) return labels.never;
  const ts = new Date(lastBackupAt).getTime();
  if (Number.isNaN(ts)) return labels.never;
  const diffDays = Math.max(0, Math.floor((nowMs - ts) / ONE_DAY_MS));
  if (diffDays === 0) return labels.today;
  return labels.daysAgo(diffDays);
}
