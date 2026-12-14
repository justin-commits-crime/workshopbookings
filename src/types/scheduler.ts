export type ColorTheme = 'baby-blue' | 'bright-pink' | 'warm-yellow';

export type BookingStatus = 'confirmed' | 'cancelled' | 'completed';

export type ViewTab = 'workshops' | 'calendar' | 'bookings' | 'instructors';

export interface Instructor {
  id: string;
  name: string;
  specialty: string;
  bio: string;
  studioRoom: string;
  colorTheme: ColorTheme;
  isActive: boolean;
}

export interface Workshop {
  id: string;
  title: string;
  subtitle: string;
  description: string;
  category: string;
  instructorId: string;
  instructorName: string;
  date: string; // YYYY-MM-DD
  startTime: string; // HH:MM
  endTime: string; // HH:MM
  location: string;
  capacity: number;
  bookedCount: number;
  price: number;
  colorTheme: ColorTheme;
  isPublished: boolean;
  lastBookingId: string;
  isPreviewOnly?: boolean;
}

export interface Booking {
  id: string;
  userId: string;
  workshopId: string;
  workshopTitle: string;
  workshopDate: string;
  workshopTime: string;
  instructorName: string;
  location: string;
  colorTheme: ColorTheme;
  attendeeName: string;
  attendeeEmail: string;
  seats: number;
  notes: string;
  status: BookingStatus;
  createdAtMs: number;
  updatedAtMs: number;
}

export interface CreateBookingInput {
  attendeeName: string;
  attendeeEmail: string;
  seats: number;
  notes: string;
}

export interface CreateWorkshopInput {
  title: string;
  subtitle: string;
  description: string;
  category: string;
  instructorId: string;
  instructorName: string;
  date: string;
  startTime: string;
  endTime: string;
  location: string;
  capacity: number;
  price: number;
  colorTheme: ColorTheme;
}

/**
 * Verbatim validation constants synchronized with firebase-blueprint.json & firestore.rules.
 */
export const SCHEMA_LIMITS = {
  ID_PATTERN: /^[a-zA-Z0-9_-]+$/,
  DATE_PATTERN: /^[0-9]{4}-[0-9]{2}-[0-9]{2}$/,
  TIME_PATTERN: /^[0-9]{2}:[0-9]{2}$/,
  EMAIL_PATTERN: /^[^@\s]+@[^@\s]+\.[^@\s]+$/,
  WORKSHOP_TITLE_MIN: 3,
  WORKSHOP_TITLE_MAX: 120,
  WORKSHOP_SUBTITLE_MAX: 120,
  WORKSHOP_DESC_MIN: 5,
  WORKSHOP_DESC_MAX: 500,
  CATEGORY_MIN: 2,
  CATEGORY_MAX: 60,
  LOCATION_MIN: 2,
  LOCATION_MAX: 100,
  CAPACITY_MIN: 1,
  CAPACITY_MAX: 50,
  PRICE_MIN: 0,
  PRICE_MAX: 1000,
  ATTENDEE_NAME_MIN: 2,
  ATTENDEE_NAME_MAX: 100,
  ATTENDEE_EMAIL_MIN: 5,
  ATTENDEE_EMAIL_MAX: 160,
  BOOKING_SEATS_MIN: 1,
  BOOKING_SEATS_MAX: 6,
  BOOKING_NOTES_MAX: 300,
} as const;

export const COLOR_THEME_META: Record<
  ColorTheme,
  {
    label: string;
    bgClass: string;
    hoverBgClass: string;
    swatchClass: string;
    hex: string;
  }
> = {
  'bright-pink': {
    label: 'Bright Pink',
    bgClass: 'bg-bright-pink',
    hoverBgClass: 'hover:bg-bright-pink-deep',
    swatchClass: 'bg-bright-pink',
    hex: '#FF82B8',
  },
  'warm-yellow': {
    label: 'Warm Yellow',
    bgClass: 'bg-warm-yellow',
    hoverBgClass: 'hover:bg-warm-yellow-deep',
    swatchClass: 'bg-warm-yellow',
    hex: '#F7CE5B',
  },
  'baby-blue': {
    label: 'Baby Blue',
    bgClass: 'bg-baby-blue',
    hoverBgClass: 'hover:bg-baby-blue-deep',
    swatchClass: 'bg-baby-blue',
    hex: '#9AD6F5',
  },
};

export function formatShortDateStamp(dateStr: string): { day: string; month: string } {
  const [y, m, d] = dateStr.split('-').map(Number);
  if (!y || !m || !d) return { day: '--', month: '---' };
  const dateObj = new Date(y, m - 1, d);
  const months = ['JAN', 'FEB', 'MAR', 'APR', 'MAY', 'JUN', 'JUL', 'AUG', 'SEP', 'OCT', 'NOV', 'DEC'];
  return {
    day: String(d).padStart(2, '0'),
    month: months[dateObj.getMonth()] || '---',
  };
}

export function formatDisplayDate(dateStr: string): string {
  const [y, m, d] = dateStr.split('-').map(Number);
  if (!y || !m || !d) return dateStr;
  const dateObj = new Date(y, m - 1, d);
  return dateObj.toLocaleDateString('en-US', {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });
}

export function formatTimeRange(startTime: string, endTime: string): string {
  const fmt = (hhmm: string) => {
    const [hStr, mStr] = hhmm.split(':');
    const h = Number(hStr);
    const m = Number(mStr);
    if (Number.isNaN(h) || Number.isNaN(m)) return hhmm;
    const suffix = h >= 12 ? 'pm' : 'am';
    const hour12 = h % 12 === 0 ? 12 : h % 12;
    return m === 0 ? `${hour12}${suffix}` : `${hour12}:${String(m).padStart(2, '0')}${suffix}`;
  };
  return `${fmt(startTime)}–${fmt(endTime)}`;
}
