/**
 * Minimal typings for the EmulatorJS globals used by LaunchOverlay.
 * EmulatorJS is loaded at runtime from its official CDN (see LaunchOverlay).
 */
export {};

export interface EjsGameManager {
  getState(): Uint8Array;
  loadState(state: Uint8Array): void;
  restart(): void;
  [key: string]: unknown;
}

export interface EjsEmulator {
  paused?: boolean;
  started?: boolean;
  pause(dontUpdate?: boolean): void;
  play(dontUpdate?: boolean): void;
  on(event: string, callback: (...args: unknown[]) => void): void;
  gameManager?: EjsGameManager;
  [key: string]: unknown;
}

declare global {
  interface Window {
    EJS_player?: string;
    EJS_core?: string;
    EJS_gameUrl?: string;
    EJS_pathtodata?: string;
    EJS_gameName?: string;
    EJS_startOnLoaded?: boolean;
    EJS_volume?: number;
    EJS_language?: string;
    EJS_disableAutoLang?: boolean;
    EJS_backgroundColor?: string;
    EJS_emulator?: EjsEmulator;
    EJS_onGameStart?: () => void;
    EJS_ready?: () => void;
    EJS_DEBUG_XX?: boolean;
    [key: string]: unknown;
  }
}
