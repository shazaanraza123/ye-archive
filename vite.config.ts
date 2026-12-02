import { defineConfig, type Plugin } from "vite";
import path from "path";
import fs from "fs";
import tailwindcss from "@tailwindcss/vite";
import react from "@vitejs/plugin-react";

function serveFigmaExport(): Plugin {
  const dir = path.resolve(__dirname, "figma-export");
  return {
    name: "serve-figma-export",
    configureServer(server) {
      server.middlewares.use((req, res, next) => {
        if (!req.url?.startsWith("/figma-export/")) return next();
        const rel = decodeURIComponent(req.url.replace("/figma-export/", "").split("?")[0]);
        const file = path.resolve(dir, rel);
        if (!file.startsWith(dir) || !fs.existsSync(file) || fs.statSync(file).isDirectory()) {
          return next();
        }
        res.setHeader("Content-Type", "image/jpeg");
        fs.createReadStream(file).pipe(res);
      });
    },
    closeBundle() {
      const dest = path.resolve(__dirname, "dist/figma-export");
      fs.cpSync(dir, dest, { recursive: true });
    },
  };
}

function preloadHomeLcp(): Plugin {
  return {
    name: "preload-home-lcp",
    transformIndexHtml(html) {
      try {
        const home = JSON.parse(
          fs.readFileSync(path.resolve(__dirname, "src/data/home-rows.json"), "utf8"),
        ) as { selected?: { hash?: string; kind?: string }[]; rows?: { tiles?: { hash?: string; kind?: string }[] }[] };
        const firstRow = home.rows?.[0]?.tiles ?? [];
        const photo = firstRow.find((tile) => tile.kind === "photo" && tile.hash) ?? home.selected?.find((tile) => tile.hash);
        if (!photo?.hash) return html.replaceAll("__HOME_LCP_HASH__", "");
        return html.replaceAll("__HOME_LCP_HASH__", photo.hash);
      } catch {
        return html;
      }
    },
  };
}

export default defineConfig({
  plugins: [react(), tailwindcss(), serveFigmaExport(), preloadHomeLcp()],
  resolve: {
    alias: {
      "@": path.resolve(__dirname, "./src"),
    },
  },
  assetsInclude: ["**/*.svg", "**/*.csv"],
});
