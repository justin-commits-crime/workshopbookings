import { useMemo, useState } from 'react';
import { ChevronLeft, ChevronRight, Plus } from 'lucide-react';
import {
  COLOR_THEME_META,
  formatDisplayDate,
  formatTimeRange,
  Workshop,
} from '../types/scheduler';

interface CalendarViewProps {
  workshops: Workshop[];
  onBookWorkshop: (workshop: Workshop) => void;
  isAdmin: boolean;
  onAddWorkshopOnDate: (dateStr: string) => void;
}

const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

function pad2(n: number): string {
  return String(n).padStart(2, '0');
}

function toIsoDate(year: number, monthIndex: number, day: number): string {
  return `${year}-${pad2(monthIndex + 1)}-${pad2(day)}`;
}

export function CalendarView({
  workshops,
  onBookWorkshop,
  isAdmin,
  onAddWorkshopOnDate,
}: CalendarViewProps) {
  // Default to the month of the first upcoming workshop (December 2026) or current month
  const initialDate = useMemo(() => {
    if (workshops.length > 0 && workshops[0].date) {
      const [y, m] = workshops[0].date.split('-').map(Number);
      if (y && m) return { year: y, month: m - 1, selected: workshops[0].date };
    }
    const now = new Date();
    return {
      year: now.getFullYear(),
      month: now.getMonth(),
      selected: toIsoDate(now.getFullYear(), now.getMonth(), now.getDate()),
    };
  }, [workshops]);

  const [viewYear, setViewYear] = useState(initialDate.year);
  const [viewMonth, setViewMonth] = useState(initialDate.month);
  const [selectedDate, setSelectedDate] = useState(initialDate.selected);

  const workshopsByDate = useMemo(() => {
    const map = new Map<string, Workshop[]>();
    for (const ws of workshops) {
      const existing = map.get(ws.date) ?? [];
      existing.push(ws);
      map.set(ws.date, existing);
    }
    return map;
  }, [workshops]);

  const calendarCells = useMemo(() => {
    const firstDayOfMonth = new Date(viewYear, viewMonth, 1).getDay();
    const daysInMonth = new Date(viewYear, viewMonth + 1, 0).getDate();
    const daysInPrevMonth = new Date(viewYear, viewMonth, 0).getDate();

    const cells: { iso: string; dayNumber: number; inMonth: boolean }[] = [];

    for (let i = firstDayOfMonth - 1; i >= 0; i--) {
      const prevDay = daysInPrevMonth - i;
      const d = new Date(viewYear, viewMonth - 1, prevDay);
      cells.push({
        iso: toIsoDate(d.getFullYear(), d.getMonth(), d.getDate()),
        dayNumber: prevDay,
        inMonth: false,
      });
    }

    for (let day = 1; day <= daysInMonth; day++) {
      cells.push({
        iso: toIsoDate(viewYear, viewMonth, day),
        dayNumber: day,
        inMonth: true,
      });
    }

    const trailing = (7 - (cells.length % 7)) % 7;
    for (let day = 1; day <= trailing; day++) {
      const d = new Date(viewYear, viewMonth + 1, day);
      cells.push({
        iso: toIsoDate(d.getFullYear(), d.getMonth(), d.getDate()),
        dayNumber: day,
        inMonth: false,
      });
    }

    return cells;
  }, [viewYear, viewMonth]);

  const monthLabel = new Date(viewYear, viewMonth, 1).toLocaleDateString('en-US', {
    month: 'long',
    year: 'numeric',
  });

  const selectedDayWorkshops = workshopsByDate.get(selectedDate) ?? [];

  const goPrevMonth = () => {
    if (viewMonth === 0) {
      setViewYear((y) => y - 1);
      setViewMonth(11);
    } else {
      setViewMonth((m) => m - 1);
    }
  };

  const goNextMonth = () => {
    if (viewMonth === 11) {
      setViewYear((y) => y + 1);
      setViewMonth(0);
    } else {
      setViewMonth((m) => m + 1);
    }
  };

  const jumpToFirstWorkshop = () => {
    if (workshops.length > 0) {
      const [y, m] = workshops[0].date.split('-').map(Number);
      if (y && m) {
        setViewYear(y);
        setViewMonth(m - 1);
        setSelectedDate(workshops[0].date);
        return;
      }
    }
    const now = new Date();
    setViewYear(now.getFullYear());
    setViewMonth(now.getMonth());
    setSelectedDate(toIsoDate(now.getFullYear(), now.getMonth(), now.getDate()));
  };

  const monthWorkshopCount = useMemo(() => {
    const prefix = `${viewYear}-${pad2(viewMonth + 1)}-`;
    return workshops.filter((w) => w.date.startsWith(prefix)).length;
  }, [workshops, viewYear, viewMonth]);

  return (
    <section aria-label="Workshop Calendar" className="space-y-6">
      {/* Calendar Header Toolbar */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 border-b border-ink pb-5">
        <div>
          <p className="text-xs font-medium tracking-[0.14em] uppercase text-ink-muted">
            Studio Schedule Calendar
          </p>
          <h2 className="mt-1 font-display text-4xl sm:text-5xl uppercase tracking-tight text-ink">
            {monthLabel}
          </h2>
          <p className="mt-1 text-sm text-ink-muted tabular-nums">
            {monthWorkshopCount} scheduled workshop{monthWorkshopCount === 1 ? '' : 's'} this month
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-4">
          {/* Color Palette Key */}
          <div className="flex items-center gap-4 text-xs text-ink-muted">
            <span className="inline-flex items-center gap-1.5">
              <span className="w-3 h-3 bg-bright-pink border border-ink inline-block" aria-hidden="true" />
              Bright Pink
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="w-3 h-3 bg-warm-yellow border border-ink inline-block" aria-hidden="true" />
              Warm Yellow
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="w-3 h-3 bg-baby-blue border border-ink inline-block" aria-hidden="true" />
              Baby Blue
            </span>
          </div>

          {/* Month Controls */}
          <div className="inline-flex items-center border border-ink bg-paper">
            <button
              type="button"
              onClick={goPrevMonth}
              aria-label="Previous month"
              className="p-2.5 hover:bg-paper-alt transition-colors border-r border-ink"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={jumpToFirstWorkshop}
              className="px-3.5 py-2 text-xs font-semibold uppercase tracking-wider hover:bg-paper-alt transition-colors border-r border-ink whitespace-nowrap"
            >
              Next Up
            </button>
            <button
              type="button"
              onClick={goNextMonth}
              aria-label="Next month"
              className="p-2.5 hover:bg-paper-alt transition-colors"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>
        </div>
      </div>

      {/* Main Split: 7-Column Calendar Grid + Day Agenda Side Panel */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Calendar Grid */}
        <div className="lg:col-span-8 border border-ink bg-paper">
          <div className="grid grid-cols-7 border-b border-ink bg-paper-alt">
            {WEEKDAYS.map((day) => (
              <div
                key={day}
                className="py-2.5 px-2 text-center font-mono text-[11px] font-semibold uppercase tracking-wider text-ink-muted border-r last:border-r-0 border-ink/20"
              >
                {day}
              </div>
            ))}
          </div>

          <div className="grid grid-cols-7">
            {calendarCells.map((cell, idx) => {
              const items = workshopsByDate.get(cell.iso) ?? [];
              const isSelected = cell.iso === selectedDate;
              const isLastCol = (idx + 1) % 7 === 0;

              return (
                <button
                  key={cell.iso}
                  type="button"
                  onClick={() => setSelectedDate(cell.iso)}
                  className={`min-h-[104px] sm:min-h-[118px] p-2 text-left flex flex-col justify-start border-b border-ink/20 transition-colors ${
                    !isLastCol ? 'border-r border-ink/20' : ''
                  } ${
                    isSelected
                      ? 'bg-paper-alt ring-2 ring-inset ring-ink'
                      : cell.inMonth
                        ? 'bg-paper hover:bg-paper-alt/60'
                        : 'bg-paper-alt/40 text-ink-muted/60 hover:bg-paper-alt/70'
                  }`}
                >
                  <div className="w-full flex items-center justify-between">
                    <span
                      className={`font-mono text-xs tabular-nums ${
                        isSelected
                          ? 'font-bold bg-ink text-paper px-1.5 py-0.5'
                          : cell.inMonth
                            ? 'font-medium text-ink'
                            : 'text-ink-muted/60'
                      }`}
                    >
                      {cell.dayNumber}
                    </span>
                    {items.length > 0 && (
                      <span className="font-mono text-[10px] tabular-nums text-ink-muted">
                        {items.length}
                      </span>
                    )}
                  </div>

                  <div className="mt-1.5 w-full space-y-1">
                    {items.slice(0, 2).map((ws) => {
                      const theme = COLOR_THEME_META[ws.colorTheme];
                      return (
                        <div
                          key={ws.id}
                          className={`${theme.bgClass} border border-ink px-1.5 py-1 text-[11px] leading-tight text-ink truncate`}
                          title={`${ws.startTime} · ${ws.title}`}
                        >
                          <span className="font-mono font-semibold mr-1">{ws.startTime}</span>
                          <span className="font-medium">{ws.title}</span>
                        </div>
                      );
                    })}
                    {items.length > 2 && (
                      <div className="text-[10px] font-mono text-ink-muted pl-0.5">
                        +{items.length - 2} more
                      </div>
                    )}
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        {/* Right Side Panel: Selected Day Slots */}
        <aside className="lg:col-span-4 border border-ink bg-paper p-6">
          <div className="flex items-start justify-between gap-3 border-b border-ink/20 pb-4">
            <div>
              <p className="font-mono text-[11px] uppercase tracking-wider text-ink-muted">
                Selected Date
              </p>
              <h3 className="mt-1 font-display text-2xl uppercase tracking-tight text-ink">
                {formatDisplayDate(selectedDate)}
              </h3>
            </div>
            {isAdmin && (
              <button
                type="button"
                onClick={() => onAddWorkshopOnDate(selectedDate)}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold uppercase tracking-wider border border-ink bg-warm-yellow hover:bg-warm-yellow-deep transition-colors whitespace-nowrap shrink-0"
              >
                <Plus className="w-3.5 h-3.5" />
                Add Slot
              </button>
            )}
          </div>

          {selectedDayWorkshops.length === 0 ? (
            <div className="py-10 text-left">
              <p className="text-sm font-medium text-ink">No workshops scheduled on this day.</p>
              <p className="mt-1.5 text-xs leading-relaxed text-ink-muted">
                Select a highlighted date on the calendar to inspect open sessions and book a seat.
              </p>
              {workshops.length > 0 && (
                <button
                  type="button"
                  onClick={jumpToFirstWorkshop}
                  className="mt-5 pb-0.5 border-b border-ink text-xs font-semibold uppercase tracking-wider hover:opacity-70 transition-opacity"
                >
                  Jump to next available workshop
                </button>
              )}
            </div>
          ) : (
            <div className="mt-5 space-y-4">
              {selectedDayWorkshops.map((ws) => {
                const theme = COLOR_THEME_META[ws.colorTheme];
                const seatsLeft = Math.max(0, ws.capacity - ws.bookedCount);
                const isFull = seatsLeft === 0;
                return (
                  <div key={ws.id} className={`${theme.bgClass} border border-ink p-4`}>
                    <div className="flex items-center justify-between gap-2 text-xs font-mono tabular-nums text-ink/85">
                      <span>{formatTimeRange(ws.startTime, ws.endTime)}</span>
                      <span>{isFull ? 'Sold out' : `${seatsLeft} left`}</span>
                    </div>
                    <h4 className="mt-2 font-display text-2xl leading-tight uppercase text-ink">
                      {ws.title}
                    </h4>
                    <p className="mt-1.5 text-xs text-ink/85">
                      {ws.instructorName} · {ws.location} · ${ws.price}
                    </p>
                    <button
                      type="button"
                      disabled={isFull}
                      onClick={() => onBookWorkshop(ws)}
                      className={`mt-4 inline-block px-4 py-2 text-xs font-semibold uppercase tracking-wider bg-ink text-paper transition-opacity ${
                        isFull ? 'opacity-45 cursor-not-allowed' : 'hover:opacity-85'
                      }`}
                    >
                      {isFull ? 'Waitlist Full' : 'Book This Slot'}
                    </button>
                  </div>
                );
              })}
            </div>
          )}
        </aside>
      </div>
    </section>
  );
}
