import { useMemo, useState } from 'react';
import { Check, Pencil, Search, X } from 'lucide-react';
import { useFirebase } from '../context/FirebaseContext';
import {
  Booking,
  BookingStatus,
  COLOR_THEME_META,
  formatDisplayDate,
  SCHEMA_LIMITS,
} from '../types/scheduler';

interface BookingsManagerProps {
  bookings: Booking[];
  loading: boolean;
  isAdmin: boolean;
  adminScopeAll: boolean;
  onToggleAdminScope: (allStudio: boolean) => void;
  onUpdateBooking: (bookingId: string, updates: { attendeeName: string; notes: string }) => Promise<void>;
  onCancelBooking: (booking: Booking) => Promise<void>;
  onMarkCompleted: (bookingId: string) => Promise<void>;
  onBrowseWorkshops: () => void;
}

type StatusFilter = 'all' | BookingStatus;

export function BookingsManager({
  bookings,
  loading,
  isAdmin,
  adminScopeAll,
  onToggleAdminScope,
  onUpdateBooking,
  onCancelBooking,
  onMarkCompleted,
  onBrowseWorkshops,
}: BookingsManagerProps) {
  const { user, signInWithGoogle, authBusy } = useFirebase();
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editName, setEditName] = useState('');
  const [editNotes, setEditNotes] = useState('');
  const [confirmCancelId, setConfirmCancelId] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);

  const stats = useMemo(() => {
    const confirmed = bookings.filter((b) => b.status === 'confirmed');
    const seatsConfirmed = confirmed.reduce((sum, b) => sum + b.seats, 0);
    const completed = bookings.filter((b) => b.status === 'completed').length;
    const cancelled = bookings.filter((b) => b.status === 'cancelled').length;
    return {
      confirmedCount: confirmed.length,
      seatsConfirmed,
      completed,
      cancelled,
    };
  }, [bookings]);

  const filteredBookings = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return bookings.filter((b) => {
      if (statusFilter !== 'all' && b.status !== statusFilter) return false;
      if (!q) return true;
      return (
        b.workshopTitle.toLowerCase().includes(q) ||
        b.attendeeName.toLowerCase().includes(q) ||
        b.instructorName.toLowerCase().includes(q) ||
        b.id.toLowerCase().includes(q)
      );
    });
  }, [bookings, statusFilter, searchQuery]);

  if (!user) {
    return (
      <section aria-label="Booking Management" className="border border-ink bg-paper p-8 sm:p-12 max-w-2xl">
        <p className="font-mono text-xs uppercase tracking-wider text-ink-muted">
          Booking Management
        </p>
        <h2 className="mt-2 font-display text-4xl uppercase tracking-tight text-ink">
          Sign in to manage your workshop slots
        </h2>
        <p className="mt-3 text-sm leading-relaxed text-ink-muted">
          Your confirmed reservations, seat counts, notes, and studio check-ins are stored privately under your account.
        </p>
        <div className="mt-6 flex flex-wrap items-center gap-3">
          <button
            type="button"
            disabled={authBusy}
            onClick={() => void signInWithGoogle()}
            className="px-5 py-2.5 text-xs font-semibold uppercase tracking-wider bg-ink text-paper hover:bg-ink/85 transition-colors"
          >
            {authBusy ? 'Signing In...' : 'Sign In with Google'}
          </button>
          <button
            type="button"
            onClick={onBrowseWorkshops}
            className="px-4 py-2.5 text-xs font-semibold uppercase tracking-wider border border-ink hover:bg-paper-alt transition-colors"
          >
            Browse Workshops
          </button>
        </div>
      </section>
    );
  }

  const startEdit = (b: Booking) => {
    setActionError(null);
    setConfirmCancelId(null);
    setEditingId(b.id);
    setEditName(b.attendeeName);
    setEditNotes(b.notes);
  };

  const saveEdit = async (bookingId: string) => {
    setActionError(null);
    setBusyId(bookingId);
    try {
      await onUpdateBooking(bookingId, { attendeeName: editName, notes: editNotes });
      setEditingId(null);
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Unable to save booking edits.');
    } finally {
      setBusyId(null);
    }
  };

  const executeCancel = async (booking: Booking) => {
    setActionError(null);
    setBusyId(booking.id);
    try {
      await onCancelBooking(booking);
      setConfirmCancelId(null);
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Unable to cancel booking.');
    } finally {
      setBusyId(null);
    }
  };

  const executeComplete = async (bookingId: string) => {
    setActionError(null);
    setBusyId(bookingId);
    try {
      await onMarkCompleted(bookingId);
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Unable to update booking status.');
    } finally {
      setBusyId(null);
    }
  };

  return (
    <section aria-label="Booking Management" className="space-y-6">
      {/* Header + Optional Admin Scope Toggle */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 border-b border-ink pb-5">
        <div>
          <p className="text-xs font-medium tracking-[0.14em] uppercase text-ink-muted">
            Reservations & Attendance
          </p>
          <h2 className="mt-1 font-display text-4xl sm:text-5xl uppercase tracking-tight text-ink">
            {adminScopeAll ? 'All Studio Bookings' : 'My Bookings'}
          </h2>
        </div>

        {isAdmin && (
          <div className="inline-flex border border-ink bg-paper self-start sm:self-auto">
            <button
              type="button"
              onClick={() => onToggleAdminScope(false)}
              className={`px-3.5 py-2 text-xs font-semibold uppercase tracking-wider whitespace-nowrap transition-colors ${
                !adminScopeAll ? 'bg-ink text-paper' : 'text-ink hover:bg-paper-alt'
              }`}
            >
              My Bookings
            </button>
            <button
              type="button"
              onClick={() => onToggleAdminScope(true)}
              className={`px-3.5 py-2 text-xs font-semibold uppercase tracking-wider border-l border-ink whitespace-nowrap transition-colors ${
                adminScopeAll ? 'bg-ink text-paper' : 'text-ink hover:bg-paper-alt'
              }`}
            >
              All Studio Bookings
            </button>
          </div>
        )}
      </div>

      {/* Tabular KPI Strip (Full-width single-elevation hairline grid) */}
      <div className="grid grid-cols-2 lg:grid-cols-4 border border-ink bg-paper">
        <div className="p-5 border-b lg:border-b-0 border-r border-ink">
          <p className="font-mono text-[11px] uppercase tracking-wider text-ink-muted">
            Confirmed Slots
          </p>
          <p className="mt-1.5 font-display text-4xl tabular-nums text-ink">
            {stats.confirmedCount}
          </p>
        </div>
        <div className="p-5 border-b lg:border-b-0 lg:border-r border-ink bg-baby-blue/35">
          <p className="font-mono text-[11px] uppercase tracking-wider text-ink-muted">
            Seats Reserved
          </p>
          <p className="mt-1.5 font-display text-4xl tabular-nums text-ink">
            {stats.seatsConfirmed}
          </p>
        </div>
        <div className="p-5 border-r border-ink bg-warm-yellow/35">
          <p className="font-mono text-[11px] uppercase tracking-wider text-ink-muted">
            Completed
          </p>
          <p className="mt-1.5 font-display text-4xl tabular-nums text-ink">
            {stats.completed}
          </p>
        </div>
        <div className="p-5 bg-bright-pink/25">
          <p className="font-mono text-[11px] uppercase tracking-wider text-ink-muted">
            Cancelled
          </p>
          <p className="mt-1.5 font-display text-4xl tabular-nums text-ink">
            {stats.cancelled}
          </p>
        </div>
      </div>

      {/* Filter & Search Toolbar */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="inline-flex flex-wrap border border-ink bg-paper">
          {(['all', 'confirmed', 'completed', 'cancelled'] as StatusFilter[]).map((status, idx) => (
            <button
              key={status}
              type="button"
              onClick={() => setStatusFilter(status)}
              className={`px-3.5 py-2 text-xs font-semibold uppercase tracking-wider whitespace-nowrap transition-colors ${
                idx > 0 ? 'border-l border-ink' : ''
              } ${statusFilter === status ? 'bg-ink text-paper' : 'text-ink hover:bg-paper-alt'}`}
            >
              {status}
            </button>
          ))}
        </div>

        <div className="relative w-full md:w-80">
          <Search className="w-4 h-4 text-ink-muted absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="search"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search workshop, instructor, or attendee..."
            aria-label="Search bookings"
            className="w-full pl-9 pr-3 py-2 text-sm bg-paper border border-ink focus:outline-none focus:ring-2 focus:ring-ink"
          />
        </div>
      </div>

      {actionError && (
        <div role="alert" className="p-3.5 bg-bright-pink/40 border border-ink text-xs font-medium text-ink">
          {actionError}
        </div>
      )}

      {/* Bookings Table / List */}
      {loading ? (
        <div className="border border-ink divide-y divide-ink/20 bg-paper">
          {[1, 2, 3].map((row) => (
            <div key={row} className="p-5 flex items-center justify-between gap-4 animate-pulse">
              <div className="space-y-2 w-1/2">
                <div className="h-4 bg-paper-alt w-3/4" />
                <div className="h-3 bg-paper-alt w-1/2" />
              </div>
              <div className="h-8 bg-paper-alt w-28" />
            </div>
          ))}
        </div>
      ) : filteredBookings.length === 0 ? (
        <div className="border border-ink bg-paper p-10 text-left">
          <h3 className="font-display text-3xl uppercase text-ink">
            {bookings.length === 0 ? 'No reservations yet' : 'No matching bookings'}
          </h3>
          <p className="mt-2 text-sm text-ink-muted max-w-lg">
            {bookings.length === 0
              ? 'Explore upcoming journaling, printmaking, and ceramics workshops to reserve your first spot.'
              : 'Try clearing your search term or switching the status filter above.'}
          </p>
          {bookings.length === 0 && (
            <button
              type="button"
              onClick={onBrowseWorkshops}
              className="mt-5 px-5 py-2.5 text-xs font-semibold uppercase tracking-wider bg-ink text-paper hover:bg-ink/85 transition-colors"
            >
              Browse Workshops
            </button>
          )}
        </div>
      ) : (
        <div className="border border-ink bg-paper divide-y divide-ink">
          {filteredBookings.map((booking) => {
            const theme = COLOR_THEME_META[booking.colorTheme];
            const isEditing = editingId === booking.id;
            const isConfirmingCancel = confirmCancelId === booking.id;
            const isBusy = busyId === booking.id;
            const canEdit = booking.status === 'confirmed';

            return (
              <div key={booking.id} className="p-5 sm:p-6">
                <div className="flex flex-col lg:flex-row lg:items-start justify-between gap-4">
                  {/* Left: Color swatch + Workshop & Attendee Details */}
                  <div className="flex items-start gap-4 min-w-0">
                    <div
                      className={`${theme.bgClass} border border-ink w-12 h-12 shrink-0 flex flex-col items-center justify-center font-mono`}
                      aria-hidden="true"
                    >
                      <span className="text-sm font-bold leading-none tabular-nums">
                        {booking.seats}
                      </span>
                      <span className="text-[9px] uppercase tracking-wider mt-0.5">
                        {booking.seats === 1 ? 'seat' : 'seats'}
                      </span>
                    </div>

                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-ink-muted">
                        <span className="font-mono font-semibold uppercase text-ink">
                          Status: {booking.status}
                        </span>
                        <span aria-hidden="true">·</span>
                        <span className="font-mono tabular-nums">
                          {formatDisplayDate(booking.workshopDate)}
                        </span>
                        <span aria-hidden="true">·</span>
                        <span className="font-mono tabular-nums">{booking.workshopTime}</span>
                      </div>

                      <h3 className="mt-1 font-display text-2xl uppercase tracking-tight text-ink">
                        {booking.workshopTitle}
                      </h3>

                      <p className="mt-1 text-xs text-ink-muted">
                        Attendee: <span className="font-medium text-ink">{booking.attendeeName}</span>{' '}
                        ({booking.attendeeEmail}) · Instructor: {booking.instructorName} · {booking.location}
                      </p>

                      {booking.notes && !isEditing && (
                        <p className="mt-2 text-xs text-ink/85 bg-paper-alt px-3 py-2 border border-ink/20">
                          Note: {booking.notes}
                        </p>
                      )}
                    </div>
                  </div>

                  {/* Right: Actions */}
                  <div className="flex flex-wrap items-center gap-2 shrink-0">
                    {canEdit && !isEditing && !isConfirmingCancel && (
                      <>
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() => startEdit(booking)}
                          className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold uppercase tracking-wider border border-ink hover:bg-paper-alt transition-colors whitespace-nowrap"
                        >
                          <Pencil className="w-3.5 h-3.5" />
                          Edit Note
                        </button>
                        {isAdmin && (
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() => void executeComplete(booking.id)}
                            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold uppercase tracking-wider border border-ink bg-warm-yellow hover:bg-warm-yellow-deep transition-colors whitespace-nowrap"
                          >
                            <Check className="w-3.5 h-3.5" />
                            Complete
                          </button>
                        )}
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() => {
                            setEditingId(null);
                            setConfirmCancelId(booking.id);
                          }}
                          className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold uppercase tracking-wider border border-ink bg-bright-pink/55 hover:bg-bright-pink transition-colors whitespace-nowrap"
                        >
                          <X className="w-3.5 h-3.5" />
                          Cancel Slot
                        </button>
                      </>
                    )}

                    {isConfirmingCancel && (
                      <div className="flex flex-wrap items-center gap-2 p-2 bg-bright-pink/35 border border-ink">
                        <span className="text-xs font-medium text-ink px-1">
                          Release {booking.seats} seat{booking.seats === 1 ? '' : 's'}?
                        </span>
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() => void executeCancel(booking)}
                          className="px-3 py-1.5 text-xs font-semibold uppercase tracking-wider bg-ink text-paper hover:bg-ink/85 transition-colors"
                        >
                          {isBusy ? 'Cancelling...' : 'Yes, Cancel'}
                        </button>
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() => setConfirmCancelId(null)}
                          className="px-3 py-1.5 text-xs font-semibold uppercase tracking-wider border border-ink bg-paper hover:bg-paper-alt transition-colors"
                        >
                          Keep
                        </button>
                      </div>
                    )}
                  </div>
                </div>

                {/* Inline Edit Drawer */}
                {isEditing && (
                  <div className="mt-4 pt-4 border-t border-ink/20 grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <label className="block text-xs font-semibold uppercase tracking-wider text-ink">
                        Attendee Name
                      </label>
                      <input
                        type="text"
                        value={editName}
                        maxLength={SCHEMA_LIMITS.ATTENDEE_NAME_MAX}
                        onChange={(e) => setEditName(e.target.value)}
                        className="mt-1 w-full px-3 py-2 text-sm bg-paper border border-ink"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold uppercase tracking-wider text-ink">
                        Notes ({editNotes.length}/{SCHEMA_LIMITS.BOOKING_NOTES_MAX})
                      </label>
                      <input
                        type="text"
                        value={editNotes}
                        maxLength={SCHEMA_LIMITS.BOOKING_NOTES_MAX}
                        onChange={(e) => setEditNotes(e.target.value)}
                        placeholder="Add studio or material notes"
                        className="mt-1 w-full px-3 py-2 text-sm bg-paper border border-ink"
                      />
                    </div>
                    <div className="sm:col-span-2 flex items-center justify-end gap-2">
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => setEditingId(null)}
                        className="px-3.5 py-2 text-xs font-semibold uppercase tracking-wider border border-ink hover:bg-paper-alt"
                      >
                        Cancel
                      </button>
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => void saveEdit(booking.id)}
                        className="px-4 py-2 text-xs font-semibold uppercase tracking-wider bg-ink text-paper hover:bg-ink/85"
                      >
                        {isBusy ? 'Saving...' : 'Save Changes'}
                      </button>
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </section>
  );
}
