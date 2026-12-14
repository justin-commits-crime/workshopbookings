import { User } from 'firebase/auth';
import {
  collection,
  deleteDoc,
  doc,
  getDocs,
  limit,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  Timestamp,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import { DEFAULT_INSTRUCTORS, DEFAULT_WORKSHOPS } from '../data/seedCatalog';
import {
  Booking,
  BookingStatus,
  ColorTheme,
  CreateBookingInput,
  CreateWorkshopInput,
  formatTimeRange,
  Instructor,
  SCHEMA_LIMITS,
  Workshop,
} from '../types/scheduler';
import { db, handleFirestoreError, OperationType } from './firebase';

function toMillis(val: unknown): number {
  if (val instanceof Timestamp) return val.toMillis();
  if (typeof val === 'number') return val;
  return Date.now();
}

function generateId(prefix: string): string {
  const rand = Math.random().toString(36).slice(2, 8);
  return `${prefix}_${Date.now()}_${rand}`;
}

export function validateBookingInput(input: CreateBookingInput, maxSeatsAvailable: number): string | null {
  const name = input.attendeeName.trim();
  const email = input.attendeeEmail.trim();
  const notes = input.notes.trim();

  if (name.length < SCHEMA_LIMITS.ATTENDEE_NAME_MIN || name.length > SCHEMA_LIMITS.ATTENDEE_NAME_MAX) {
    return `Name must be between ${SCHEMA_LIMITS.ATTENDEE_NAME_MIN} and ${SCHEMA_LIMITS.ATTENDEE_NAME_MAX} characters.`;
  }
  if (
    email.length < SCHEMA_LIMITS.ATTENDEE_EMAIL_MIN ||
    email.length > SCHEMA_LIMITS.ATTENDEE_EMAIL_MAX ||
    !SCHEMA_LIMITS.EMAIL_PATTERN.test(email)
  ) {
    return 'Please enter a valid email address.';
  }
  const cappedMax = Math.min(SCHEMA_LIMITS.BOOKING_SEATS_MAX, maxSeatsAvailable);
  if (!Number.isInteger(input.seats) || input.seats < SCHEMA_LIMITS.BOOKING_SEATS_MIN || input.seats > cappedMax) {
    return `Please choose between 1 and ${cappedMax} seat${cappedMax === 1 ? '' : 's'}.`;
  }
  if (notes.length > SCHEMA_LIMITS.BOOKING_NOTES_MAX) {
    return `Notes cannot exceed ${SCHEMA_LIMITS.BOOKING_NOTES_MAX} characters.`;
  }
  return null;
}

export function validateWorkshopInput(input: CreateWorkshopInput): string | null {
  const title = input.title.trim();
  const desc = input.description.trim();
  const cat = input.category.trim();
  const loc = input.location.trim();

  if (title.length < SCHEMA_LIMITS.WORKSHOP_TITLE_MIN || title.length > SCHEMA_LIMITS.WORKSHOP_TITLE_MAX) {
    return `Title must be ${SCHEMA_LIMITS.WORKSHOP_TITLE_MIN}–${SCHEMA_LIMITS.WORKSHOP_TITLE_MAX} characters.`;
  }
  if (input.subtitle.trim().length > SCHEMA_LIMITS.WORKSHOP_SUBTITLE_MAX) {
    return `Subtitle cannot exceed ${SCHEMA_LIMITS.WORKSHOP_SUBTITLE_MAX} characters.`;
  }
  if (desc.length < SCHEMA_LIMITS.WORKSHOP_DESC_MIN || desc.length > SCHEMA_LIMITS.WORKSHOP_DESC_MAX) {
    return `Description must be ${SCHEMA_LIMITS.WORKSHOP_DESC_MIN}–${SCHEMA_LIMITS.WORKSHOP_DESC_MAX} characters.`;
  }
  if (cat.length < SCHEMA_LIMITS.CATEGORY_MIN || cat.length > SCHEMA_LIMITS.CATEGORY_MAX) {
    return `Category must be ${SCHEMA_LIMITS.CATEGORY_MIN}–${SCHEMA_LIMITS.CATEGORY_MAX} characters.`;
  }
  if (loc.length < SCHEMA_LIMITS.LOCATION_MIN || loc.length > SCHEMA_LIMITS.LOCATION_MAX) {
    return `Location must be ${SCHEMA_LIMITS.LOCATION_MIN}–${SCHEMA_LIMITS.LOCATION_MAX} characters.`;
  }
  if (!SCHEMA_LIMITS.DATE_PATTERN.test(input.date)) {
    return 'Date must use YYYY-MM-DD format.';
  }
  if (!SCHEMA_LIMITS.TIME_PATTERN.test(input.startTime) || !SCHEMA_LIMITS.TIME_PATTERN.test(input.endTime)) {
    return 'Start and end times must use HH:MM format.';
  }
  if (input.endTime <= input.startTime) {
    return 'End time must be later than start time.';
  }
  if (!Number.isInteger(input.capacity) || input.capacity < SCHEMA_LIMITS.CAPACITY_MIN || input.capacity > SCHEMA_LIMITS.CAPACITY_MAX) {
    return `Capacity must be an integer between ${SCHEMA_LIMITS.CAPACITY_MIN} and ${SCHEMA_LIMITS.CAPACITY_MAX}.`;
  }
  if (Number.isNaN(input.price) || input.price < SCHEMA_LIMITS.PRICE_MIN || input.price > SCHEMA_LIMITS.PRICE_MAX) {
    return `Price must be between $${SCHEMA_LIMITS.PRICE_MIN} and $${SCHEMA_LIMITS.PRICE_MAX}.`;
  }
  if (!SCHEMA_LIMITS.ID_PATTERN.test(input.instructorId)) {
    return 'Please select a valid instructor.';
  }
  return null;
}

export async function fetchInstructors(isAdmin: boolean): Promise<Instructor[]> {
  const colPath = 'instructors';
  try {
    const q = isAdmin
      ? query(collection(db, colPath), limit(30))
      : query(collection(db, colPath), where('isActive', '==', true), limit(30));
    const snap = await getDocs(q);
    return snap.docs.map((d) => {
      const data = d.data();
      return {
        id: d.id,
        name: String(data.name ?? ''),
        specialty: String(data.specialty ?? ''),
        bio: String(data.bio ?? ''),
        studioRoom: String(data.studioRoom ?? ''),
        colorTheme: (data.colorTheme as ColorTheme) ?? 'baby-blue',
        isActive: Boolean(data.isActive),
      };
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, colPath);
  }
}

export async function fetchWorkshops(isAdmin: boolean): Promise<Workshop[]> {
  const colPath = 'workshops';
  try {
    const q = isAdmin
      ? query(collection(db, colPath), limit(50))
      : query(collection(db, colPath), where('isPublished', '==', true), limit(50));
    const snap = await getDocs(q);
    const items: Workshop[] = snap.docs.map((d) => {
      const data = d.data();
      return {
        id: d.id,
        title: String(data.title ?? ''),
        subtitle: String(data.subtitle ?? ''),
        description: String(data.description ?? ''),
        category: String(data.category ?? ''),
        instructorId: String(data.instructorId ?? ''),
        instructorName: String(data.instructorName ?? ''),
        date: String(data.date ?? ''),
        startTime: String(data.startTime ?? ''),
        endTime: String(data.endTime ?? ''),
        location: String(data.location ?? ''),
        capacity: Number(data.capacity ?? 1),
        bookedCount: Number(data.bookedCount ?? 0),
        price: Number(data.price ?? 0),
        colorTheme: (data.colorTheme as ColorTheme) ?? 'baby-blue',
        isPublished: Boolean(data.isPublished),
        lastBookingId: String(data.lastBookingId ?? ''),
        isPreviewOnly: false,
      };
    });
    return items.sort((a, b) => `${a.date}T${a.startTime}`.localeCompare(`${b.date}T${b.startTime}`));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, colPath);
  }
}

export function subscribeBookings(
  uid: string,
  scopeAllStudio: boolean,
  onData: (bookings: Booking[]) => void,
  onError: (err: Error) => void,
): () => void {
  const colPath = 'bookings';
  const q = scopeAllStudio
    ? query(collection(db, colPath), limit(100))
    : query(collection(db, colPath), where('userId', '==', uid), limit(50));

  return onSnapshot(
    q,
    (snap) => {
      const list: Booking[] = snap.docs.map((d) => {
        const data = d.data();
        return {
          id: d.id,
          userId: String(data.userId ?? ''),
          workshopId: String(data.workshopId ?? ''),
          workshopTitle: String(data.workshopTitle ?? ''),
          workshopDate: String(data.workshopDate ?? ''),
          workshopTime: String(data.workshopTime ?? ''),
          instructorName: String(data.instructorName ?? ''),
          location: String(data.location ?? ''),
          colorTheme: (data.colorTheme as ColorTheme) ?? 'baby-blue',
          attendeeName: String(data.attendeeName ?? ''),
          attendeeEmail: String(data.attendeeEmail ?? ''),
          seats: Number(data.seats ?? 1),
          notes: String(data.notes ?? ''),
          status: (data.status as BookingStatus) ?? 'confirmed',
          createdAtMs: toMillis(data.createdAt),
          updatedAtMs: toMillis(data.updatedAt),
        };
      });
      list.sort((a, b) => b.createdAtMs - a.createdAtMs);
      onData(list);
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.LIST, colPath);
      } catch (wrapped) {
        onError(wrapped instanceof Error ? wrapped : new Error(String(wrapped)));
      }
    },
  );
}

/**
 * Explicit admin action to publish the 4 default instructors and 6 curated workshops (10 docs total).
 * Instructors are written first so workshop creation satisfies Pillar 11 parent existence checks.
 */
export async function seedStudioCatalog(): Promise<void> {
  try {
    const instBatch = writeBatch(db);
    for (const inst of DEFAULT_INSTRUCTORS) {
      instBatch.set(doc(db, 'instructors', inst.id), {
        name: inst.name.slice(0, 80),
        specialty: inst.specialty.slice(0, 100),
        bio: inst.bio.slice(0, 400),
        studioRoom: inst.studioRoom.slice(0, 60),
        colorTheme: inst.colorTheme,
        isActive: true,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
    await instBatch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, 'instructors');
  }

  try {
    const wsBatch = writeBatch(db);
    for (const ws of DEFAULT_WORKSHOPS) {
      wsBatch.set(doc(db, 'workshops', ws.id), {
        title: ws.title.slice(0, SCHEMA_LIMITS.WORKSHOP_TITLE_MAX),
        subtitle: ws.subtitle.slice(0, SCHEMA_LIMITS.WORKSHOP_SUBTITLE_MAX),
        description: ws.description.slice(0, SCHEMA_LIMITS.WORKSHOP_DESC_MAX),
        category: ws.category.slice(0, SCHEMA_LIMITS.CATEGORY_MAX),
        instructorId: ws.instructorId,
        instructorName: ws.instructorName.slice(0, 80),
        date: ws.date,
        startTime: ws.startTime,
        endTime: ws.endTime,
        location: ws.location.slice(0, SCHEMA_LIMITS.LOCATION_MAX),
        capacity: ws.capacity,
        bookedCount: ws.bookedCount,
        price: ws.price,
        colorTheme: ws.colorTheme,
        isPublished: true,
        lastBookingId: '',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
    await wsBatch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, 'workshops');
  }
}

export async function createWorkshopSlot(input: CreateWorkshopInput): Promise<Workshop> {
  const err = validateWorkshopInput(input);
  if (err) throw new Error(err);

  const workshopId = generateId('ws');
  const payload = {
    title: input.title.trim().slice(0, SCHEMA_LIMITS.WORKSHOP_TITLE_MAX),
    subtitle: input.subtitle.trim().slice(0, SCHEMA_LIMITS.WORKSHOP_SUBTITLE_MAX),
    description: input.description.trim().slice(0, SCHEMA_LIMITS.WORKSHOP_DESC_MAX),
    category: input.category.trim().slice(0, SCHEMA_LIMITS.CATEGORY_MAX),
    instructorId: input.instructorId,
    instructorName: input.instructorName.trim().slice(0, 80),
    date: input.date,
    startTime: input.startTime,
    endTime: input.endTime,
    location: input.location.trim().slice(0, SCHEMA_LIMITS.LOCATION_MAX),
    capacity: Math.trunc(input.capacity),
    bookedCount: 0,
    price: Number(input.price),
    colorTheme: input.colorTheme,
    isPublished: true,
    lastBookingId: '',
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };

  try {
    await setDoc(doc(db, 'workshops', workshopId), payload);
    return {
      id: workshopId,
      title: payload.title,
      subtitle: payload.subtitle,
      description: payload.description,
      category: payload.category,
      instructorId: payload.instructorId,
      instructorName: payload.instructorName,
      date: payload.date,
      startTime: payload.startTime,
      endTime: payload.endTime,
      location: payload.location,
      capacity: payload.capacity,
      bookedCount: 0,
      price: payload.price,
      colorTheme: payload.colorTheme,
      isPublished: true,
      lastBookingId: '',
      isPreviewOnly: false,
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `workshops/${workshopId}`);
  }
}

export async function deleteWorkshopSlot(workshopId: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'workshops', workshopId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `workshops/${workshopId}`);
  }
}

export async function bookWorkshopSlot(
  workshop: Workshop,
  user: User,
  input: CreateBookingInput,
): Promise<Booking> {
  const remaining = Math.max(0, workshop.capacity - workshop.bookedCount);
  const validationError = validateBookingInput(input, remaining);
  if (validationError) {
    throw new Error(validationError);
  }

  const bookingId = generateId('bk');
  const formattedTime = formatTimeRange(workshop.startTime, workshop.endTime);
  const attendeeName = input.attendeeName.trim().slice(0, SCHEMA_LIMITS.ATTENDEE_NAME_MAX);
  const attendeeEmail = input.attendeeEmail.trim().slice(0, SCHEMA_LIMITS.ATTENDEE_EMAIL_MAX);
  const notes = input.notes.trim().slice(0, SCHEMA_LIMITS.BOOKING_NOTES_MAX);
  const seats = Math.trunc(input.seats);

  const batch = writeBatch(db);
  batch.set(doc(db, 'bookings', bookingId), {
    userId: user.uid,
    workshopId: workshop.id,
    workshopTitle: workshop.title.slice(0, SCHEMA_LIMITS.WORKSHOP_TITLE_MAX),
    workshopDate: workshop.date,
    workshopTime: formattedTime.slice(0, 40),
    instructorName: workshop.instructorName.slice(0, 80),
    location: workshop.location.slice(0, SCHEMA_LIMITS.LOCATION_MAX),
    colorTheme: workshop.colorTheme,
    attendeeName,
    attendeeEmail,
    seats,
    notes,
    status: 'confirmed',
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });

  batch.update(doc(db, 'workshops', workshop.id), {
    bookedCount: workshop.bookedCount + seats,
    lastBookingId: bookingId,
    updatedAt: serverTimestamp(),
  });

  try {
    await batch.commit();
    const now = Date.now();
    return {
      id: bookingId,
      userId: user.uid,
      workshopId: workshop.id,
      workshopTitle: workshop.title,
      workshopDate: workshop.date,
      workshopTime: formattedTime,
      instructorName: workshop.instructorName,
      location: workshop.location,
      colorTheme: workshop.colorTheme,
      attendeeName,
      attendeeEmail,
      seats,
      notes,
      status: 'confirmed',
      createdAtMs: now,
      updatedAtMs: now,
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `bookings/${bookingId}`);
  }
}

export async function updateBookingDetails(
  bookingId: string,
  updates: { attendeeName: string; notes: string },
): Promise<void> {
  const name = updates.attendeeName.trim();
  const notes = updates.notes.trim();
  if (name.length < SCHEMA_LIMITS.ATTENDEE_NAME_MIN || name.length > SCHEMA_LIMITS.ATTENDEE_NAME_MAX) {
    throw new Error(`Name must be ${SCHEMA_LIMITS.ATTENDEE_NAME_MIN}–${SCHEMA_LIMITS.ATTENDEE_NAME_MAX} characters.`);
  }
  if (notes.length > SCHEMA_LIMITS.BOOKING_NOTES_MAX) {
    throw new Error(`Notes cannot exceed ${SCHEMA_LIMITS.BOOKING_NOTES_MAX} characters.`);
  }

  try {
    await updateDoc(doc(db, 'bookings', bookingId), {
      attendeeName: name.slice(0, SCHEMA_LIMITS.ATTENDEE_NAME_MAX),
      notes: notes.slice(0, SCHEMA_LIMITS.BOOKING_NOTES_MAX),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `bookings/${bookingId}`);
  }
}

export async function cancelBookingSlot(
  booking: Booking,
  currentWorkshopBookedCount: number | null,
): Promise<void> {
  const batch = writeBatch(db);
  batch.update(doc(db, 'bookings', booking.id), {
    status: 'cancelled',
    updatedAt: serverTimestamp(),
  });

  if (currentWorkshopBookedCount !== null) {
    batch.update(doc(db, 'workshops', booking.workshopId), {
      bookedCount: Math.max(0, currentWorkshopBookedCount - booking.seats),
      lastBookingId: booking.id,
      updatedAt: serverTimestamp(),
    });
  }

  try {
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `bookings/${booking.id}`);
  }
}

export async function markBookingCompleted(bookingId: string): Promise<void> {
  try {
    await updateDoc(doc(db, 'bookings', bookingId), {
      status: 'completed',
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `bookings/${bookingId}`);
  }
}
