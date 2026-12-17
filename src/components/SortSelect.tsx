import { useEffect, useRef, useState } from 'react';
import { Icon } from './Icons';

export type SortKey = 'rarity' | 'year-asc' | 'year-desc' | 'title';

const OPTIONS: { value: SortKey; label: string }[] = [
  { value: 'rarity', label: 'Rank' },
  { value: 'year-asc', label: 'Oldest' },
  { value: 'year-desc', label: 'Newest' },
  { value: 'title', label: 'Title' },
];

export function SortSelect({
  value,
  onChange,
}: {
  value: SortKey;
  onChange: (v: SortKey) => void;
}) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const onDown = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.stopPropagation();
        setOpen(false);
      }
    };
    document.addEventListener('mousedown', onDown);
    document.addEventListener('keydown', onKey, true);
    return () => {
      document.removeEventListener('mousedown', onDown);
      document.removeEventListener('keydown', onKey, true);
    };
  }, [open]);

  const current = OPTIONS.find((o) => o.value === value) ?? OPTIONS[0];

  return (
    <div ref={ref} className="relative">
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-label="Sort library"
        className={`flex h-8 cursor-pointer items-center gap-1.5 rounded-lg border px-2.5 text-[12.5px] font-medium transition-colors ${
          open
            ? 'border-hairline-strong bg-elevated text-ink'
            : 'border-hairline bg-transparent text-ink-2 hover:border-hairline-strong hover:text-ink'
        }`}
      >
        <span className="text-ink-3 hidden sm:inline">Sort</span>
        <span>{current.label}</span>
        <Icon
          name="chevron-down"
          size={13}
          className={`text-ink-3 transition-transform duration-150 ${open ? 'rotate-180 text-ink-2' : ''}`}
        />
      </button>

      {open && (
        <div
          role="listbox"
          className="anim-popover absolute right-0 top-full z-40 mt-1.5 w-36 rounded-xl border border-hairline-strong bg-[#151820]/96 p-1 shadow-[0_18px_48px_-12px_rgba(0,0,0,0.85)] backdrop-blur-xl"
        >
          {OPTIONS.map((opt) => {
            const active = opt.value === value;
            return (
              <button
                key={opt.value}
                type="button"
                role="option"
                aria-selected={active}
                onClick={() => {
                  onChange(opt.value);
                  setOpen(false);
                }}
                className={`flex w-full cursor-pointer items-center justify-between rounded-lg px-2.5 py-1.5 text-left text-[12.5px] transition-colors ${
                  active
                    ? 'bg-white/[0.08] font-medium text-ink'
                    : 'text-ink-2 hover:bg-white/[0.045] hover:text-ink'
                }`}
              >
                <span>{opt.label}</span>
                {active && <Icon name="check" size={13} stroke={2} className="text-brass" />}
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}
