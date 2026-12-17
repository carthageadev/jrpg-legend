import type { ReactNode } from 'react';

export type IconName =
  | 'all'
  | 'gem'
  | 'bookmark'
  | 'bookmark-filled'
  | 'clock'
  | 'shield'
  | 'search'
  | 'x'
  | 'grid'
  | 'list'
  | 'chevron-down'
  | 'chevron-left'
  | 'chevron-right'
  | 'check'
  | 'play'
  | 'pause'
  | 'rotate'
  | 'menu'
  | 'arrow-up-right';

const GLYPHS: Record<IconName, ReactNode> = {
  all: (
    <>
      <rect x="3.5" y="3.5" width="7" height="7" rx="1.4" />
      <rect x="13.5" y="3.5" width="7" height="7" rx="1.4" />
      <rect x="3.5" y="13.5" width="7" height="7" rx="1.4" />
      <rect x="13.5" y="13.5" width="7" height="7" rx="1.4" />
    </>
  ),
  gem: (
    <path d="M12 3.2L19.2 12L12 20.8L4.8 12L12 3.2Z" />
  ),
  bookmark: (
    <path d="M6.5 4.2h11a1 1 0 0 1 1 1V20l-6.5-3.8L5.5 20V5.2a1 1 0 0 1 1-1Z" />
  ),
  'bookmark-filled': (
    <path
      d="M6.5 4.2h11a1 1 0 0 1 1 1V20l-6.5-3.8L5.5 20V5.2a1 1 0 0 1 1-1Z"
      fill="currentColor"
    />
  ),
  clock: (
    <>
      <circle cx="12" cy="12" r="8.5" />
      <path d="M12 7.5V12l3 1.8" />
    </>
  ),
  shield: (
    <>
      <path d="M12 3.2l7 2.8v5.5c0 4.5-3 7.6-7 9-4-1.4-7-4.5-7-9V6l7-2.8Z" />
      <path d="M9.2 11.9l2 2 3.8-3.8" />
    </>
  ),
  search: (
    <>
      <circle cx="10.8" cy="10.8" r="6.6" />
      <path d="M19.8 19.8l-4.2-4.2" />
    </>
  ),
  x: <path d="M17.5 6.5L6.5 17.5M6.5 6.5l11 11" />,
  grid: (
    <>
      <rect x="4" y="4" width="6.5" height="6.5" rx="1" />
      <rect x="13.5" y="4" width="6.5" height="6.5" rx="1" />
      <rect x="4" y="13.5" width="6.5" height="6.5" rx="1" />
      <rect x="13.5" y="13.5" width="6.5" height="6.5" rx="1" />
    </>
  ),
  list: (
    <>
      <path d="M4.5 7h15M4.5 12h15M4.5 17h15" />
    </>
  ),
  'chevron-down': <path d="M6.5 9.5L12 15l5.5-5.5" />,
  'chevron-left': <path d="M14.5 6.5L9 12l5.5 5.5" />,
  'chevron-right': <path d="M9.5 6.5L15 12l-5.5 5.5" />,
  check: <path d="M5.5 12.5l4.2 4.2L18.5 8" />,
  play: <path d="M7.5 5.5L18.5 12L7.5 18.5V5.5Z" fill="currentColor" strokeLinejoin="round" />,
  pause: (
    <>
      <rect x="6.5" y="5.5" width="3.5" height="13" rx="0.8" fill="currentColor" />
      <rect x="14" y="5.5" width="3.5" height="13" rx="0.8" fill="currentColor" />
    </>
  ),
  rotate: (
    <>
      <path d="M4.5 12a7.5 7.5 0 1 0 2.1-5.2L4.5 9" />
      <path d="M4.5 4.8V9h4.2" />
    </>
  ),
  menu: <path d="M4 7.5h16M4 12h16M4 16.5h16" />,
  'arrow-up-right': <path d="M7.5 16.5l9-9M9 7.5h7.5V15" />,
};

export function Icon({
  name,
  size = 15,
  stroke = 1.6,
  className = '',
}: {
  name: IconName;
  size?: number;
  stroke?: number;
  className?: string;
}) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={stroke}
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
      aria-hidden
    >
      {GLYPHS[name]}
    </svg>
  );
}
