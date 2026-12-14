import { Trash2 } from 'lucide-react';
import {
  COLOR_THEME_META,
  formatDisplayDate,
  formatShortDateStamp,
  formatTimeRange,
  Workshop,
} from '../types/scheduler';

interface WorkshopCardProps {
  workshop: Workshop;
  onBook: (workshop: Workshop) => void;
  onDelete?: (workshop: Workshop) => void;
  isAdmin?: boolean;
}

export function WorkshopCard({
  workshop,
  onBook,
  onDelete,
  isAdmin = false,
}: WorkshopCardProps) {
  const theme = COLOR_THEME_META[workshop.colorTheme];
  const { day, month } = formatShortDateStamp(workshop.date);
  const seatsLeft = Math.max(0, workshop.capacity - workshop.bookedCount);
  const isFull = seatsLeft === 0;

  return (
    <article
      className={`${theme.bgClass} border border-ink p-6 sm:p-7 flex flex-col justify-between min-h-[370px] transition-transform duration-150 ease-out hover:-translate-y-0.5`}
    >
      <div>
        {/* Top Row: Signature oval archival date stamp + quiet tabular seat count */}
        <div className="flex items-center justify-between gap-3">
          <div className="inline-flex items-baseline gap-1.5 bg-paper border border-ink rounded-full px-4 py-1 select-none">
            <span className="font-mono text-base font-semibold leading-none tabular-nums text-ink">
              {day}
            </span>
            <span className="font-mono text-[11px] font-medium tracking-wider uppercase leading-none text-ink">
              {month}
            </span>
          </div>

          <span className="font-mono text-xs tabular-nums text-ink/85 whitespace-nowrap">
            {isFull ? 'Sold out' : `${seatsLeft} of ${workshop.capacity} seats`}
          </span>
        </div>

        {/* Display Poster Headline */}
        <h3 className="mt-5 font-display text-[2rem] sm:text-[2.15rem] leading-[1.04] uppercase tracking-tight text-ink text-balance">
          {workshop.title}
        </h3>

        {/* Editorial Body Description */}
        <p className="mt-3.5 text-[15px] leading-relaxed text-ink/90">
          {workshop.description}
        </p>

        {/* Clean Unboxed Metadata */}
        <div className="mt-4 text-xs leading-relaxed text-ink/80 flex flex-wrap items-center gap-x-1.5 gap-y-1">
          <span>{formatDisplayDate(workshop.date)}</span>
          <span aria-hidden="true">·</span>
          <span className="font-mono tabular-nums">
            {formatTimeRange(workshop.startTime, workshop.endTime)}
          </span>
          <span aria-hidden="true">·</span>
          <span>{workshop.location}</span>
          <span aria-hidden="true">·</span>
          <span className="font-medium text-ink">{workshop.instructorName}</span>
        </div>
      </div>

      {/* Bottom Action Row */}
      <div className="mt-8 pt-4 border-t border-ink/20 flex items-center justify-between gap-4">
        <button
          type="button"
          disabled={isFull}
          onClick={() => onBook(workshop)}
          className={`inline-flex items-center gap-2 pb-1 border-b-[1.5px] border-ink text-xs font-semibold uppercase tracking-[0.14em] whitespace-nowrap transition-opacity ${
            isFull ? 'opacity-45 cursor-not-allowed' : 'hover:opacity-70'
          }`}
        >
          {isFull ? 'Waitlist Full' : 'Book Slot'}
        </button>

        <div className="flex items-center gap-4">
          <span className="font-mono text-sm font-medium tabular-nums text-ink">
            ${workshop.price}
          </span>
          {isAdmin && onDelete && !workshop.isPreviewOnly && (
            <button
              type="button"
              onClick={() => onDelete(workshop)}
              aria-label={`Remove ${workshop.title}`}
              title="Remove workshop slot"
              className="p-1.5 text-ink/70 hover:text-ink hover:bg-paper/40 transition-colors"
            >
              <Trash2 className="w-4 h-4" />
            </button>
          )}
        </div>
      </div>
    </article>
  );
}
