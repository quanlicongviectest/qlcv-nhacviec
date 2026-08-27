export const VI_DAYS = ['Chủ Nhật', 'Thứ 2', 'Thứ 3', 'Thứ 4', 'Thứ 5', 'Thứ 6', 'Thứ 7'];
export const VI_DAYS_SHORT = ['CN', 'T2', 'T3', 'T4', 'T5', 'T6', 'T7'];
export const VI_MONTHS = [
  'Tháng 1', 'Tháng 2', 'Tháng 3', 'Tháng 4', 'Tháng 5', 'Tháng 6',
  'Tháng 7', 'Tháng 8', 'Tháng 9', 'Tháng 10', 'Tháng 11', 'Tháng 12'
];

export function formatDateVietnamese(dateStr: string | Date, withTime = false): string {
  if (!dateStr) return '';
  const d = typeof dateStr === 'string' ? new Date(dateStr) : dateStr;
  if (isNaN(d.getTime())) return '';

  const day = d.getDate().toString().padStart(2, '0');
  const month = (d.getMonth() + 1).toString().padStart(2, '0');
  const year = d.getFullYear();

  if (withTime) {
    const hours = d.getHours().toString().padStart(2, '0');
    const minutes = d.getMinutes().toString().padStart(2, '0');
    return `${hours}:${minutes} - ${day}/${month}/${year}`;
  }

  return `${day}/${month}/${year}`;
}

export function formatTime24h(dateStr: string | Date): string {
  if (!dateStr) return '';
  const d = typeof dateStr === 'string' ? new Date(dateStr) : dateStr;
  if (isNaN(d.getTime())) return '';
  const hours = d.getHours().toString().padStart(2, '0');
  const minutes = d.getMinutes().toString().padStart(2, '0');
  return `${hours}:${minutes}`;
}

export function formatDateTime24h(dateStr: string | Date): string {
  if (!dateStr) return '';
  const d = typeof dateStr === 'string' ? new Date(dateStr) : dateStr;
  if (isNaN(d.getTime())) return '';
  const hours = d.getHours().toString().padStart(2, '0');
  const minutes = d.getMinutes().toString().padStart(2, '0');
  const day = d.getDate().toString().padStart(2, '0');
  const month = (d.getMonth() + 1).toString().padStart(2, '0');
  const year = d.getFullYear();
  return `${hours}:${minutes}, ${day}/${month}/${year}`;
}

export function formatISODate(d: Date): string {
  const year = d.getFullYear();
  const month = (d.getMonth() + 1).toString().padStart(2, '0');
  const day = d.getDate().toString().padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function isSameDay(d1: Date | string, d2: Date | string): boolean {
  const date1 = typeof d1 === 'string' ? new Date(d1) : d1;
  const date2 = typeof d2 === 'string' ? new Date(d2) : d2;
  return (
    date1.getFullYear() === date2.getFullYear() &&
    date1.getMonth() === date2.getMonth() &&
    date1.getDate() === date2.getDate()
  );
}

export function isOverdue(dueDateStr: string, dueTimeStr?: string): boolean {
  if (!dueDateStr) return false;
  const now = new Date();
  const due = new Date(dueDateStr);

  if (dueTimeStr) {
    const [hours, minutes] = dueTimeStr.split(':').map(Number);
    due.setHours(hours || 23, minutes || 59, 0, 0);
  } else {
    due.setHours(23, 59, 59, 999);
  }

  return due.getTime() < now.getTime();
}

export function getDaysRemaining(dueDateStr: string): number {
  if (!dueDateStr) return 0;
  const now = new Date();
  now.setHours(0, 0, 0, 0);
  const due = new Date(dueDateStr);
  due.setHours(0, 0, 0, 0);
  const diffTime = due.getTime() - now.getTime();
  return Math.ceil(diffTime / (1000 * 60 * 60 * 24));
}

export function getMonthMatrix(year: number, month: number) {
  const firstDayOfMonth = new Date(year, month, 1);
  const lastDayOfMonth = new Date(year, month + 1, 0);

  const daysInMonth = lastDayOfMonth.getDate();
  const startDayOfWeek = firstDayOfMonth.getDay(); // 0 is Sunday

  // Convert Sunday=0 to Monday=0 format (Monday is first day of week in VN standard)
  const adjustedStart = (startDayOfWeek + 6) % 7;

  const matrix: Array<{
    date: Date;
    isCurrentMonth: boolean;
    isToday: boolean;
    dateISO: string;
  }> = [];

  // Previous month days
  const prevMonthLastDay = new Date(year, month, 0).getDate();
  for (let i = adjustedStart - 1; i >= 0; i--) {
    const d = new Date(year, month - 1, prevMonthLastDay - i);
    matrix.push({
      date: d,
      isCurrentMonth: false,
      isToday: isSameDay(d, new Date()),
      dateISO: formatISODate(d),
    });
  }

  // Current month days
  for (let day = 1; day <= daysInMonth; day++) {
    const d = new Date(year, month, day);
    matrix.push({
      date: d,
      isCurrentMonth: true,
      isToday: isSameDay(d, new Date()),
      dateISO: formatISODate(d),
    });
  }

  // Next month days to complete 35 or 42 grid cells
  const remaining = (7 - (matrix.length % 7)) % 7;
  for (let day = 1; day <= remaining; day++) {
    const d = new Date(year, month + 1, day);
    matrix.push({
      date: d,
      isCurrentMonth: false,
      isToday: isSameDay(d, new Date()),
      dateISO: formatISODate(d),
    });
  }

  return matrix;
}

export function getWeekDays(currentDate: Date) {
  const d = new Date(currentDate);
  const day = d.getDay();
  const diffToMonday = d.getDate() - ((day + 6) % 7);

  const monday = new Date(d.setDate(diffToMonday));
  monday.setHours(0, 0, 0, 0);

  const days: Date[] = [];
  for (let i = 0; i < 7; i++) {
    const nextDay = new Date(monday);
    nextDay.setDate(monday.getDate() + i);
    days.push(nextDay);
  }
  return days;
}

export function getRelativeTimeLabel(dueDateStr: string): { label: string; color: string } {
  const days = getDaysRemaining(dueDateStr);

  if (days < 0) {
    return { label: `Trễ ${Math.abs(days)} ngày`, color: 'text-rose-600 bg-rose-50 border-rose-200 dark:bg-rose-950/40 dark:text-rose-400 dark:border-rose-800' };
  }
  if (days === 0) {
    return { label: 'Hạn hôm nay', color: 'text-amber-600 bg-amber-50 border-amber-200 dark:bg-amber-950/40 dark:text-amber-400 dark:border-amber-800' };
  }
  if (days === 1) {
    return { label: 'Hạn ngày mai', color: 'text-blue-600 bg-blue-50 border-blue-200 dark:bg-blue-950/40 dark:text-blue-400 dark:border-blue-800' };
  }
  if (days <= 3) {
    return { label: `Còn ${days} ngày`, color: 'text-indigo-600 bg-indigo-50 border-indigo-200 dark:bg-indigo-950/40 dark:text-indigo-400 dark:border-indigo-800' };
  }
  return { label: `Còn ${days} ngày`, color: 'text-slate-600 bg-slate-100 border-slate-200 dark:bg-slate-800 dark:text-slate-300 dark:border-slate-700' };
}
