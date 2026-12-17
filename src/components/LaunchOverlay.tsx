import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  CONSOLE_MAP,
  EJS_CORE_LABEL,
  EJS_SYSTEM_BY_CONSOLE,
  romRelayUrl,
  type Game,
} from '../data';
import { getSaveState, putSaveState } from '../services/saveStates';
import { ConsoleArt } from './ConsoleArt';
import { Icon } from './Icons';

type Shader = 'clean' | 'crt' | 'lcd';
type Phase = 'loading' | 'running' | 'error';

export interface SaveSlot {
  savedAt: string;
  elapsed: number;
}

type SlotMap = Partial<Record<1 | 2 | 3, SaveSlot>>;

type EmulatorMessage =
  | { type: 'ejs-started' }
  | { type: 'ejs-error'; message: string }
  | { type: 'ejs-escape' };

/** EmulatorJS is loaded at runtime from its official CDN - no bundling needed. */
const EJS_DATA_PATH = 'https://cdn.emulatorjs.org/stable/data/';
/** Give slow connections plenty of time before offering a retry. */
const BOOT_WATCHDOG_MS = 90_000;

/**
 * Build the `srcdoc` for the sandboxed same-origin emulator frame.
 *
 * EmulatorJS declares its classes (`EJS_STORAGE`, `EmulatorJS`, …) as top-level
 * lexical bindings in classic scripts, so loading `emulator.min.js` twice in
 * the same JavaScript realm throws `Identifier '…' has already been declared`.
 * Giving each session its own iframe realm means closing a game, retrying, or
 * launching a second title always starts from a clean slate - no leaked
 * globals in the React window and no duplicate-declaration errors.
 */
function buildEmulatorDocument(cfg: { core: string; gameUrl: string; gameName: string }): string {
  const config = JSON.stringify({ ...cfg, dataPath: EJS_DATA_PATH }).replace(/</g, '\\u003c');
  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width, initial-scale=1" />
<style>
  html, body { margin: 0; width: 100%; height: 100%; overflow: hidden; background: #08090c; }
  #mount { width: 100%; height: 100%; }
</style>
</head>
<body>
<div id="mount"></div>
<script>
(function () {
  var cfg = ${config};
  var host = window.parent;

  function post(message) {
    try { host.postMessage(message, '*'); } catch (error) {}
  }
  // Chrome can deny the screen Wake Lock inside an iframe. EmulatorJS keeps
  // running with audio and video, so that notice must not look like a failure.
  function isBenignNotice(message) {
    return /wake\\s*lock/i.test(String(message));
  }
  function fail(message) {
    var text = String(message || 'The emulator failed to load.');
    if (isBenignNotice(text)) return;
    post({ type: 'ejs-error', message: text });
  }

  // Esc leaves the session (unless the browser is using it to exit fullscreen).
  document.addEventListener('keydown', function (event) {
    if (event.key !== 'Escape') return;
    if (document.fullscreenElement) return;
    event.preventDefault();
    event.stopPropagation();
    post({ type: 'ejs-escape' });
  }, true);

  window.addEventListener('error', function (event) {
    if (event && event.message) fail(event.message);
  });
  window.addEventListener('unhandledrejection', function (event) {
    var reason = event && event.reason;
    fail(reason && reason.message ? reason.message : reason || 'The emulator script failed unexpectedly.');
  });

  // EmulatorJS globals - confined to this iframe.
  window.EJS_player = '#mount';
  window.EJS_core = cfg.core;
  window.EJS_gameUrl = cfg.gameUrl;
  window.EJS_pathtodata = cfg.dataPath;
  window.EJS_gameName = cfg.gameName;
  window.EJS_startOnLoaded = true;
  window.EJS_volume = 0.7;
  window.EJS_language = 'en-US';
  window.EJS_disableAutoLang = true;
  window.EJS_backgroundColor = '#08090c';
  window.EJS_DEBUG_XX = false;

  var hasStarted = false;
  window.EJS_onGameStart = function () {
    if (hasStarted) return;
    hasStarted = true;
    post({ type: 'ejs-started' });
  };

  var mount = document.getElementById('mount');
  var observer = new MutationObserver(function () {
    var el = mount.querySelector('.ejs_error_text');
    var text = el && el.textContent ? el.textContent.trim() : '';
    if (text) {
      if (isBenignNotice(text)) {
        el.style.display = 'none';
      } else {
        observer.disconnect();
        fail(text);
      }
    }
  });
  observer.observe(mount, {
    childList: true,
    subtree: true,
    attributes: true,
    attributeFilter: ['class']
  });

  var script = document.createElement('script');
  script.src = cfg.dataPath + 'loader.js';
  script.async = true;
  script.onerror = function () {
    fail('Could not reach the EmulatorJS runtime on cdn.emulatorjs.org. Check your connection or content blocker.');
  };
  document.head.appendChild(script);
})();
</script>
</body>
</html>`;
}

function formatClock(sec: number): string {
  const m = Math.floor(sec / 60);
  const s = sec % 60;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

export function LaunchOverlay({
  game,
  slots,
  onSaveSlot,
  onLoadSlot,
  onClose,
}: {
  game: Game;
  slots: SlotMap;
  onSaveSlot: (slot: 1 | 2 | 3, elapsed: number) => void;
  onLoadSlot: (slot: 1 | 2 | 3) => SaveSlot | undefined;
  onClose: () => void;
}) {
  const sys = CONSOLE_MAP[game.console];
  const ejsSystem = EJS_SYSTEM_BY_CONSOLE[game.console];
  const coreLabel = ejsSystem ? EJS_CORE_LABEL[ejsSystem] : game.core;

  const [phase, setPhase] = useState<Phase>('loading');
  const [error, setError] = useState<string | null>(null);
  const [shader, setShader] = useState<Shader>('crt');
  const [paused, setPaused] = useState(false);
  const [elapsed, setElapsed] = useState(0);
  const [note, setNote] = useState<string | null>(null);
  /** Bumped for every fresh emulator boot (reset fallback, retry, new game). */
  const [session, setSession] = useState(0);
  const iframeRef = useRef<HTMLIFrameElement | null>(null);
  // Keep the latest onClose without making it an effect dependency (an inline
  // parent callback would otherwise reboot the emulator on every parent render).
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;

  // The emulator runs inside its own same-origin iframe realm (see
  // buildEmulatorDocument). A brand-new iframe per session means a failed or
  // slow previous EmulatorJS instance can never leak into the current attempt.
  const emulatorDocument = useMemo(
    () =>
      ejsSystem
        ? buildEmulatorDocument({
            core: ejsSystem,
            gameUrl: new URL(romRelayUrl(game.id), window.location.href).href,
            gameName: game.id,
          })
        : '',
    [ejsSystem, game.id],
  );

  const getEmulator = useCallback(() => iframeRef.current?.contentWindow?.EJS_emulator, []);
  const phaseRef = useRef<Phase>('loading');

  useEffect(() => {
    let watchdog: number | undefined;
    phaseRef.current = 'loading';
    setPhase('loading');
    setError(null);
    setPaused(false);
    setElapsed(0);

    const onMessage = (event: MessageEvent) => {
      const win = iframeRef.current?.contentWindow;
      if (!win || event.source !== win) return;
      const data = event.data as EmulatorMessage | null;
      if (!data || typeof data !== 'object') return;

      if (data.type === 'ejs-started') {
        window.clearTimeout(watchdog);
        phaseRef.current = 'running';
        setPhase('running');
        setPaused(false);
        const frame = iframeRef.current;
        frame?.focus({ preventScroll: true });
        win.focus();
      } else if (data.type === 'ejs-error') {
        // A denied Wake Lock is only a power-saving notice, never a boot failure.
        if (/wake\s*lock/i.test(data.message)) return;
        window.clearTimeout(watchdog);
        phaseRef.current = 'error';
        setError(data.message || 'The emulator failed to load.');
        setPhase('error');
      } else if (data.type === 'ejs-escape') {
        onCloseRef.current();
      }
    };
    window.addEventListener('message', onMessage);

    if (!ejsSystem) {
      phaseRef.current = 'error';
      setError(`No emulator core is configured for ${sys.name}.`);
      setPhase('error');
      return () => window.removeEventListener('message', onMessage);
    }

    watchdog = window.setTimeout(() => {
      if (phaseRef.current === 'running') return;
      phaseRef.current = 'error';
      setError('The emulator is taking longer than expected to load. Check your connection and try again.');
      setPhase('error');
    }, BOOT_WATCHDOG_MS);

    return () => {
      window.clearTimeout(watchdog);
      window.removeEventListener('message', onMessage);
      // Pause the outgoing emulator before React tears down its iframe.
      try {
        const emu = iframeRef.current?.contentWindow?.EJS_emulator;
        if (emu && emu.paused === false) emu.pause(true);
      } catch {
        /* emulator may not have finished starting - nothing to pause */
      }
    };
  }, [game.id, session, ejsSystem, sys.name]);

  // Session clock - only ticks while the game is actually running.
  useEffect(() => {
    if (phase !== 'running' || paused) return;
    const t = window.setInterval(() => setElapsed((s) => s + 1), 1000);
    return () => window.clearInterval(t);
  }, [phase, paused]);

  useEffect(() => {
    if (!note) return;
    const t = window.setTimeout(() => setNote(null), 2400);
    return () => window.clearTimeout(t);
  }, [note]);

  // Esc leaves the session. Game controls (arrows, Z/X, Enter, …) belong to
  // EmulatorJS, so no other keys are intercepted here.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onClose();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  const togglePause = useCallback(() => {
    if (phase !== 'running') return;
    const emu = getEmulator();
    const currentlyPaused = emu?.paused ?? paused;
    try {
      if (currentlyPaused) emu?.play?.();
      else emu?.pause?.();
    } catch {
      /* keep the UI state as the source of truth if the emulator is mid-transition */
    }
    setPaused(!currentlyPaused);
  }, [getEmulator, phase, paused]);

  const handleSave = async (n: 1 | 2 | 3) => {
    if (phase !== 'running') {
      setNote('Start the game before saving');
      return;
    }
    let state: Uint8Array | null = null;
    try {
      const raw = getEmulator()?.gameManager?.getState();
      // `instanceof` can fail across realms if the iframe uses its own
      // Uint8Array constructor; accept any typed-array-shaped buffer.
      if (raw && ArrayBuffer.isView(raw) && raw.byteLength > 0) {
        state = new Uint8Array(raw.buffer, raw.byteOffset, raw.byteLength);
      }
    } catch {
      state = null;
    }
    if (!state) {
      setNote('The emulator is not ready to save yet - try again in a moment');
      return;
    }
    try {
      await putSaveState(game.id, n, state);
    } catch {
      setNote('Could not store the save state in this browser');
      return;
    }
    onSaveSlot(n, elapsed);
    setNote(`Saved state to Slot ${n}`);
  };

  const handleLoad = async (n: 1 | 2 | 3) => {
    const slot = onLoadSlot(n);
    if (!slot) return;
    if (phase !== 'running') {
      setNote('Start the game before loading a state');
      return;
    }
    let state: Uint8Array | null = null;
    try {
      state = await getSaveState(game.id, n);
    } catch {
      state = null;
    }
    if (!state) {
      setNote(`Slot ${n} has no stored emulator state - save again while running`);
      return;
    }
    try {
      const emu = getEmulator();
      emu?.gameManager?.loadState(state);
      emu?.play?.();
      setElapsed(slot.elapsed);
      setPaused(false);
      setNote(`Loaded Slot ${n} · ${formatClock(slot.elapsed)}`);
    } catch {
      setNote(`Could not load Slot ${n}`);
    }
  };

  const handleReset = () => {
    const emu = getEmulator();
    if (phase === 'running' && emu?.gameManager?.restart) {
      try {
        emu.play?.();
        emu.gameManager.restart();
        setElapsed(0);
        setPaused(false);
        setNote('Soft reset');
        return;
      } catch {
        /* fall through to a full reboot */
      }
    }
    setSession((s) => s + 1);
    setNote('Restarting session');
  };

  const handleRetry = () => {
    setSession((s) => s + 1);
  };

  const statusLabel =
    phase === 'loading' ? 'Loading' : phase === 'error' ? 'Error' : paused ? 'Paused' : 'Running';

  return (
    <div
      className="anim-fade fixed inset-0 z-50 flex flex-col bg-[#060709]"
      role="dialog"
      aria-modal="true"
      aria-label={`${game.title} emulation session`}
    >
      {/* Top session strip */}
      <header className="flex h-[52px] shrink-0 items-center justify-between gap-4 border-b border-hairline px-4 sm:px-6">
        <div className="flex min-w-0 items-center gap-3">
          <ConsoleArt id={game.console} className="hidden w-7 shrink-0 text-ink-3 sm:block" />
          <div className="min-w-0">
            <div className="truncate text-[13px] font-medium text-ink">{game.title}</div>
            <div className="hidden truncate font-mono text-[10.5px] text-ink-3 sm:block">
              {coreLabel} · {game.romFile} · CRC {game.crc32}
            </div>
          </div>
        </div>

        <div className="flex shrink-0 items-center gap-2">
          {/* Display filter overlay selector */}
          <div
            role="group"
            aria-label="Display filter"
            className="hidden h-8 items-center rounded-lg border border-hairline bg-rail p-0.5 sm:flex"
          >
            {(['clean', 'crt', 'lcd'] as const).map((mode) => (
              <button
                key={mode}
                type="button"
                onClick={() => setShader(mode)}
                aria-pressed={shader === mode}
                className={`h-full cursor-pointer rounded-[6px] px-2.5 text-[11.5px] font-medium uppercase transition-colors ${
                  shader === mode ? 'bg-white/[0.11] text-ink' : 'text-ink-3 hover:text-ink-2'
                }`}
              >
                {mode}
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={togglePause}
            disabled={phase !== 'running'}
            aria-label={paused ? 'Resume' : 'Pause'}
            title={paused ? 'Resume' : 'Pause'}
            className="grid h-8 w-8 cursor-pointer place-items-center rounded-lg border border-hairline text-ink-2 transition-colors hover:border-hairline-strong hover:text-ink disabled:cursor-default disabled:opacity-40"
          >
            <Icon name={paused ? 'play' : 'pause'} size={13} />
          </button>

          <button
            type="button"
            onClick={handleReset}
            aria-label="Reset session"
            title="Soft reset"
            className="grid h-8 w-8 cursor-pointer place-items-center rounded-lg border border-hairline text-ink-2 transition-colors hover:border-hairline-strong hover:text-ink"
          >
            <Icon name="rotate" size={13} />
          </button>

          <button
            type="button"
            onClick={onClose}
            className="flex h-8 cursor-pointer items-center gap-1.5 rounded-lg border border-hairline-strong bg-white/[0.06] px-3 text-[12px] font-medium text-ink transition-colors hover:bg-white/[0.11]"
          >
            <span>Close</span>
            <span className="hidden font-mono text-[10px] text-ink-3 sm:inline">Esc</span>
          </button>
        </div>
      </header>

      {/* Calibrated 4:3 display stage */}
      <div className="flex min-h-0 flex-1 items-center justify-center p-5 sm:p-10">
        <div className="relative aspect-[4/3] max-h-full w-full max-w-[900px] overflow-hidden rounded-2xl border border-white/[0.1] bg-[#08090c] shadow-[0_40px_110px_-24px_rgba(0,0,0,0.98)]">
          {/* EmulatorJS runs inside a fresh same-origin iframe per session so its
              global classes never collide when a second game is launched. */}
          {ejsSystem && (
            <iframe
              key={session}
              ref={iframeRef}
              title={`${game.title} emulator`}
              srcDoc={emulatorDocument}
              allow="autoplay; fullscreen; gamepad"
              allowFullScreen
              tabIndex={-1}
              className="absolute inset-0 z-0 h-full w-full border-0 bg-[#08090c]"
            />
          )}

          {/* Optional display filters (purely visual, never intercept input) */}
          {phase === 'running' && shader === 'crt' && (
            <div aria-hidden className="shader-crt pointer-events-none absolute inset-0 z-10" />
          )}
          {phase === 'running' && shader === 'lcd' && (
            <div aria-hidden className="shader-lcd pointer-events-none absolute inset-0 z-10" />
          )}

          {/* Loading veil while the core, ROM and WASM runtime arrive */}
          {phase === 'loading' && (
            <div className="absolute inset-0 z-20 flex flex-col items-center justify-center gap-5 bg-[#08090c] px-6 text-center">
              <ConsoleArt id={game.console} className="w-16 text-ink-2" />
              <div className="space-y-1.5">
                <div className="font-mono text-[11px] tracking-[0.14em] text-ink-2 uppercase">
                  {sys.name} · {coreLabel}
                </div>
                <div className="font-mono text-[10.5px] text-verified">
                  CRC32 {game.crc32} · {game.size} ROM · {game.format}
                </div>
              </div>
              <div className="max-w-sm space-y-1">
                <div className="anim-pulse-gentle text-[12.5px] font-medium text-ink">
                  Loading {game.title}…
                </div>
                <p className="text-[11.5px] leading-relaxed text-ink-3">
                  Fetching the verified 7z archive through the serverless relay, then unpacking and booting
                  the WASM core in your browser.
                </p>
              </div>
            </div>
          )}

          {/* Error veil with retry + direct download fallback */}
          {phase === 'error' && (
            <div className="anim-fade absolute inset-0 z-20 flex flex-col items-center justify-center gap-4 bg-[#08090c] px-6 text-center">
              <ConsoleArt id={game.console} className="w-14 text-ink-3" />
              <div className="space-y-1.5">
                <div className="font-mono text-[11px] tracking-[0.14em] text-grail uppercase">
                  Session could not start
                </div>
                <p className="mx-auto max-w-md text-[13px] leading-relaxed text-ink-2">
                  {error ?? 'The emulator failed to load.'}
                </p>
              </div>
              <div className="flex flex-wrap items-center justify-center gap-2.5">
                <button
                  type="button"
                  onClick={handleRetry}
                  className="h-9 cursor-pointer rounded-lg bg-white/[0.1] px-4 text-[12.5px] font-medium text-ink transition-colors hover:bg-white/[0.16]"
                >
                  Try again
                </button>
                <a
                  href={romRelayUrl(game.id, true)}
                  className="inline-flex h-9 items-center rounded-lg border border-hairline-strong px-4 text-[12.5px] font-medium text-ink-2 transition-colors hover:bg-white/[0.05] hover:text-ink"
                >
                  Download ROM (.7z)
                </a>
              </div>
              <p className="max-w-sm font-mono text-[10.5px] leading-relaxed text-ink-3">
                The relay serves {game.romFile} as a 7z archive. Uncompressed size: {game.size}.
              </p>
            </div>
          )}

          {/* Paused veil */}
          {phase === 'running' && paused && (
            <div className="anim-fade absolute inset-0 z-20 flex flex-col items-center justify-center gap-4 bg-black/70 px-6 text-center backdrop-blur-[2px]">
              <div className="font-mono text-[11px] tracking-[0.2em] text-brass-soft uppercase">Paused</div>
              <div className="font-display text-[26px] font-medium leading-tight text-white sm:text-[32px]">
                {game.title}
              </div>
              <div className="font-mono text-[10.5px] tracking-[0.16em] text-white/55 uppercase">
                {game.dev} · {game.year}
              </div>
              <button
                type="button"
                onClick={togglePause}
                className="mt-1 inline-flex h-9 cursor-pointer items-center gap-2 rounded-lg border border-white/20 bg-white/[0.08] px-4 text-[12.5px] font-medium text-ink transition-colors hover:bg-white/[0.14]"
              >
                <Icon name="play" size={12} />
                <span>Resume</span>
              </button>
            </div>
          )}

          {/* Status whisper inside display */}
          {note && phase === 'running' && (
            <div className="anim-fade absolute left-1/2 top-4 z-30 -translate-x-1/2 rounded-full border border-white/15 bg-black/80 px-3.5 py-1 font-mono text-[11px] text-ink backdrop-blur-md">
              {note}
            </div>
          )}
        </div>
      </div>

      {/* Bottom save-state strip */}
      <footer className="flex h-14 shrink-0 items-center justify-between gap-3 border-t border-hairline px-4 sm:px-6">
        <div className="tnum flex min-w-0 items-center font-mono text-[11.5px] text-ink-3">
          <span>{formatClock(elapsed)}</span>
          <span className="mx-2 opacity-40">·</span>
          <span className={statusLabel === 'Error' ? 'text-grail' : undefined}>{statusLabel}</span>
          {phase === 'running' && (
            <span className="ml-3 hidden truncate text-[10.5px] text-ink-3/80 xl:inline">
              Arrows move · Z confirm · X cancel · Enter start · V select
            </span>
          )}
        </div>

        <div className="flex shrink-0 items-center gap-2">
          {([1, 2, 3] as const).map((n) => {
            const slot = slots[n];
            const disabled = phase === 'loading';
            return (
              <div
                key={n}
                className="flex h-8 items-center overflow-hidden rounded-lg border border-hairline bg-rail text-[11.5px]"
              >
                <button
                  type="button"
                  onClick={() => (slot ? void handleLoad(n) : void handleSave(n))}
                  disabled={disabled}
                  title={slot ? `Load Slot ${n}` : `Save to Slot ${n}`}
                  className="flex h-full cursor-pointer items-center gap-1.5 px-2.5 text-ink-2 transition-colors hover:bg-white/[0.06] hover:text-ink disabled:cursor-default disabled:opacity-40"
                >
                  <span className="font-mono text-[10.5px] text-ink-3">S{n}</span>
                  <span className="tnum hidden sm:inline">{slot ? formatClock(slot.elapsed) : 'Empty'}</span>
                </button>
                {slot && (
                  <button
                    type="button"
                    onClick={() => void handleSave(n)}
                    disabled={disabled}
                    title={`Overwrite Slot ${n}`}
                    className="h-full cursor-pointer border-l border-hairline px-2 text-[10.5px] text-ink-3 transition-colors hover:bg-white/[0.06] hover:text-brass disabled:cursor-default disabled:opacity-40"
                  >
                    Save
                  </button>
                )}
              </div>
            );
          })}
        </div>
      </footer>
    </div>
  );
}
