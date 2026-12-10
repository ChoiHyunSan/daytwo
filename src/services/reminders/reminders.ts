import type { Occasion } from '../../shared/domain/model';

export type ReminderPlan = { events: Occasion[]; plans: (Occasion & { time?: string })[]; dailyDiary: boolean };
export const reminderSupported = false;
export async function requestReminders() { return false; }
export async function scheduleReminders(plan: ReminderPlan) {
  void plan;
}
