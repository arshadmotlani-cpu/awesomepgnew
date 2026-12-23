/**
 * Owner decision (23 Dec 2026): a cross-room transfer whose meter reading is not
 * verified never expires on its own. Once the 72-hour window has passed and the
 * readings are due, it is flagged for staff to resolve or cancel.
 */
export function roomTransferNeedsIntervention(input: {
  crossRoom: boolean;
  readingVerified: boolean;
  expiresAt: Date | null;
  scheduledTransferDate: string;
  todayIst: string;
  now: Date;
}): boolean {
  if (!input.crossRoom || input.readingVerified || !input.expiresAt) return false;
  return (
    input.now.getTime() >= input.expiresAt.getTime() &&
    input.todayIst >= input.scheduledTransferDate
  );
}
