import { CONSOLES, GAMES, MAKERS, type PlayableConsoleId } from '../data';
import { ConsoleArt } from './ConsoleArt';
import { Icon, type IconName } from './Icons';

export type NavTarget =
  | { kind: 'all' }
  | { kind: 'rare' }
  | { kind: 'shelf' }
  | { kind: 'console'; id: PlayableConsoleId }
  | { kind: 'chronicle' }
  | { kind: 'preservation' };

function isSame(a: NavTarget, b: NavTarget): boolean {
  if (a.kind !== b.kind) return false;
  if (a.kind === 'console' && b.kind === 'console') return a.id === b.id;
  return true;
}

function BrandMark() {
  return (
    <span className="grid h-6 w-6 shrink-0 place-items-center rounded-md border border-brass/35 bg-brass/[0.08]">
      <svg width="12" height="12" viewBox="0 0 16 16" fill="#dfb264" aria-hidden>
        <path d="M8 1L9.9 6.1L15 8L9.9 9.9L8 15L6.1 9.9L1 8L6.1 6.1Z" />
      </svg>
    </span>
  );
}

function NavRow({
  active,
  label,
  count,
  left,
  onClick,
}: {
  active: boolean;
  label: string;
  count?: number;
  left: React.ReactNode;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-current={active ? 'page' : undefined}
      className={`group flex h-8 w-full cursor-pointer items-center gap-2.5 rounded-lg px-2.5 text-left text-[13px] transition-colors ${
        active
          ? 'bg-white/[0.085] font-medium text-ink'
          : 'text-ink-2 hover:bg-white/[0.04] hover:text-ink'
      }`}
    >
      <span
        className={`flex w-[22px] shrink-0 items-center justify-center transition-colors ${
          active ? 'text-brass' : 'text-ink-3 group-hover:text-ink-2'
        }`}
      >
        {left}
      </span>
      <span className="min-w-0 flex-1 truncate">{label}</span>
      {count !== undefined && (
        <span
          className={`tnum shrink-0 text-[11.5px] ${
            active ? 'text-ink-2' : 'text-ink-3 group-hover:text-ink-2'
          }`}
        >
          {count}
        </span>
      )}
    </button>
  );
}

function SidebarContent({
  target,
  onSelect,
  shelfCount,
  onCloseMobile,
}: {
  target: NavTarget;
  onSelect: (t: NavTarget) => void;
  shelfCount: number;
  onCloseMobile?: () => void;
}) {
  const rareCount = GAMES.filter((g) => g.rarity === 'Grail' || g.rarity === 'Legendary').length;

  const choose = (next: NavTarget) => {
    onSelect(next);
    onCloseMobile?.();
  };

  const collections: { target: NavTarget; label: string; icon: IconName; count: number }[] = [
    { target: { kind: 'all' }, label: 'All Games', icon: 'all', count: GAMES.length },
    { target: { kind: 'rare' }, label: 'Grails & Legends', icon: 'gem', count: rareCount },
    { target: { kind: 'shelf' }, label: 'My Shelf', icon: 'bookmark', count: shelfCount },
  ];

  const archive: { target: NavTarget; label: string; icon: IconName }[] = [
    { target: { kind: 'chronicle' }, label: 'Chronicle', icon: 'clock' },
    { target: { kind: 'preservation' }, label: 'Preservation', icon: 'shield' },
  ];

  return (
    <div className="flex h-full flex-col bg-rail select-none">
      {/* Header matching the 52px center toolbar height */}
      <div className="flex h-[52px] shrink-0 items-center justify-between border-b border-hairline px-4">
        <button
          type="button"
          onClick={() => choose({ kind: 'all' })}
          className="flex cursor-pointer items-center gap-2.5 text-left"
        >
          <BrandMark />
          <span className="text-[13.5px] font-semibold tracking-[-0.015em] text-ink">
            JRPG Legends
          </span>
        </button>
        {onCloseMobile && (
          <button
            type="button"
            onClick={onCloseMobile}
            aria-label="Close navigation"
            className="grid h-7 w-7 cursor-pointer place-items-center rounded-md text-ink-3 transition-colors hover:bg-white/[0.06] hover:text-ink"
          >
            <Icon name="x" size={15} />
          </button>
        )}
      </div>

      {/* Scrollable source list */}
      <nav aria-label="Archive navigation" className="min-h-0 flex-1 overflow-y-auto px-2.5 py-4">
        {/* Collection */}
        <div>
          <div className="mb-1 px-2.5 text-[10.5px] font-medium tracking-[0.06em] text-ink-3 uppercase">
            Library
          </div>
          <div className="space-y-0.5">
            {collections.map((item) => (
              <NavRow
                key={item.label}
                active={isSame(target, item.target)}
                label={item.label}
                count={item.count}
                left={<Icon name={item.icon} size={14} />}
                onClick={() => choose(item.target)}
              />
            ))}
          </div>
        </div>

        {/* Systems grouped logically by hardware manufacturer */}
        {MAKERS.map((maker) => {
          const systems = CONSOLES.filter((c) => c.maker === maker);
          return (
            <div key={maker} className="mt-6">
              <div className="mb-1 px-2.5 text-[10.5px] font-medium tracking-[0.06em] text-ink-3 uppercase">
                {maker}
              </div>
              <div className="space-y-0.5">
                {systems.map((sys) => {
                  const id = sys.id as PlayableConsoleId;
                  const count = GAMES.filter((g) => g.console === id).length;
                  return (
                    <NavRow
                      key={sys.id}
                      active={isSame(target, { kind: 'console', id })}
                      label={sys.name}
                      count={count}
                      left={<ConsoleArt id={sys.id} className="w-[22px]" />}
                      onClick={() => choose({ kind: 'console', id })}
                    />
                  );
                })}
              </div>
            </div>
          );
        })}
      </nav>

      {/* Bottom Archive section */}
      <div className="shrink-0 border-t border-hairline px-2.5 py-3">
        <div className="space-y-0.5">
          {archive.map((item) => (
            <NavRow
              key={item.label}
              active={isSame(target, item.target)}
              label={item.label}
              left={<Icon name={item.icon} size={14} />}
              onClick={() => choose(item.target)}
            />
          ))}
        </div>
      </div>
    </div>
  );
}

export function Sidebar({
  target,
  onSelect,
  shelfCount,
  mobileOpen,
  onCloseMobile,
}: {
  target: NavTarget;
  onSelect: (t: NavTarget) => void;
  shelfCount: number;
  mobileOpen: boolean;
  onCloseMobile: () => void;
}) {
  return (
    <>
      {/* Desktop persistent source list */}
      <aside className="hidden h-full w-[228px] shrink-0 border-r border-hairline md:block">
        <SidebarContent target={target} onSelect={onSelect} shelfCount={shelfCount} />
      </aside>

      {/* Mobile slide-over drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 flex md:hidden" role="dialog" aria-modal="true" aria-label="Navigation">
          <div className="anim-fade fixed inset-0 bg-black/70 backdrop-blur-xs" onClick={onCloseMobile} />
          <div className="anim-drawer relative z-10 h-full w-[264px] border-r border-hairline-strong shadow-2xl">
            <SidebarContent
              target={target}
              onSelect={onSelect}
              shelfCount={shelfCount}
              onCloseMobile={onCloseMobile}
            />
          </div>
        </div>
      )}
    </>
  );
}
