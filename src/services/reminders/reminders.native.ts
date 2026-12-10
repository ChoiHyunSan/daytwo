import * as notifications from 'expo-notifications';
import { Platform } from 'react-native';
import type { ReminderPlan } from './reminders';

export const reminderSupported = true;
const channel = 'anniversaries';
const prefix = 'daytwo-reminder-';

notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowBanner: true, shouldShowList: true, shouldPlaySound: true, shouldSetBadge: false,
  }),
});

async function setupChannel() {
  if (Platform.OS === 'android') {
    await notifications.setNotificationChannelAsync(channel, {
      name: '기념일 알림', importance: notifications.AndroidImportance.DEFAULT,
    });
  }
}

export async function requestReminders() {
  await setupChannel();
  const before = await notifications.getPermissionsAsync();
  const after = before.granted ? before : await notifications.requestPermissionsAsync();
  return after.granted;
}

let active = Promise.resolve();

export function scheduleReminders(plan: ReminderPlan) {
  const apply = active.then(async () => {
    const desired = new Map<string, { title: string; date?: Date; body: string }>();
    if ((plan.events.length || plan.plans.length || plan.dailyDiary) && (await notifications.getPermissionsAsync()).granted) {
      await setupChannel();
      if (plan.dailyDiary) desired.set(prefix + 'diary', { title: '오늘의 데이로그', body: '오늘 함께한 순간을 데이로그로 남겨요.' });
      const items = [
        ...plan.events.map((item) => ({ ...item, type: 'event', time: undefined })),
        ...plan.plans.map((item) => ({ ...item, type: 'plan' })),
      ].sort((first, second) => first.date.localeCompare(second.date));
      for (const item of items.slice(0, 24)) {
        const [year, month, day] = item.date.split('-').map(Number);
        if (item.time) {
          const [hour, minute] = item.time.split(':').map(Number);
          const date = new Date(year, month - 1, day, hour, minute);
          if (+date > Date.now()) desired.set(`${prefix}${item.type}-${item.id}-${+date}`, {
            title: item.title, date, body: '등록한 일정이 시작돼요.',
          });
          continue;
        }
        for (const offset of [-1, 0]) {
          const date = new Date(year, month - 1, day + offset, 9, 0);
          if (+date <= Date.now()) continue;
          const body = (offset ? '내일이 ' : '오늘이 ') + (item.type === 'plan' ? '등록한 일정 날이에요.' : '기념일이에요.');
          desired.set(`${prefix}${item.type}-${item.id}-${+date}`, { title: item.title, date, body });
        }
      }
    }

    for (const existing of await notifications.getAllScheduledNotificationsAsync()) {
      if (!existing.identifier.startsWith(prefix)) continue;
      const entry = desired.get(existing.identifier);
      if (entry && entry.title === existing.content.title) desired.delete(existing.identifier);
      else await notifications.cancelScheduledNotificationAsync(existing.identifier);
    }
    for (const [identifier, item] of desired) {
      await notifications.scheduleNotificationAsync({
        identifier,
        content: { title: item.title, body: item.body, sound: 'default' },
        trigger: item.date
          ? { type: notifications.SchedulableTriggerInputTypes.DATE, date: item.date, channelId: channel }
          : { type: notifications.SchedulableTriggerInputTypes.DAILY, hour: 21, minute: 0, channelId: channel },
      });
    }
  });
  active = apply.catch(() => {});
  return apply;
}
