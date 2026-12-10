// Regular lunar holiday dates, precomputed with the Korean (dangi) calendar.
const lunar: Partial<Record<number, [string, string, string]>> =
{
  "2020": ["01-25","04-30","10-01"],
  "2021": ["02-12","05-19","09-21"],
  "2022": ["02-01","05-08","09-10"],
  "2023": ["01-22","05-27","09-29"],
  "2024": ["02-10","05-15","09-17"],
  "2025": ["01-29","05-05","10-06"],
  "2026": ["02-17","05-24","09-25"],
  "2027": ["02-07","05-13","09-15"],
  "2028": ["01-27","05-02","10-03"],
  "2029": ["02-13","05-20","09-22"],
  "2030": ["02-03","05-09","09-12"],
  "2031": ["01-23","05-28","10-01"],
  "2032": ["02-11","05-16","09-19"],
  "2033": ["01-31","05-06","09-08"],
  "2034": ["02-19","05-25","09-27"],
  "2035": ["02-08","05-15","09-16"],
  "2036": ["01-28","05-03","10-04"],
  "2037": ["02-15","05-22","09-24"],
  "2038": ["02-04","05-11","09-13"],
  "2039": ["01-24","04-30","10-02"],
  "2040": ["02-12","05-18","09-21"],
  "2041": ["02-01","05-07","09-10"],
  "2042": ["01-22","05-26","09-28"],
  "2043": ["02-10","05-16","09-17"],
  "2044": ["01-30","05-05","10-05"],
  "2045": ["02-17","05-24","09-25"],
  "2046": ["02-06","05-13","09-15"],
  "2047": ["01-26","05-02","10-04"],
  "2048": ["02-14","05-20","09-22"],
  "2049": ["02-02","05-09","09-11"],
  "2050": ["01-23","05-28","09-30"]
}

const oneOff: Record<string, string> = {
  '2020-04-15': '국회의원 선거', '2020-08-17': '임시공휴일',
  '2022-03-09': '대통령 선거', '2022-06-01': '전국동시지방선거',
  '2023-10-02': '임시공휴일',
  '2024-04-10': '국회의원 선거', '2024-10-01': '임시공휴일',
  '2025-01-27': '임시공휴일', '2025-06-03': '대통령 선거',
  '2026-06-03': '전국동시지방선거',
};

const holidayCache = new Map<number, Map<string, string>>();

function dayAfter(date: string, offset: number) {
  const day = new Date(date + 'T00:00:00Z');
  day.setUTCDate(day.getUTCDate() + offset);
  return day.toISOString().slice(0, 10);
}

export function weekdayOf(date: string) {
  return new Date(date + 'T00:00:00Z').getUTCDay();
}

export function koreanHolidays(year: number): ReadonlyMap<string, string> {
  const cached = holidayCache.get(year);
  if (cached) return cached;
  const annual = lunar[year];
  if (!annual) return new Map();
  const [newYear, buddha, harvest] = annual.map((day) => year + '-' + day);
  // The weekend eligibility rules vary by holiday and by the year the rules took effect.
  const holidays: { name: string; dates: string[]; observe: 'weekend' | 'sunday' | 'none' }[] = [];
  const fixed = (day: string, name: string, observe: 'weekend' | 'none' = 'none') =>
    holidays.push({ name, dates: [year + '-' + day], observe });
  const lunarTriplet = (day: string, name: string) =>
    holidays.push({ name, dates: [dayAfter(day, -1), day, dayAfter(day, 1)], observe: 'sunday' });

  fixed('01-01', '신정');
  lunarTriplet(newYear, '설날');
  fixed('03-01', '삼일절', year >= 2022 ? 'weekend' : 'none');
  if (year >= 2026) fixed('05-01', '노동절', 'weekend');
  fixed('05-05', '어린이날', 'weekend');
  holidays.push({ name: '부처님 오신 날', dates: [buddha], observe: year >= 2023 ? 'weekend' : 'none' });
  fixed('06-06', '현충일');
  if (year >= 2026) fixed('07-17', '제헌절', 'weekend');
  fixed('08-15', '광복절', year >= 2021 ? 'weekend' : 'none');
  lunarTriplet(harvest, '추석');
  fixed('10-03', '개천절', year >= 2021 ? 'weekend' : 'none');
  fixed('10-09', '한글날', year >= 2021 ? 'weekend' : 'none');
  fixed('12-25', '성탄절', year >= 2023 ? 'weekend' : 'none');

  const labels = new Map<string, string>();
  const collisions = new Set<string>();
  for (const { dates, name } of holidays) {
    for (const date of dates) {
      if (labels.has(date)) collisions.add(date);
      const existing = labels.get(date);
      labels.set(date, existing ? existing + ' · ' + name : name);
    }
  }
  for (const [date, name] of Object.entries(oneOff)) {
    if (date.startsWith(year + '-')) labels.set(date, name);
  }

  const observed = new Set<string>();
  for (const { dates, observe } of holidays) {
    if (observe === 'none') continue;
    if (dates.some((date) => {
      const weekday = weekdayOf(date);
      return weekday === 0 || (observe === 'weekend' && weekday === 6) ||
        (weekday !== 6 && collisions.has(date));
    })) observed.add(dates[dates.length - 1]);
  }
  for (const lastDay of [...observed].sort()) {
    let date = dayAfter(lastDay, 1);
    while (labels.has(date) || [0, 6].includes(weekdayOf(date))) date = dayAfter(date, 1);
    labels.set(date, '대체공휴일');
  }
  holidayCache.set(year, labels);
  return labels;
}
