import { ArrowRight } from 'lucide-react';
import { COLOR_THEME_META, Instructor, Workshop } from '../types/scheduler';

interface InstructorsViewProps {
  instructors: Instructor[];
  workshops: Workshop[];
  onFilterByInstructor: (instructorId: string) => void;
}

export function InstructorsView({
  instructors,
  workshops,
  onFilterByInstructor,
}: InstructorsViewProps) {
  return (
    <section aria-label="Studio Instructors" className="space-y-6">
      <div className="border-b border-ink pb-5">
        <p className="text-xs font-medium tracking-[0.14em] uppercase text-ink-muted">
          Teaching Roster
        </p>
        <h2 className="mt-1 font-display text-4xl sm:text-5xl uppercase tracking-tight text-ink">
          Meet Our Instructors
        </h2>
        <p className="mt-2 text-sm text-ink-muted max-w-2xl">
          Every workshop is led by a practicing artist or printmaker in small studio tables of 8 to 12 seats. Select any instructor to jump straight to their open sessions.
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        {instructors.map((inst) => {
          const theme = COLOR_THEME_META[inst.colorTheme];
          const count = workshops.filter((w) => w.instructorId === inst.id).length;
          return (
            <article
              key={inst.id}
              className="border border-ink bg-paper flex flex-col justify-between"
            >
              <div>
                <div className={`${theme.bgClass} border-b border-ink px-6 py-4 flex items-center justify-between gap-4`}>
                  <span className="font-mono text-xs uppercase tracking-wider text-ink">
                    {inst.studioRoom}
                  </span>
                  <span className="font-mono text-xs tabular-nums text-ink">
                    {count} upcoming class{count === 1 ? '' : 'es'}
                  </span>
                </div>

                <div className="p-6">
                  <h3 className="font-display text-3xl uppercase tracking-tight text-ink">
                    {inst.name}
                  </h3>
                  <p className="mt-1 text-xs font-semibold uppercase tracking-wider text-ink-muted">
                    {inst.specialty}
                  </p>
                  <p className="mt-3 text-sm leading-relaxed text-ink/90">
                    {inst.bio}
                  </p>
                </div>
              </div>

              <div className="px-6 pb-6">
                <button
                  type="button"
                  onClick={() => onFilterByInstructor(inst.id)}
                  className="inline-flex items-center gap-2 pb-1 border-b-[1.5px] border-ink text-xs font-semibold uppercase tracking-[0.14em] hover:opacity-70 transition-opacity"
                >
                  <span>View Scheduled Classes</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
              </div>
            </article>
          );
        })}
      </div>
    </section>
  );
}
