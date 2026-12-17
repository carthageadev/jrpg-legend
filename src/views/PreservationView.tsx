import { CONSOLES, FORMATS, GAMES, type PlayableConsoleId } from '../data';
import { ConsoleArt } from '../components/ConsoleArt';
import { Icon } from '../components/Icons';

/** Serene, hairline-structured preservation overview sized to breathe within a single desktop frame. */
export function PreservationView({
  onOpenConsole,
  onOpenMenu,
}: {
  onOpenConsole: (id: PlayableConsoleId) => void;
  onOpenMenu: () => void;
}) {
  const avgIntegrity = (GAMES.reduce((s, g) => s + g.integrity, 0) / GAMES.length).toFixed(1);
  const totalRedumps = GAMES.reduce((s, g) => s + g.redumps, 0);

  const metrics: [string, string][] = [
    ['Titles', String(GAMES.length)],
    ['Systems', String(CONSOLES.length)],
    ['Avg. Integrity', `${avgIntegrity}%`],
    ['Verified Dumps', String(totalRedumps)],
  ];

  const risks: [string, string][] = [
    ['SRAM battery decay', 'Save cells soldered into 16-bit boards are crossing thirty years of drift and leakage.'],
    ['Mask ROM bit rot', 'Aging mask ROMs can slowly lose charge in individual cells; CRC32 checks catch silent corruption.'],
    ['Thin regional runs', 'Late-generation RPGs shipped lightly outside Japan - once lost, no second print arrives.'],
  ];

  return (
    <section className="flex h-full min-w-0 flex-1 flex-col bg-stage">
      {/* Unified 52px header */}
      <header className="flex h-[52px] shrink-0 items-center justify-between border-b border-hairline px-4 lg:px-6">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={onOpenMenu}
            aria-label="Open navigation"
            className="-ml-1.5 grid h-8 w-8 cursor-pointer place-items-center rounded-lg text-ink-2 transition-colors hover:bg-white/[0.06] hover:text-ink md:hidden"
          >
            <Icon name="menu" size={16} />
          </button>
          <h1 className="text-[14px] font-semibold tracking-[-0.01em] text-ink">Preservation</h1>
          <span className="tnum text-[12px] text-ink-3">{totalRedumps} verified dumps</span>
        </div>
      </header>

      <div className="min-h-0 flex-1 overflow-y-auto px-6 py-8 lg:flex lg:items-center lg:px-14">
        <div className="anim-lift mx-auto grid w-full max-w-[980px] gap-12 lg:grid-cols-[1.05fr_1fr] lg:gap-16">
          {/* Left column: charter & hardware risk index */}
          <div>
            <div className="text-[11px] font-medium tracking-[0.06em] text-brass uppercase">Charter</div>
            <h2 className="mt-2.5 font-display text-[32px] font-medium leading-[1.1] tracking-[-0.02em] text-ink sm:text-[38px]">
              A game nobody can play is only half remembered.
            </h2>
            <p className="mt-4 text-[13.5px] leading-[1.75] text-ink-2">
              JRPG Legends catalogues ten verified JRPG cartridge dumps alongside their hardware lineage and market
              history. Every title can be launched right here: a serverless relay streams its 7z archive and the
              EmulatorJS WASM core runs it entirely in your browser. Rarity tiers record survival odds so nothing
              essential disappears quietly.
            </p>

            <dl className="mt-8 divide-y divide-hairline border-t border-hairline">
              {risks.map(([term, detail]) => (
                <div key={term} className="py-3.5">
                  <dt className="text-[12.5px] font-medium text-ink">{term}</dt>
                  <dd className="mt-1 text-[12.5px] leading-[1.6] text-ink-3">{detail}</dd>
                </div>
              ))}
            </dl>
          </div>

          {/* Right column: hairline numerals + clickable per-system verification table */}
          <div className="flex flex-col justify-between">
            <div className="grid grid-cols-2 gap-x-8 gap-y-6 border-b border-hairline pb-7">
              {metrics.map(([label, value]) => (
                <div key={label}>
                  <div className="text-[11px] text-ink-3">{label}</div>
                  <div className="tnum mt-1 font-display text-[28px] font-normal leading-none tracking-[-0.02em] text-ink">
                    {value}
                  </div>
                </div>
              ))}
            </div>

            <div className="mt-7">
              <div className="mb-3 flex items-baseline justify-between text-[11px] text-ink-3">
                <span className="font-medium tracking-[0.06em] uppercase">System verification</span>
                <span>Click to browse</span>
              </div>
              <div className="divide-y divide-hairline/70">
                {CONSOLES.map((sys) => (
                  <button
                    key={sys.id}
                    type="button"
                    onClick={() => onOpenConsole(sys.id as PlayableConsoleId)}
                    className="group flex w-full cursor-pointer items-center gap-3.5 py-2.5 text-left transition-colors hover:text-ink"
                  >
                    <ConsoleArt
                      id={sys.id}
                      className="w-8 shrink-0 text-ink-3 transition-colors group-hover:text-brass"
                    />
                    <div className="w-32 shrink-0 sm:w-36">
                      <div className="truncate text-[12.5px] font-medium text-ink/90 group-hover:text-ink">
                        {sys.name}
                      </div>
                      <div className="text-[10.5px] text-ink-3">{sys.media}</div>
                    </div>
                    <div className="h-[3px] min-w-0 flex-1 overflow-hidden rounded-full bg-white/[0.07]">
                      <div
                        className="h-full rounded-full bg-verified/85 transition-colors group-hover:bg-brass"
                        style={{ width: `${sys.completion}%` }}
                      />
                    </div>
                    <span className="tnum w-11 shrink-0 text-right font-mono text-[11.5px] text-ink-2">
                      {sys.completion}%
                    </span>
                  </button>
                ))}
              </div>
            </div>

            <div className="mt-7 flex flex-wrap items-center gap-x-3.5 gap-y-1 border-t border-hairline pt-4 font-mono text-[11px] text-ink-3">
              <span>Formats</span>
              {FORMATS.map((f) => (
                <span key={f} className="text-ink-2">
                  {f}
                </span>
              ))}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
