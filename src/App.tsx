import { useCallback, useEffect, useMemo, useState } from 'react';
import { CalendarDays, Plus, Search, UploadCloud } from 'lucide-react';
import { BookingModal } from './components/BookingModal';
import { BookingsManager } from './components/BookingsManager';
import { CalendarView } from './components/CalendarView';
import { ErrorBoundary } from './components/ErrorBoundary';
import { InstructorsView } from './components/InstructorsView';
import { NewWorkshopModal } from './components/NewWorkshopModal';
import { TopBar } from './components/TopBar';
import { WorkshopCard } from './components/WorkshopCard';
import { FirebaseProvider, useFirebase } from './context/FirebaseContext';
import { DEFAULT_INSTRUCTORS, DEFAULT_WORKSHOPS } from './data/seedCatalog';
import {
  bookWorkshopSlot,
  cancelBookingSlot,
  createWorkshopSlot,
  deleteWorkshopSlot,
  fetchInstructors,
  fetchWorkshops,
  markBookingCompleted,
  seedStudioCatalog,
  subscribeBookings,
  updateBookingDetails,
} from './lib/workshopService';
import {
  Booking,
  COLOR_THEME_META,
  ColorTheme,
  CreateBookingInput,
  CreateWorkshopInput,
  Instructor,
  ViewTab,
  Workshop,
} from './types/scheduler';

function SchedulerApp() {
  const { user, authReady, isAdmin, authBusy, authError, signInWithGoogle, signOutUser, clearAuthError } =
    useFirebase();

  const [activeTab, setActiveTab] = useState<ViewTab>('workshops');
  const [instructors, setInstructors] = useState<Instructor[]>(DEFAULT_INSTRUCTORS);
  const [workshops, setWorkshops] = useState<Workshop[]>(DEFAULT_WORKSHOPS);
  const [catalogSource, setCatalogSource] = useState<'preview' | 'cloud'>('preview');
  const [catalogLoading, setCatalogLoading] = useState(true);
  const [seeding, setSeeding] = useState(false);

  const [bookings, setBookings] = useState<Booking[]>([]);
  const [bookingsLoading, setBookingsLoading] = useState(false);
  const [adminScopeAll, setAdminScopeAll] = useState(false);

  // Filters on Workshops view
  const [colorFilter, setColorFilter] = useState<'all' | ColorTheme>('all');
  const [instructorFilter, setInstructorFilter] = useState<string>('all');
  const [searchQuery, setSearchQuery] = useState('');

  // Active Modals
  const [selectedWorkshop, setSelectedWorkshop] = useState<Workshop | null>(null);
  const [newWorkshopModalOpen, setNewWorkshopModalOpen] = useState(false);
  const [newWorkshopDate, setNewWorkshopDate] = useState<string | undefined>(undefined);
  const [bannerError, setBannerError] = useState<string | null>(null);
  const [bannerNotice, setBannerNotice] = useState<string | null>(null);

  const loadCatalog = useCallback(async () => {
    setCatalogLoading(true);
    try {
      const [cloudInstructors, cloudWorkshops] = await Promise.all([
        fetchInstructors(isAdmin),
        fetchWorkshops(isAdmin),
      ]);
      if (cloudWorkshops.length > 0 || cloudInstructors.length > 0) {
        setInstructors(cloudInstructors.length > 0 ? cloudInstructors : DEFAULT_INSTRUCTORS);
        setWorkshops(cloudWorkshops);
        setCatalogSource('cloud');
      } else {
        setInstructors(DEFAULT_INSTRUCTORS);
        setWorkshops(DEFAULT_WORKSHOPS);
        setCatalogSource('preview');
      }
    } catch (err) {
      console.error('Failed loading studio catalog:', err);
      setInstructors(DEFAULT_INSTRUCTORS);
      setWorkshops(DEFAULT_WORKSHOPS);
      setCatalogSource('preview');
    } finally {
      setCatalogLoading(false);
    }
  }, [isAdmin]);

  useEffect(() => {
    if (!authReady) return;
    void loadCatalog();
  }, [authReady, loadCatalog]);

  const uid = user?.uid ?? null;
  useEffect(() => {
    if (!authReady || !uid) {
      setBookings([]);
      setBookingsLoading(false);
      return;
    }
    setBookingsLoading(true);
    const scopeAll = isAdmin && adminScopeAll;
    const unsubscribe = subscribeBookings(
      uid,
      scopeAll,
      (nextBookings) => {
        setBookings(nextBookings);
        setBookingsLoading(false);
      },
      (err) => {
        console.error('Booking subscription error:', err);
        setBookingsLoading(false);
        setBannerError('Unable to sync bookings right now. Please refresh or check permissions.');
      },
    );
    return unsubscribe;
  }, [authReady, uid, isAdmin, adminScopeAll]);

  const handlePublishSeedCatalog = async () => {
    setBannerError(null);
    setBannerNotice(null);
    setSeeding(true);
    try {
      await seedStudioCatalog();
      await loadCatalog();
      setBannerNotice('Studio schedule published to Firestore. Attendees can now book live seats.');
    } catch (err) {
      setBannerError(err instanceof Error ? err.message : 'Unable to publish sample schedule.');
    } finally {
      setSeeding(false);
    }
  };

  const handleSubmitBooking = async (
    workshop: Workshop,
    input: CreateBookingInput,
  ): Promise<Booking> => {
    if (!user) {
      throw new Error('Please sign in with Google to reserve a slot.');
    }
    let targetWorkshop = workshop;
    if (workshop.isPreviewOnly) {
      if (!isAdmin) {
        throw new Error('The studio schedule has not been published to the cloud yet.');
      }
      await seedStudioCatalog();
      const refreshed = await fetchWorkshops(true);
      setWorkshops(refreshed);
      setInstructors(await fetchInstructors(true));
      setCatalogSource('cloud');
      const matched = refreshed.find((w) => w.id === workshop.id);
      if (!matched) {
        throw new Error('Unable to locate the published workshop slot.');
      }
      targetWorkshop = matched;
    }

    const created = await bookWorkshopSlot(targetWorkshop, user, input);
    setWorkshops((prev) =>
      prev.map((w) =>
        w.id === targetWorkshop.id
          ? { ...w, bookedCount: w.bookedCount + created.seats, lastBookingId: created.id }
          : w,
      ),
    );
    return created;
  };

  const handleUpdateBooking = async (
    bookingId: string,
    updates: { attendeeName: string; notes: string },
  ) => {
    await updateBookingDetails(bookingId, updates);
    setBannerNotice('Booking details updated.');
  };

  const handleCancelBooking = async (booking: Booking) => {
    const matchedWorkshop = workshops.find((w) => w.id === booking.workshopId && !w.isPreviewOnly);
    const currentBooked = matchedWorkshop ? matchedWorkshop.bookedCount : null;
    await cancelBookingSlot(booking, currentBooked);
    if (matchedWorkshop) {
      setWorkshops((prev) =>
        prev.map((w) =>
          w.id === booking.workshopId
            ? { ...w, bookedCount: Math.max(0, w.bookedCount - booking.seats) }
            : w,
        ),
      );
    }
    setBannerNotice(`Cancelled reservation for ${booking.workshopTitle}.`);
  };

  const handleMarkCompleted = async (bookingId: string) => {
    await markBookingCompleted(bookingId);
    setBannerNotice('Booking marked as completed.');
  };

  const handleCreateWorkshop = async (input: CreateWorkshopInput) => {
    if (catalogSource === 'preview') {
      await seedStudioCatalog();
    }
    const created = await createWorkshopSlot(input);
    const [refreshedInst, refreshedWs] = await Promise.all([
      fetchInstructors(true),
      fetchWorkshops(true),
    ]);
    setInstructors(refreshedInst.length > 0 ? refreshedInst : DEFAULT_INSTRUCTORS);
    setWorkshops(
      refreshedWs.some((w) => w.id === created.id) ? refreshedWs : [...refreshedWs, created],
    );
    setCatalogSource('cloud');
    setBannerNotice(`Published "${created.title}" to the live studio schedule.`);
  };

  const handleDeleteWorkshop = async (workshop: Workshop) => {
    setBannerError(null);
    try {
      await deleteWorkshopSlot(workshop.id);
      setWorkshops((prev) => prev.filter((w) => w.id !== workshop.id));
      setBannerNotice(`Removed "${workshop.title}" from the schedule.`);
    } catch (err) {
      setBannerError(err instanceof Error ? err.message : 'Unable to delete workshop.');
    }
  };

  const filteredWorkshops = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return workshops.filter((ws) => {
      if (colorFilter !== 'all' && ws.colorTheme !== colorFilter) return false;
      if (instructorFilter !== 'all' && ws.instructorId !== instructorFilter) return false;
      if (!q) return true;
      return (
        ws.title.toLowerCase().includes(q) ||
        ws.description.toLowerCase().includes(q) ||
        ws.instructorName.toLowerCase().includes(q) ||
        ws.category.toLowerCase().includes(q) ||
        ws.location.toLowerCase().includes(q)
      );
    });
  }, [workshops, colorFilter, instructorFilter, searchQuery]);

  const activeBookingsCount = useMemo(
    () => bookings.filter((b) => b.status === 'confirmed').length,
    [bookings],
  );

  const openSeatsTotal = useMemo(
    () => workshops.reduce((sum, w) => sum + Math.max(0, w.capacity - w.bookedCount), 0),
    [workshops],
  );

  const handleFilterByInstructor = (instId: string) => {
    setInstructorFilter(instId);
    setColorFilter('all');
    setSearchQuery('');
    setActiveTab('workshops');
  };

  return (
    <div className="min-h-screen bg-paper text-ink flex flex-col">
      {/* Editorial Frame Strip */}
      <div className="h-2 w-full flex" aria-hidden="true">
        <div className="flex-1 bg-bright-pink" />
        <div className="flex-1 bg-warm-yellow" />
        <div className="flex-1 bg-baby-blue" />
      </div>

      <TopBar
        activeTab={activeTab}
        onSelectTab={setActiveTab}
        bookingCount={activeBookingsCount}
        userName={user?.displayName ?? user?.email ?? null}
        authBusy={authBusy}
        onAuthAction={() => {
          if (user) {
            void signOutUser();
          } else {
            void signInWithGoogle();
          }
        }}
      />

      <main className="flex-1 max-w-[1320px] w-full mx-auto px-5 sm:px-8 py-8 sm:py-10 space-y-8">
        {/* Contextual Alerts */}
        {authError && (
          <div role="alert" className="p-4 border border-ink bg-bright-pink/40 flex items-center justify-between gap-4 text-sm">
            <span>{authError}</span>
            <button type="button" onClick={clearAuthError} className="text-xs font-semibold uppercase underline">
              Dismiss
            </button>
          </div>
        )}

        {bannerError && (
          <div role="alert" className="p-4 border border-ink bg-bright-pink/40 flex items-center justify-between gap-4 text-sm">
            <span>{bannerError}</span>
            <button type="button" onClick={() => setBannerError(null)} className="text-xs font-semibold uppercase underline">
              Dismiss
            </button>
          </div>
        )}

        {bannerNotice && (
          <div className="p-4 border border-ink bg-baby-blue/45 flex items-center justify-between gap-4 text-sm">
            <span>{bannerNotice}</span>
            <button type="button" onClick={() => setBannerNotice(null)} className="text-xs font-semibold uppercase underline">
              Dismiss
            </button>
          </div>
        )}

        {/* Admin Cloud Initialization Prompt (Explicit User Action Only) */}
        {isAdmin && catalogSource === 'preview' && !catalogLoading && (
          <div className="border border-ink bg-warm-yellow/45 p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <p className="font-semibold text-sm text-ink">
                Studio preview schedule is ready to publish
              </p>
              <p className="mt-0.5 text-xs text-ink/80">
                Publish these 6 sample workshops and 4 instructors to Firestore so bookings sync across devices.
              </p>
            </div>
            <button
              type="button"
              disabled={seeding}
              onClick={() => void handlePublishSeedCatalog()}
              className="inline-flex items-center gap-2 px-4 py-2.5 text-xs font-semibold uppercase tracking-wider bg-ink text-paper hover:bg-ink/85 transition-colors whitespace-nowrap shrink-0 disabled:opacity-50"
            >
              <UploadCloud className="w-4 h-4" />
              {seeding ? 'Publishing...' : 'Publish Sample Schedule'}
            </button>
          </div>
        )}

        {/* WORKSHOPS CATALOG VIEW */}
        {activeTab === 'workshops' && (
          <div className="space-y-8">
            {/* Editorial Header Band */}
            <section className="border-b border-ink pb-7 flex flex-col lg:flex-row lg:items-end justify-between gap-6">
              <div className="max-w-2xl">
                <p className="font-mono text-xs uppercase tracking-[0.16em] text-ink-muted">
                  Upcoming Workshops · Small Studio Tables
                </p>
                <h1 className="mt-2 font-display text-5xl sm:text-6xl uppercase leading-[0.98] tracking-tight text-ink text-balance">
                  Cut, Print, Stitch & Make Together
                </h1>
                <p className="mt-3 text-[15px] leading-relaxed text-ink-muted">
                  Book hands-on sessions across journaling, Risograph printmaking, cyanotype bookbinding, and ceramics. Journals, papers, inks, and studio tools are all supplied.
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-3 shrink-0">
                <button
                  type="button"
                  onClick={() => setActiveTab('calendar')}
                  className="inline-flex items-center gap-2 px-4 py-2.5 text-xs font-semibold uppercase tracking-wider border border-ink bg-paper hover:bg-paper-alt transition-colors whitespace-nowrap"
                >
                  <CalendarDays className="w-4 h-4" />
                  Open Calendar View
                </button>
                {isAdmin && (
                  <button
                    type="button"
                    onClick={() => {
                      setNewWorkshopDate(undefined);
                      setNewWorkshopModalOpen(true);
                    }}
                    className="inline-flex items-center gap-2 px-4 py-2.5 text-xs font-semibold uppercase tracking-wider bg-ink text-paper hover:bg-ink/85 transition-colors whitespace-nowrap"
                  >
                    <Plus className="w-4 h-4" />
                    New Workshop
                  </button>
                )}
              </div>
            </section>

            {/* Operational Filter & Search Toolbar */}
            <section
              aria-label="Filter workshops"
              className="flex flex-col lg:flex-row lg:items-center justify-between gap-4"
            >
              <div className="flex flex-wrap items-center gap-3">
                {/* Color Block Segmented Filter */}
                <div className="inline-flex border border-ink bg-paper">
                  <button
                    type="button"
                    onClick={() => setColorFilter('all')}
                    className={`px-3.5 py-2 text-xs font-semibold uppercase tracking-wider whitespace-nowrap transition-colors ${
                      colorFilter === 'all' ? 'bg-ink text-paper' : 'text-ink hover:bg-paper-alt'
                    }`}
                  >
                    All Colors
                  </button>
                  {(['bright-pink', 'warm-yellow', 'baby-blue'] as ColorTheme[]).map((themeKey) => {
                    const meta = COLOR_THEME_META[themeKey];
                    const active = colorFilter === themeKey;
                    return (
                      <button
                        key={themeKey}
                        type="button"
                        onClick={() => setColorFilter(themeKey)}
                        className={`px-3 py-2 text-xs font-semibold uppercase tracking-wider border-l border-ink whitespace-nowrap inline-flex items-center gap-1.5 transition-colors ${
                          active ? `${meta.bgClass} text-ink` : 'text-ink hover:bg-paper-alt'
                        }`}
                      >
                        <span
                          className={`w-2.5 h-2.5 border border-ink ${meta.swatchClass}`}
                          aria-hidden="true"
                        />
                        {meta.label}
                      </button>
                    );
                  })}
                </div>

                {/* Instructor Select */}
                <select
                  aria-label="Filter by instructor"
                  value={instructorFilter}
                  onChange={(e) => setInstructorFilter(e.target.value)}
                  className="px-3.5 py-2 text-xs font-semibold uppercase tracking-wider bg-paper border border-ink focus:outline-none focus:ring-2 focus:ring-ink"
                >
                  <option value="all">All Instructors</option>
                  {instructors.map((inst) => (
                    <option key={inst.id} value={inst.id}>
                      {inst.name}
                    </option>
                  ))}
                </select>
              </div>

              {/* Search + Tabular Summary */}
              <div className="flex flex-col sm:flex-row sm:items-center gap-3">
                <span className="text-xs font-mono tabular-nums text-ink-muted whitespace-nowrap">
                  {filteredWorkshops.length} class{filteredWorkshops.length === 1 ? '' : 'es'} ·{' '}
                  {openSeatsTotal} open seats
                </span>
                <div className="relative w-full sm:w-64">
                  <Search className="w-4 h-4 text-ink-muted absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    type="search"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Search classes..."
                    aria-label="Search workshops"
                    className="w-full pl-9 pr-3 py-2 text-sm bg-paper border border-ink focus:outline-none focus:ring-2 focus:ring-ink"
                  />
                </div>
              </div>
            </section>

            {/* 3-Column Poster Card Grid */}
            {catalogLoading ? (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                {[1, 2, 3].map((i) => (
                  <div
                    key={i}
                    className="border border-ink bg-paper-alt p-7 min-h-[370px] animate-pulse flex flex-col justify-between"
                  >
                    <div className="space-y-4">
                      <div className="h-7 w-24 rounded-full bg-paper" />
                      <div className="h-10 w-5/6 bg-paper" />
                      <div className="h-16 w-full bg-paper" />
                    </div>
                    <div className="h-6 w-24 bg-paper" />
                  </div>
                ))}
              </div>
            ) : filteredWorkshops.length === 0 ? (
              <div className="border border-ink bg-paper p-10">
                <h2 className="font-display text-3xl uppercase text-ink">No workshops match these filters</h2>
                <p className="mt-2 text-sm text-ink-muted">
                  Clear your color, instructor, or search filters to view the full studio lineup.
                </p>
                <button
                  type="button"
                  onClick={() => {
                    setColorFilter('all');
                    setInstructorFilter('all');
                    setSearchQuery('');
                  }}
                  className="mt-5 px-4 py-2 text-xs font-semibold uppercase tracking-wider bg-ink text-paper hover:bg-ink/85"
                >
                  Reset Filters
                </button>
              </div>
            ) : (
              <section aria-label="Workshop cards" className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                {filteredWorkshops.map((ws) => (
                  <WorkshopCard
                    key={ws.id}
                    workshop={ws}
                    onBook={setSelectedWorkshop}
                    onDelete={handleDeleteWorkshop}
                    isAdmin={isAdmin}
                  />
                ))}
              </section>
            )}

            {/* Quiet Editorial Footnote (Inspired by reference poster) */}
            <p className="text-xs leading-relaxed text-ink-muted border-t border-ink/20 pt-5">
              Journal and all materials supplied: paper scraps, ephemera, studio inks, stickers, and binding threads. Just bring yourself (and maybe a snack). Tables are small and fill fast—reserve your slot online and manage changes anytime under Bookings.
            </p>
          </div>
        )}

        {/* CALENDAR VIEW */}
        {activeTab === 'calendar' && (
          <CalendarView
            workshops={workshops}
            onBookWorkshop={setSelectedWorkshop}
            isAdmin={isAdmin}
            onAddWorkshopOnDate={(dateStr) => {
              setNewWorkshopDate(dateStr);
              setNewWorkshopModalOpen(true);
            }}
          />
        )}

        {/* BOOKING MANAGEMENT VIEW */}
        {activeTab === 'bookings' && (
          <BookingsManager
            bookings={bookings}
            loading={bookingsLoading}
            isAdmin={isAdmin}
            adminScopeAll={adminScopeAll}
            onToggleAdminScope={setAdminScopeAll}
            onUpdateBooking={handleUpdateBooking}
            onCancelBooking={handleCancelBooking}
            onMarkCompleted={handleMarkCompleted}
            onBrowseWorkshops={() => setActiveTab('workshops')}
          />
        )}

        {/* INSTRUCTORS ROSTER VIEW */}
        {activeTab === 'instructors' && (
          <InstructorsView
            instructors={instructors}
            workshops={workshops}
            onFilterByInstructor={handleFilterByInstructor}
          />
        )}
      </main>

      {/* Clean Quiet Editorial Footer */}
      <footer className="border-t border-ink mt-12 bg-paper">
        <div className="max-w-[1320px] mx-auto px-5 sm:px-8 py-6 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 text-xs text-ink-muted">
          <p>Paperfold Studio · Creative Workshop Scheduler</p>
          <div className="flex items-center gap-5">
            <button
              type="button"
              onClick={() => setActiveTab('workshops')}
              className="hover:text-ink transition-colors"
            >
              Workshops
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('calendar')}
              className="hover:text-ink transition-colors"
            >
              Calendar
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('bookings')}
              className="hover:text-ink transition-colors"
            >
              Bookings
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('instructors')}
              className="hover:text-ink transition-colors"
            >
              Instructors
            </button>
          </div>
        </div>
      </footer>

      {/* Booking Modal */}
      <BookingModal
        workshop={selectedWorkshop}
        onClose={() => setSelectedWorkshop(null)}
        onSubmitBooking={handleSubmitBooking}
        onGoToBookings={() => setActiveTab('bookings')}
      />

      {/* Admin New Workshop Modal */}
      <NewWorkshopModal
        open={newWorkshopModalOpen}
        initialDate={newWorkshopDate}
        instructors={instructors}
        onClose={() => setNewWorkshopModalOpen(false)}
        onCreateWorkshop={handleCreateWorkshop}
      />
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <FirebaseProvider>
        <SchedulerApp />
      </FirebaseProvider>
    </ErrorBoundary>
  );
}
