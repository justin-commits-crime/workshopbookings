import React, { useEffect, useState } from 'react';
import { X } from 'lucide-react';
import {
  COLOR_THEME_META,
  ColorTheme,
  CreateWorkshopInput,
  Instructor,
  SCHEMA_LIMITS,
} from '../types/scheduler';

interface NewWorkshopModalProps {
  open: boolean;
  initialDate?: string;
  instructors: Instructor[];
  onClose: () => void;
  onCreateWorkshop: (input: CreateWorkshopInput) => Promise<void>;
}

const COLOR_OPTIONS: ColorTheme[] = ['bright-pink', 'warm-yellow', 'baby-blue'];

export function NewWorkshopModal({
  open,
  initialDate,
  instructors,
  onClose,
  onCreateWorkshop,
}: NewWorkshopModalProps) {
  const [title, setTitle] = useState('');
  const [subtitle, setSubtitle] = useState('');
  const [description, setDescription] = useState('');
  const [category, setCategory] = useState('Journaling');
  const [instructorId, setInstructorId] = useState('');
  const [date, setDate] = useState('2026-12-22');
  const [startTime, setStartTime] = useState('14:00');
  const [endTime, setEndTime] = useState('16:00');
  const [location, setLocation] = useState('Studio Table A, Paperfold');
  const [capacity, setCapacity] = useState(10);
  const [price, setPrice] = useState(50);
  const [colorTheme, setColorTheme] = useState<ColorTheme>('bright-pink');
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    setErrorMsg(null);
    if (initialDate) setDate(initialDate);
    if (instructors.length > 0 && !instructorId) {
      setInstructorId(instructors[0].id);
      setLocation(`${instructors[0].studioRoom}, Paperfold`);
    }
  }, [open, initialDate, instructors, instructorId]);

  if (!open) return null;

  const selectedInstructor = instructors.find((i) => i.id === instructorId) ?? instructors[0];

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedInstructor) {
      setErrorMsg('Please select an instructor.');
      return;
    }
    setErrorMsg(null);
    setSubmitting(true);
    try {
      await onCreateWorkshop({
        title,
        subtitle,
        description,
        category,
        instructorId: selectedInstructor.id,
        instructorName: selectedInstructor.name,
        date,
        startTime,
        endTime,
        location,
        capacity: Number(capacity),
        price: Number(price),
        colorTheme,
      });
      setTitle('');
      setSubtitle('');
      setDescription('');
      onClose();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to schedule workshop.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="new-workshop-title"
      className="fixed inset-0 z-50 bg-ink/55 flex items-center justify-center p-4 sm:p-6 overflow-y-auto"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="w-full max-w-2xl bg-paper border border-ink my-auto overflow-hidden">
        <div className={`${COLOR_THEME_META[colorTheme].bgClass} border-b border-ink px-6 py-5 flex items-center justify-between gap-4`}>
          <div>
            <p className="font-mono text-[11px] uppercase tracking-wider text-ink/85">
              Studio Organizer
            </p>
            <h2 id="new-workshop-title" className="font-display text-3xl uppercase tracking-tight text-ink">
              Schedule New Workshop Slot
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close new workshop form"
            className="p-2 bg-paper border border-ink hover:bg-paper-alt transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-4">
          {errorMsg && (
            <div role="alert" className="p-3 bg-bright-pink/40 border border-ink text-xs font-medium text-ink">
              {errorMsg}
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="sm:col-span-2">
              <label className="block text-xs font-semibold uppercase tracking-wider text-ink">
                Workshop Title
              </label>
              <input
                type="text"
                required
                minLength={SCHEMA_LIMITS.WORKSHOP_TITLE_MIN}
                maxLength={SCHEMA_LIMITS.WORKSHOP_TITLE_MAX}
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="e.g. Pocket Accordion Sketchbook Workshop"
                className="mt-1 w-full px-3 py-2 text-sm bg-paper border border-ink"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold uppercase tracking-wider text-ink">
                Category
              </label>
              <input
                type="text"
                required
                minLength={SCHEMA_LIMITS.CATEGORY_MIN}
                maxLength={SCHEMA_LIMITS.CATEGORY_MAX}
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                placeholder="Journaling, Printmaking, Ceramics..."
                className="mt-1 w-full px-3 py-2 text-sm bg-paper border border-ink"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold uppercase tracking-wider text-ink">
                Instructor
              </label>
              <select
                value={selectedInstructor?.id ?? ''}
                onChange={(e) => {
                  setInstructorId(e.target.value);
                  const found = instructors.find((i) => i.id === e.target.value);
                  if (found) setLocation(`${found.studioRoom}, Paperfold`);
                }}
                className="mt-1 w-full px-3 py-2 text-sm bg-paper border border-ink"
              >
                {instructors.map((inst) => (
                  <option key={inst.id} value={inst.id}>
                    {inst.name} ({inst.studioRoom})
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold uppercase tracking-wider text-ink">
                Date
              </label>
              <input
                type="date"
                required
                value={date}
                onChange={(e) => setDate(e.target.value)}
                className="mt-1 w-full px-3 py-2 text-sm font-mono bg-paper border border-ink"
              />
            </div>

            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="block text-xs font-semibold uppercase tracking-wider text-ink">
                  Start
                </label>
                <input
                  type="time"
                  required
                  value={startTime}
                  onChange={(e) => setStartTime(e.target.value)}
                  className="mt-1 w-full px-3 py-2 text-sm font-mono bg-paper border border-ink"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold uppercase tracking-wider text-ink">
                  End
                </label>
                <input
                  type="time"
                  required
                  value={endTime}
                  onChange={(e) => setEndTime(e.target.value)}
                  className="mt-1 w-full px-3 py-2 text-sm font-mono bg-paper border border-ink"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold uppercase tracking-wider text-ink">
                Studio Room / Location
              </label>
              <input
                type="text"
                required
                maxLength={SCHEMA_LIMITS.LOCATION_MAX}
                value={location}
                onChange={(e) => setLocation(e.target.value)}
                className="mt-1 w-full px-3 py-2 text-sm bg-paper border border-ink"
              />
            </div>

            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="block text-xs font-semibold uppercase tracking-wider text-ink">
                  Capacity
                </label>
                <input
                  type="number"
                  required
                  min={SCHEMA_LIMITS.CAPACITY_MIN}
                  max={SCHEMA_LIMITS.CAPACITY_MAX}
                  value={capacity}
                  onChange={(e) => setCapacity(Number(e.target.value))}
                  className="mt-1 w-full px-3 py-2 text-sm font-mono tabular-nums bg-paper border border-ink"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold uppercase tracking-wider text-ink">
                  Price ($)
                </label>
                <input
                  type="number"
                  required
                  min={SCHEMA_LIMITS.PRICE_MIN}
                  max={SCHEMA_LIMITS.PRICE_MAX}
                  value={price}
                  onChange={(e) => setPrice(Number(e.target.value))}
                  className="mt-1 w-full px-3 py-2 text-sm font-mono tabular-nums bg-paper border border-ink"
                />
              </div>
            </div>

            <div className="sm:col-span-2">
              <span className="block text-xs font-semibold uppercase tracking-wider text-ink">
                Card & Calendar Color
              </span>
              <div className="mt-1.5 grid grid-cols-3 gap-2.5">
                {COLOR_OPTIONS.map((themeKey) => {
                  const meta = COLOR_THEME_META[themeKey];
                  const active = colorTheme === themeKey;
                  return (
                    <button
                      key={themeKey}
                      type="button"
                      onClick={() => setColorTheme(themeKey)}
                      className={`${meta.bgClass} py-2.5 px-3 text-xs font-semibold uppercase tracking-wider border border-ink transition-all ${
                        active ? 'ring-2 ring-ink ring-offset-2 ring-offset-paper' : 'opacity-80 hover:opacity-100'
                      }`}
                    >
                      {meta.label}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="sm:col-span-2">
              <label className="block text-xs font-semibold uppercase tracking-wider text-ink">
                Description
              </label>
              <textarea
                rows={3}
                required
                minLength={SCHEMA_LIMITS.WORKSHOP_DESC_MIN}
                maxLength={SCHEMA_LIMITS.WORKSHOP_DESC_MAX}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Describe what makers will create and what materials are provided..."
                className="mt-1 w-full px-3 py-2 text-sm bg-paper border border-ink resize-none"
              />
            </div>
          </div>

          <div className="pt-3 border-t border-ink/20 flex items-center justify-end gap-3">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2.5 text-xs font-semibold uppercase tracking-wider border border-ink hover:bg-paper-alt"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="px-5 py-2.5 text-xs font-semibold uppercase tracking-wider bg-ink text-paper hover:bg-ink/85 disabled:opacity-50"
            >
              {submitting ? 'Publishing...' : 'Publish Workshop'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
