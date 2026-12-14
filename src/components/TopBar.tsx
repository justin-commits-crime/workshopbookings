import { ViewTab } from '../types/scheduler';

interface TopBarProps {
  activeTab: ViewTab;
  onSelectTab: (tab: ViewTab) => void;
  bookingCount: number;
  userName: string | null;
  authBusy: boolean;
  onAuthAction: () => void;
}

const NAV_ITEMS: { id: ViewTab; label: string }[] = [
  { id: 'workshops', label: 'Workshops' },
  { id: 'calendar', label: 'Calendar' },
  { id: 'bookings', label: 'Bookings' },
  { id: 'instructors', label: 'Instructors' },
];

export function TopBar({
  activeTab,
  onSelectTab,
  bookingCount,
  userName,
  authBusy,
  onAuthAction,
}: TopBarProps) {
  return (
    <header className="sticky top-0 z-30 bg-paper/95 backdrop-blur-sm border-b border-ink">
      <div className="max-w-[1320px] mx-auto px-5 sm:px-8 h-16 flex items-center justify-between gap-8">
        {/* Zone 1: Single-line display wordmark */}
        <button
          type="button"
          onClick={() => onSelectTab('workshops')}
          className="font-display text-2xl tracking-tight uppercase text-ink whitespace-nowrap shrink-0 hover:opacity-75 transition-opacity"
        >
          Paperfold Studio
        </button>

        {/* Zone 2: Concise single-line text nav links */}
        <nav aria-label="Primary navigation" className="hidden md:flex items-center gap-7">
          {NAV_ITEMS.map((item) => {
            const isActive = activeTab === item.id;
            const showCount = item.id === 'bookings' && bookingCount > 0;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onSelectTab(item.id)}
                className={`relative py-1 text-sm font-medium whitespace-nowrap shrink-0 transition-colors ${
                  isActive ? 'text-ink' : 'text-ink-muted hover:text-ink'
                }`}
              >
                <span>{item.label}</span>
                {showCount && (
                  <span className="ml-1.5 font-mono text-xs tabular-nums text-ink-muted">
                    ({bookingCount})
                  </span>
                )}
                {isActive && (
                  <span
                    aria-hidden="true"
                    className="absolute left-0 right-0 -bottom-[21px] h-[2px] bg-ink"
                  />
                )}
              </button>
            );
          })}
        </nav>

        {/* Zone 3: Single primary action */}
        <div className="shrink-0">
          <button
            type="button"
            disabled={authBusy}
            onClick={onAuthAction}
            className="px-4 py-2 text-xs font-semibold uppercase tracking-wider bg-ink text-paper hover:bg-ink/85 transition-colors whitespace-nowrap shrink-0 disabled:opacity-50"
          >
            {authBusy ? 'Working...' : userName ? `Sign Out · ${userName.split(' ')[0]}` : 'Sign In'}
          </button>
        </div>
      </div>

      {/* Compact mobile navigation row */}
      <nav
        aria-label="Mobile navigation"
        className="md:hidden border-t border-ink/20 px-5 py-2 flex items-center justify-between gap-2 overflow-x-auto"
      >
        {NAV_ITEMS.map((item) => {
          const isActive = activeTab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => onSelectTab(item.id)}
              className={`px-2 py-1.5 text-xs font-medium whitespace-nowrap shrink-0 border-b-2 transition-colors ${
                isActive ? 'border-ink text-ink' : 'border-transparent text-ink-muted'
              }`}
            >
              {item.label}
              {item.id === 'bookings' && bookingCount > 0 ? ` (${bookingCount})` : ''}
            </button>
          );
        })}
      </nav>
    </header>
  );
}
