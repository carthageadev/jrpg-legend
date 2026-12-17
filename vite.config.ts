import path from "path";
import { fileURLToPath } from "url";
import tailwindcss from "@tailwindcss/vite";
import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";
import { viteSingleFile } from "vite-plugin-singlefile";
import romHandler, { ROM_SOURCES as RELAY_ROM_SOURCES } from "./api/rom";
import { ROM_SOURCES as SITE_ROM_SOURCES } from "./src/romCatalog";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// The Vercel Function is self-contained (no runtime imports), so its allow-list
// must mirror the site's ROM catalogue. Fail loudly on any drift.
{
  const siteSlugs = Object.keys(SITE_ROM_SOURCES).sort();
  const relaySlugs = Object.keys(RELAY_ROM_SOURCES).sort();
  if (JSON.stringify(siteSlugs) !== JSON.stringify(relaySlugs)) {
    throw new Error(
      `ROM catalogue drift: src/romCatalog.ts has [${siteSlugs.join(", ")}] but api/rom.ts has [${relaySlugs.join(", ")}]`,
    );
  }
  for (const slug of siteSlugs) {
    const site = SITE_ROM_SOURCES[slug];
    const relay = RELAY_ROM_SOURCES[slug];
    for (const field of ["system", "path", "crc32", "archiveBytes"] as const) {
      if (site[field] !== relay[field]) {
        throw new Error(
          `ROM catalogue drift for "${slug}".${field}: src/romCatalog.ts has ${String(site[field])}, api/rom.ts has ${String(relay[field])}`,
        );
      }
    }
  }
}

type Middleware = (req: import("node:http").IncomingMessage, res: import("node:http").ServerResponse) => void;

/**
 * Serves the Vercel Function in `api/rom.ts` from the local dev and preview
 * servers, so `/api/rom?slug=...` behaves identically locally and on Vercel.
 */
function romRelayPlugin() {
  const attach = (middlewares: { use: (route: string, handler: Middleware) => void }) => {
    middlewares.use("/api/rom", (req, res) => {
      void romHandler(req, res);
    });
  };
  return {
    name: "local-rom-relay",
    configureServer(server: { middlewares: any }) {
      attach(server.middlewares);
    },
    configurePreviewServer(server: { middlewares: any }) {
      attach(server.middlewares);
    },
  };
}

// https://vite.dev/config/
export default defineConfig({
  plugins: [react(), tailwindcss(), viteSingleFile(), romRelayPlugin()],
  resolve: {
    alias: {
      "@": path.resolve(__dirname, "src"),
    },
  },
});
