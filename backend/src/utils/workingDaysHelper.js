import { Holiday } from '../models/index.js';

export const isWeekend = (date) => {
  const day = date.getDay();
  return day === 0 || day === 6; // 0 = Sunday, 6 = Saturday
};

export const isHoliday = (date, holidaySet = new Set()) => {
  const dateStr = date.toISOString().split('T')[0];
  return holidaySet.has(dateStr);
};

export const getDatabaseHolidaysSet = async () => {
  try {
    const holidays = await Holiday.findAll({ attributes: ['holidayDate'] });
    return new Set(holidays.map(h => h.holidayDate));
  } catch (err) {
    return new Set();
  }
};

export const countWorkingDays = (startDate, endDate = new Date(), holidaySet = new Set()) => {
  let count = 0;
  const cur = new Date(startDate);
  cur.setHours(0, 0, 0, 0);

  const target = new Date(endDate);
  target.setHours(0, 0, 0, 0);

  while (cur < target) {
    cur.setDate(cur.getDate() + 1);
    if (!isWeekend(cur) && !isHoliday(cur, holidaySet)) {
      count++;
    }
  }

  return count;
};

export const isWorkingDaysExpired = async (startDate, limitDays = 4, holidaySet = null) => {
  if (!startDate) return false;
  const set = holidaySet || await getDatabaseHolidaysSet();
  const elapsed = countWorkingDays(startDate, new Date(), set);
  return elapsed >= limitDays;
};
