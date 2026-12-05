import type { Occasion } from './model';

export type ReminderPlan = { events: Occasion[]; plans: Occasion[]; dailyDiary: boolean };
export const reminderSupported = false;
export async function requestReminders() { return false; }
export async function scheduleReminders(plan: ReminderPlan) {
  void plan;
}
