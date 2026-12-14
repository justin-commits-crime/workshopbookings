import React, { useEffect, useState } from 'react';
import { Check, X } from 'lucide-react';
import { useFirebase } from '../context/FirebaseContext';
import {
  Booking,
  COLOR_THEME_META,
  CreateBookingInput,
  formatDisplayDate,
  formatTimeRange,
  SCHEMA_LIMITS,
  Workshop,
} from '../types/scheduler';

interface BookingModalProps {
  workshop: Workshop | null;
  onClose: () => void;
  onSubmitBooking: (workshop: Workshop, input: CreateBookingInput) => Promise<Booking>;
  onGoToBookings: () => void;
}

export function BookingModal({
  workshop,
  onClose,
  onSubmitBooking,
  onGoToBookings,
}: BookingModalProps) {
  const { user, isAdmin, signInWithGoogle, authBusy } = useFirebase();
  const [attendeeName, setAttendeeName] = useState('');
  const [attendeeEmail, setAttendeeEmail] = useState('');
  const [seats, setSeats] = useState(1);
  const [notes, setNotes] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [confirmedBooking, setConfirmedBooking] = useState<Booking | null>(null);

  useEffect(() => {
    if (!workshop) return;
    setAttendeeName(user?.displayName ?? '');
    setAttendeeEmail(user?.email ?? '');
    setSeats(1);
    setNotes('');
    setErrorMsg(null);
    setConfirmedBooking(null);
  }, [workshop, user]);

  useEffect(() => {
    if (!workshop) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [workshop, onClose]);

  if (!workshop) return null;

  const theme = COLOR_THEME_META[workshop.colorTheme];
  const seatsLeft = Math.max(0, workshop.capacity - workshop.bookedCount);
  const maxBookable = Math.min(SCHEMA_LIMITS.BOOKING_SEATS_MAX, seatsLeft);
  const totalCost = seats * workshop.price;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) return;
    setErrorMsg(null);
    setSubmitting(true);
    try {
      const created = await onSubmitBooking(workshop, {
        attendeeName,
        attendeeEmail,
        seats,
        notes,
      });
      setConfirmedBooking(created);
    } catch (err) {
      let msg = err instanceof Error ? err.message : 'Unable to complete booking.';
      try {
        const parsed = JSON.parse(msg) as { error?: string };
        if (parsed.error) msg = parsed.error;
      } catch {
        // Keep raw message
      }
      setErrorMsg(msg);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="booking-modal-title"
      className="fixed inset-0 z-50 bg-ink/55 flex items-center justify-center p-4 sm:p-6 overflow-y-auto"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="w-full max-w-xl bg-paper border border-ink overflow-hidden my-auto">
        {/* Color-Blocked Poster Header */}
        <div className={`${theme.bgClass} border-b border-ink p-6 flex items-start justify-between gap-4`}>
          <div>
            <p className="font-mono text-xs uppercase tracking-wider text-ink/85 tabular-nums">
              {formatDisplayDate(workshop.date)} · {formatTimeRange(workshop.startTime, workshop.endTime)}
            </p>
            <h2
              id="booking-modal-title"
              className="mt-1.5 font-display text-3xl uppercase leading-tight tracking-tight text-ink"
            >
              {workshop.title}
            </h2>
            <p className="mt-1.5 text-xs text-ink/85">
              Instructor: {workshop.instructorName} · {workshop.location} ·{' '}
              <span className="font-mono tabular-nums">
                {seatsLeft} of {workshop.capacity} seats available
              </span>
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close booking dialog"
            className="p-2 bg-paper border border-ink hover:bg-paper-alt transition-colors shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Body */}
        <div className="p-6">
          {confirmedBooking ? (
            <div className="space-y-5">
              <div className="flex items-start gap-3 p-4 bg-baby-blue/40 border border-ink">
                <Check className="w-5 h-5 mt-0.5 shrink-0 text-ink" />
                <div>
                  <h3 className="font-semibold text-base text-ink">Booking confirmed</h3>
                  <p className="mt-1 text-sm text-ink/85">
                    Reserved{' '}
                    <span className="font-mono font-semibold tabular-nums">
                      {confirmedBooking.seats} seat{confirmedBooking.seats === 1 ? '' : 's'}
                    </span>{' '}
                    for {confirmedBooking.attendeeName}. All materials and tools will be ready at{' '}
                    {confirmedBooking.location}.
                  </p>
                </div>
              </div>

              <dl className="grid grid-cols-2 gap-y-3 gap-x-4 text-xs border-t border-b border-ink/20 py-4">
                <div>
                  <dt className="font-mono uppercase tracking-wider text-ink-muted">Reference</dt>
                  <dd className="mt-1 font-mono font-semibold text-ink truncate">
                    {confirmedBooking.id}
                  </dd>
                </div>
                <div>
                  <dt className="font-mono uppercase tracking-wider text-ink-muted">Status</dt>
                  <dd className="mt-1 font-semibold uppercase text-ink">Confirmed</dd>
                </div>
                <div>
                  <dt className="font-mono uppercase tracking-wider text-ink-muted">Date & Time</dt>
                  <dd className="mt-1 text-ink">
                    {formatDisplayDate(confirmedBooking.workshopDate)} · {confirmedBooking.workshopTime}
                  </dd>
                </div>
                <div>
                  <dt className="font-mono uppercase tracking-wider text-ink-muted">Total</dt>
                  <dd className="mt-1 font-mono font-semibold tabular-nums text-ink">
                    ${confirmedBooking.seats * workshop.price}
                  </dd>
                </div>
              </dl>

              <div className="flex items-center justify-end gap-3">
                <button
                  type="button"
                  onClick={onClose}
                  className="px-4 py-2.5 text-xs font-semibold uppercase tracking-wider border border-ink hover:bg-paper-alt transition-colors"
                >
                  Keep Browsing
                </button>
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onGoToBookings();
                  }}
                  className="px-5 py-2.5 text-xs font-semibold uppercase tracking-wider bg-ink text-paper hover:bg-ink/85 transition-colors"
                >
                  Manage My Bookings
                </button>
              </div>
            </div>
          ) : !user ? (
            <div className="py-4 space-y-4">
              <p className="text-sm leading-relaxed text-ink">
                Sign in with your Google account to reserve seats, keep track of your upcoming workshops, and manage or cancel bookings anytime.
              </p>
              <div className="flex items-center gap-3 pt-2">
                <button
                  type="button"
                  disabled={authBusy}
                  onClick={() => void signInWithGoogle()}
                  className="px-5 py-2.5 text-xs font-semibold uppercase tracking-wider bg-ink text-paper hover:bg-ink/85 transition-colors disabled:opacity-50"
                >
                  {authBusy ? 'Opening Google Sign-In...' : 'Sign In with Google'}
                </button>
                <button
                  type="button"
                  onClick={onClose}
                  className="px-4 py-2.5 text-xs font-semibold uppercase tracking-wider border border-ink hover:bg-paper-alt transition-colors"
                >
                  Cancel
                </button>
              </div>
            </div>
          ) : workshop.isPreviewOnly && !isAdmin ? (
            <div className="py-4 space-y-4">
              <p className="text-sm leading-relaxed text-ink">
                This studio schedule is currently in preview mode. Please ask the studio organizer to publish the live workshop catalog to accept cloud bookings.
              </p>
              <button
                type="button"
                onClick={onClose}
                className="px-4 py-2.5 text-xs font-semibold uppercase tracking-wider border border-ink hover:bg-paper-alt transition-colors"
              >
                Close
              </button>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="space-y-4">
              {workshop.isPreviewOnly && isAdmin && (
                <p className="text-xs leading-relaxed p-3 bg-warm-yellow/45 border border-ink text-ink">
                  Confirming this booking will also publish the initial studio catalog to your Firebase database automatically.
                </p>
              )}

              {errorMsg && (
                <div role="alert" className="p-3 bg-bright-pink/40 border border-ink text-xs font-medium text-ink">
                  {errorMsg}
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label htmlFor="attendee-name" className="block text-xs font-semibold uppercase tracking-wider text-ink">
                    Attendee Name
                  </label>
                  <input
                    id="attendee-name"
                    type="text"
                    required
                    minLength={SCHEMA_LIMITS.ATTENDEE_NAME_MIN}
                    maxLength={SCHEMA_LIMITS.ATTENDEE_NAME_MAX}
                    value={attendeeName}
                    onChange={(e) => setAttendeeName(e.target.value)}
                    placeholder="Alex Rivera"
                    className="mt-1.5 w-full px-3 py-2.5 text-sm bg-paper border border-ink focus:outline-none focus:ring-2 focus:ring-ink"
                  />
                </div>

                <div>
                  <label htmlFor="attendee-email" className="block text-xs font-semibold uppercase tracking-wider text-ink">
                    Confirmation Email
                  </label>
                  <input
                    id="attendee-email"
                    type="email"
                    required
                    maxLength={SCHEMA_LIMITS.ATTENDEE_EMAIL_MAX}
                    value={attendeeEmail}
                    onChange={(e) => setAttendeeEmail(e.target.value)}
                    placeholder="alex@example.com"
                    className="mt-1.5 w-full px-3 py-2.5 text-sm bg-paper border border-ink focus:outline-none focus:ring-2 focus:ring-ink"
                  />
                </div>
              </div>

              <div>
                <span className="block text-xs font-semibold uppercase tracking-wider text-ink">
                  Number of Seats
                </span>
                <div className="mt-1.5 flex items-center gap-2">
                  {Array.from({ length: Math.max(1, maxBookable) }, (_, idx) => idx + 1).map((n) => (
                    <button
                      key={n}
                      type="button"
                      onClick={() => setSeats(n)}
                      className={`w-11 h-10 font-mono text-sm font-semibold tabular-nums border border-ink transition-colors ${
                        seats === n ? 'bg-ink text-paper' : 'bg-paper text-ink hover:bg-paper-alt'
                      }`}
                    >
                      {n}
                    </button>
                  ))}
                  <span className="ml-2 text-xs font-mono tabular-nums text-ink-muted">
                    ${workshop.price} × {seats} = <strong className="text-ink">${totalCost}</strong>
                  </span>
                </div>
              </div>

              <div>
                <div className="flex items-center justify-between">
                  <label htmlFor="booking-notes" className="block text-xs font-semibold uppercase tracking-wider text-ink">
                    Notes or Accessibility Requests (Optional)
                  </label>
                  <span className="font-mono text-[11px] tabular-nums text-ink-muted">
                    {notes.length}/{SCHEMA_LIMITS.BOOKING_NOTES_MAX}
                  </span>
                </div>
                <textarea
                  id="booking-notes"
                  rows={3}
                  maxLength={SCHEMA_LIMITS.BOOKING_NOTES_MAX}
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="Left-handed scissors, bringing a mini maker, dietary note for studio snacks..."
                  className="mt-1.5 w-full px-3 py-2 text-sm bg-paper border border-ink focus:outline-none focus:ring-2 focus:ring-ink resize-none"
                />
              </div>

              <div className="pt-3 border-t border-ink/20 flex items-center justify-between gap-4">
                <div className="text-xs text-ink-muted">
                  Total due at studio:{' '}
                  <span className="font-mono text-base font-semibold tabular-nums text-ink">
                    ${totalCost}
                  </span>
                </div>
                <div className="flex items-center gap-2.5">
                  <button
                    type="button"
                    onClick={onClose}
                    className="px-4 py-2.5 text-xs font-semibold uppercase tracking-wider border border-ink hover:bg-paper-alt transition-colors"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={submitting || maxBookable < 1}
                    className="px-5 py-2.5 text-xs font-semibold uppercase tracking-wider bg-ink text-paper hover:bg-ink/85 transition-colors disabled:opacity-50"
                  >
                    {submitting ? 'Reserving...' : `Confirm ${seats} Seat${seats === 1 ? '' : 's'}`}
                  </button>
                </div>
              </div>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}
