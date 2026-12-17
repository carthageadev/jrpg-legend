import type { ConsoleId } from '../data';

/** Precision industrial line glyphs representing each console deck. */
export function ConsoleArt({ id, className = '' }: { id: ConsoleId; className?: string }) {
  const base = {
    viewBox: '0 0 64 36',
    fill: 'none',
    stroke: 'currentColor',
    strokeWidth: 1.5,
    strokeLinecap: 'round' as const,
    strokeLinejoin: 'round' as const,
    className,
    'aria-hidden': true as const,
  };

  switch (id) {
    case 'NES':
      return (
        <svg {...base}>
          <rect x="6" y="8" width="52" height="20" rx="2" />
          <path d="M6 19h52" strokeOpacity="0.4" />
          <rect x="37" y="8" width="12" height="20" fill="currentColor" fillOpacity="0.12" />
          <rect x="12" y="22.5" width="4.5" height="2.2" rx="0.4" />
          <rect x="19" y="22.5" width="4.5" height="2.2" rx="0.4" />
          <circle cx="10" cy="23.6" r="0.8" fill="#dfb264" stroke="none" />
        </svg>
      );
    case 'SNES':
      return (
        <svg {...base}>
          <rect x="6" y="9" width="52" height="19" rx="4" />
          <rect x="18" y="12.5" width="28" height="4.5" rx="1.2" fill="currentColor" fillOpacity="0.12" />
          <path d="M12 22h4M48 22h4" strokeWidth="2" />
          <circle cx="28" cy="22.5" r="1.4" />
          <circle cx="36" cy="22.5" r="1.4" />
          <circle cx="12" cy="14.5" r="0.9" fill="#dfb264" stroke="none" />
        </svg>
      );
    case 'GBA':
      return (
        <svg {...base}>
          <rect x="5" y="7" width="54" height="22" rx="9" />
          <rect x="20" y="10.5" width="24" height="15" rx="1.5" fill="currentColor" fillOpacity="0.1" />
          <path d="M13 15.5v5M10.5 18h5" />
          <circle cx="50" cy="19.5" r="1.3" fill="currentColor" />
          <circle cx="54" cy="16.5" r="1.3" fill="currentColor" />
          <circle cx="48" cy="12" r="0.8" fill="#dfb264" stroke="none" />
        </svg>
      );
    case 'GEN':
      return (
        <svg {...base}>
          <rect x="5" y="10" width="54" height="18" rx="3" />
          <circle cx="36" cy="19" r="7" strokeOpacity="0.55" />
          <rect x="20" y="12.5" width="20" height="3.8" rx="1" fill="currentColor" fillOpacity="0.14" />
          <path d="M11 22h8" />
          <circle cx="13" cy="15" r="0.9" fill="#dfb264" stroke="none" />
        </svg>
      );
    case 'SAT':
      return (
        <svg {...base}>
          <rect x="6" y="7" width="52" height="22" rx="3.5" />
          <circle cx="32" cy="18" r="8" fill="currentColor" fillOpacity="0.08" />
          <circle cx="32" cy="18" r="2.2" />
          <rect x="11" y="21.5" width="6" height="3" rx="0.8" />
          <rect x="47" y="21.5" width="6" height="3" rx="0.8" />
          <circle cx="14" cy="12" r="0.9" fill="#dfb264" stroke="none" />
        </svg>
      );
    case 'DC':
      return (
        <svg {...base}>
          <rect x="8" y="6.5" width="48" height="23" rx="4.5" />
          <circle cx="32" cy="18" r="7.5" fill="currentColor" fillOpacity="0.08" />
          <path d="M32 14a4 4 0 0 1 3.5 5.8" stroke="#dfb264" />
          <path d="M13 24h5M46 24h5" strokeWidth="1.8" />
        </svg>
      );
    case 'PSX':
      return (
        <svg {...base}>
          <rect x="6" y="7" width="52" height="22" rx="2.5" />
          <circle cx="32" cy="18" r="8.5" fill="currentColor" fillOpacity="0.08" />
          <circle cx="32" cy="18" r="2.4" />
          <circle cx="14" cy="22.5" r="2.5" />
          <circle cx="50" cy="22.5" r="2.5" />
          <circle cx="14" cy="12" r="0.9" fill="#dfb264" stroke="none" />
        </svg>
      );
  }
}
