/**
 * ========================= VITE CONFIG EXPLANATION =========================
 *
 * This configuration is designed for a monorepo setup where multiple internal
 * packages (modules, libraries, react-components) are built first using:
 *
 *      yarn build
 *
 * and then served using:
 *
 *      yarn start
 *
 * IMPORTANT:
 * - This setup ensures proper aliasing of internal workspace packages and avoids
 *   dependency duplication issues (like multiple React instances).
 *
 * ---------------------------------------------------------------------------
 * 1. IMPORTS & SETUP
 * ---------------------------------------------------------------------------
 * - defineConfig: Helps with better typing and IntelliSense.
 * - loadEnv: Loads environment variables based on mode.
 * - react plugin: Enables React Fast Refresh + JSX support.
 * - path/fs: Used for resolving file paths and reading package.json files.
 * - fileURLToPath: Required because Vite config runs in ES module mode.
 *
 * __dirname is manually recreated because ES modules don't provide it by default.
 *
 * ---------------------------------------------------------------------------
 * 2. ENVIRONMENT VARIABLES
 * ---------------------------------------------------------------------------
 * - Loads all env variables using loadEnv().
 * - Supports REACT_APP_* variables (kept for compatibility with CRA-style apps).
 *
 * proxyTarget:
 *   - API base URL (default: NIUA staging server).
 *
 * assetsTarget:
 *   - Used specifically for asset endpoints (can differ from API).
 *
 * ---------------------------------------------------------------------------
 * 3. API PROXY CONFIGURATION
 * ---------------------------------------------------------------------------
 * - apiPaths array contains all backend service routes.
 * - Each path is proxied to the backend server to avoid CORS issues.
 *
 * Example:
 *   /user → https://niuatt.niua.in/user
 *
 * - `/pb-egov-assets` is separately proxied to assetsTarget.
 *
 * ---------------------------------------------------------------------------
 * 4. MONOREPO PACKAGE ALIASING (CRITICAL PART)
 * ---------------------------------------------------------------------------
 * packagesRoot → points to ../packages directory.
 *
 * getAliases():
 *   - Dynamically scans all workspace packages.
 *   - Reads each package.json.
 *   - Maps package name → entry file (main or src/index.js).
 *
 * Why this matters:
 * - Allows importing internal packages like:
 *      import Something from "@djb25/digit-ui-react-components";
 * - Prevents Vite from resolving them from node_modules.
 * - Ensures local development uses latest source/build.
 *
 * It scans:
 *   - packages/modules/* (multiple packages)
 *   - packages/libraries (single package)
 *   - packages/react-components (single package)
 *
 * ---------------------------------------------------------------------------
 * 5. BASE CONFIGURATION
 * ---------------------------------------------------------------------------
 * base:
 *   - Production: "/digit-ui/" (important for deployment path)
 *   - Dev: "/" (local server root)
 *
 * define:
 *   - Injects process.env variables so existing code doesn't break.
 *
 * ---------------------------------------------------------------------------
 * 6. MODULE RESOLUTION
 * ---------------------------------------------------------------------------
 * resolve.alias:
 *   - Uses dynamically generated aliases for workspace packages.
 *
 * dedupe:
 *   - Ensures only ONE instance of React & React DOM is used.
 *   - Prevents errors like:
 *       "Invalid hook call"
 *
 * ---------------------------------------------------------------------------
 * 7. ESBUILD CONFIGURATION
 * ---------------------------------------------------------------------------
 * - Treats ALL `.js` files as JSX.
 *
 * Why:
 *   - Some workspace packages use JSX inside `.js` files.
 *   - Prevents syntax errors during build.
 *
 * ---------------------------------------------------------------------------
 * 8. DEV SERVER CONFIGURATION
 * ---------------------------------------------------------------------------
 * port: 3000
 *
 * proxy:
 *   - Applies API proxy rules defined earlier.
 *
 * fs.allow:
 *   - Allows Vite to access files outside current directory (monorepo support).
 *
 * watch:
 *   - Enables file watching across workspace packages.
 *   - Uses polling (important for Linux/WSL/Docker environments).
 *
 * hmr:
 *   - Enables Hot Module Replacement.
 *
 * ---------------------------------------------------------------------------
 * 9. BUILD CONFIGURATION
 * ---------------------------------------------------------------------------
 * outDir:
 *   - Output directory is "build" (instead of default "dist").
 *
 * sourcemap:
 *   - Disabled for production optimization.
 *
 * rollupOptions.manualChunks:
 *   - Separates vendor libraries into a separate chunk.
 *
 * Benefit:
 *   - Better caching
 *   - Faster load times
 *
 * ---------------------------------------------------------------------------
 * 10. DEPENDENCY OPTIMIZATION (VERY IMPORTANT)
 * ---------------------------------------------------------------------------
 * optimizeDeps.include:
 *   - Forces Vite to pre-bundle core dependencies.
 *
 * optimizeDeps.exclude:
 *   - EXCLUDES all workspace packages (moduleAliases).
 *
 * WHY THIS IS CRITICAL:
 *   - Prevents Vite from pre-bundling internal packages.
 *   - Avoids stale builds and duplication issues.
 *   - Ensures live changes in monorepo are reflected immediately.
 *
 * ---------------------------------------------------------------------------
 * SUMMARY
 * ---------------------------------------------------------------------------
 * This config:
 * ✔ Supports monorepo architecture
 * ✔ Dynamically resolves internal packages
 * ✔ Prevents duplicate React issues
 * ✔ Enables smooth HMR across packages
 * ✔ Uses proxy to handle backend APIs
 * ✔ Maintains CRA compatibility via process.env
 *
 * ---------------------------------------------------------------------------
 */

import { defineConfig, loadEnv } from "vite";
import react from "@vitejs/plugin-react";
import postcss from "postcss";
import postcssConfig from "./postcss.config.mjs";
import path from "path";
import fs from "fs";
import { fileURLToPath } from "url";
import { apiPaths } from "./setupProxy";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), "");
  const isProd = mode === "production";

  const proxyTarget = env.REACT_APP_PROXY_API || "https://upyog.niua.org";
  const assetsTarget = env.REACT_APP_PROXY_ASSETS || proxyTarget;

  const packagesRoot = path.resolve(__dirname, "micro-ui-internals/packages");

  function getAliases() {
    const aliases = {};

    const rootPackageJsonPath = path.join(__dirname, "package.json");
    const rootPackageJson = JSON.parse(fs.readFileSync(rootPackageJsonPath, "utf-8"));
    const workspaces = rootPackageJson.workspaces || [];

    /**
     * Build a set of active workspace package names from the root package.json.
     * Only packages listed here will be aliased to local source.
     * Packages absent from this list resolve from node_modules (NPM).
     *
     * Example:
     *   "micro-ui-internals/packages/modules/ads" → "ads"
     *   "micro-ui-internals/packages/libraries"   → "libraries"
     */
    const activeWorkspaces = new Set(workspaces.map((ws) => ws.split("/").pop()));

    /**
     * Registers a Vite alias for a package if and only if it is listed
     * in the root workspaces[]. This ensures:
     *   - In workspace  → Vite resolves from local src/ (live changes, HMR)
     *   - Not in workspace → No alias registered → Vite resolves from node_modules (NPM)
     *
     * Entry point priority: package.json "main" field → fallback to src/index.js
     */
    function register(pkgDir) {
      const pkgJsonPath = path.join(pkgDir, "package.json");
      if (!fs.existsSync(pkgJsonPath)) return;

      const { name, main } = JSON.parse(fs.readFileSync(pkgJsonPath, "utf-8"));
      if (!name) return;

      const packageName = pkgDir.split("/").pop();
      if (!activeWorkspaces.has(packageName)) return;

      const entry = main ? path.join(pkgDir, main) : path.join(pkgDir, "src", "index.js");

      if (fs.existsSync(entry)) {
        aliases[name] = entry;
      }
    }

    /**
     * Scan all feature modules under packages/modules/*.
     * Each subdirectory is treated as a potential workspace package.
     */
    const modulesDir = path.join(packagesRoot, "modules");
    if (fs.existsSync(modulesDir)) {
      fs.readdirSync(modulesDir)
        .map((pkg) => path.join(modulesDir, pkg))
        .filter((pkgDir) => fs.statSync(pkgDir).isDirectory())
        .forEach(register);
    }

    /**
     * Shared infrastructure packages — libraries and react-components.
     * These follow the exact same workspace rule as feature modules.
     * Add to workspaces[] to develop locally, remove to consume from NPM.
     */
    const sharedPackages = [
      path.join(packagesRoot, "libraries"),
      path.join(packagesRoot, "react-components"),
      path.join(packagesRoot, "css"),
    ];

    sharedPackages.filter((pkgDir) => fs.existsSync(pkgDir)).forEach(register);

    return aliases;
  }

  const moduleAliases = getAliases();

  const proxy = {};
  apiPaths.forEach((path) => {
    proxy[path] = { target: proxyTarget, changeOrigin: true };
  });
  proxy["/pb-egov-assets"] = { target: assetsTarget, changeOrigin: true };
  proxy["/pg-egov-assets"] = { target: assetsTarget, changeOrigin: true };

  const cssSrcRoot = path.resolve(__dirname, "micro-ui-internals/packages/css/src");
  const virtualCssSuffix = ".postcss-scss.css";
  const cssCache = new Map();
  let postcssScssParser;

  return {
    plugins: [
      {
        name: "upyog-css-postcss",
        enforce: "pre",
        resolveId(source) {
          if (source.endsWith(virtualCssSuffix)) {
            const clean = source.startsWith("/digit-ui/") ? source.slice("/digit-ui".length) : source;
            const candidate = clean.startsWith("/")
              ? path.resolve(__dirname, "." + clean)
              : path.resolve(__dirname, clean);
            if (fs.existsSync(candidate.slice(0, -virtualCssSuffix.length))) {
              return candidate;
            }
          }
          if (source.startsWith("@djb25/upyog-css/src/") && source.endsWith(".scss")) {
            const rel = source.slice("@djb25/upyog-css/src/".length);
            const target = path.resolve(cssSrcRoot, rel);
            if (fs.existsSync(target)) {
              return target + virtualCssSuffix;
            }
          }
          return null;
        },
        async load(id) {
          if (id.endsWith(virtualCssSuffix)) {
            const realPath = id.slice(0, -virtualCssSuffix.length);
            if (fs.existsSync(realPath)) {
              const cached = cssCache.get(realPath);
              if (cached) {
                for (const dep of cached.deps) this.addWatchFile(dep);
                return cached.css;
              }
              if (!postcssScssParser) {
                postcssScssParser = (await import("postcss-scss")).default;
              }
              const source = fs.readFileSync(realPath, "utf8");
              const result = await postcss(postcssConfig.plugins).process(source, {
                from: realPath,
                parser: postcssScssParser,
              });
              const deps = [];
              for (const msg of result.messages) {
                if (msg.type === "dependency" && msg.file) {
                  deps.push(msg.file);
                  this.addWatchFile(msg.file);
                }
              }
              cssCache.set(realPath, { css: result.css, deps });
              return result.css;
            }
          }
          return null;
        },
        handleHotUpdate({ file, server }) {
          if (
            file.startsWith(cssSrcRoot) ||
            file.endsWith("tailwind.config.js") ||
            file.endsWith("tailwind.semantic.js") ||
            file.endsWith("postcss.config.mjs")
          ) {
            cssCache.clear();
            for (const realPath of [path.join(cssSrcRoot, "index.scss")]) {
              const mod = server.moduleGraph.getModuleById(realPath + virtualCssSuffix);
              if (mod) server.moduleGraph.invalidateModule(mod);
            }
          }
        },
      },
      react(),
      {
        name: "inject-dev-global-configs",
        apply: "serve",
        transformIndexHtml() {
          return [
            {
              tag: "script",
              attrs: {
                src: env.REACT_APP_GLOBAL || "/digit-ui/globalConfigs.js",
              },
              injectTo: "head-prepend",
            },
          ];
        },
      },
      {
        name: "serve-public-assets",
        configureServer(server) {
          const publicDir = path.resolve(__dirname, "public");
          server.middlewares.use((req, res, next) => {
            const rawUrl = req.originalUrl || req.url;
            let reqPath = rawUrl.split("?")[0];
            if (reqPath.startsWith("/digit-ui/")) {
              reqPath = reqPath.slice("/digit-ui".length);
            }
            const filePath = path.join(publicDir, reqPath);
            if (fs.existsSync(filePath) && fs.statSync(filePath).isFile()) {
              const ext = path.extname(filePath).toLowerCase();
              const mimeTypes = {
                ".png": "image/png",
                ".jpg": "image/jpeg",
                ".jpeg": "image/jpeg",
                ".svg": "image/svg+xml",
                ".gif": "image/gif",
                ".webp": "image/webp",
                ".ico": "image/x-icon",
                ".pdf": "application/pdf",
                ".js": "application/javascript",
                ".json": "application/json",
              };
              res.setHeader("Content-Type", mimeTypes[ext] || "application/octet-stream");
              res.statusCode = 200;
              return fs.createReadStream(filePath).pipe(res);
            }
            next();
          });
        },
      },
    ],

    root: __dirname,

    css: {
      // upyog-css-postcss already compiles packages/css/src via postcss.config.mjs;
      // skipping global postcss.config.mjs avoids running Tailwind twice and on non-Tailwind CSS.
      postcss: {
        plugins: [],
      },
      preprocessorOptions: {
        scss: {
          silenceDeprecations: ["import"],
        },
      },
    },

    cacheDir: path.resolve(__dirname, "node_modules/.vite"),

    base: "/digit-ui/",

    define: {
      "process.env": JSON.stringify({
        ...env,
        NODE_ENV: mode,
      }),
    },

    resolve: {
      alias: moduleAliases,
      preserveSymlinks: true,
      dedupe: [
        "react",
        "react-dom",
        "@tanstack/react-query",
        "react-router-dom",
        "i18next",
        "react-i18next",
        "@djb25/digit-ui-react-components",
      ],
    },

    esbuild: {
      loader: "jsx",
      include: /.*\.js$/,
      exclude: /node_modules/,
    },

    server: {
      port: 3000,
      proxy,
      fs: {
        allow: [".."],
      },
      warmup: {
        clientFiles: ["./src/index.js", "./src/App.js"],
      },
      watch: {
        usePolling: process.env.VITE_USE_POLLING === "true",
        ignored: ["**/node_modules/**", "**/dist/**", "**/build/**", "**/.git/**"],
        include: [path.resolve(__dirname, "micro-ui-internals/packages/**"), path.resolve(__dirname, "src/**")],
      },
      hmr: true,
    },

    build: {
      outDir: "build",
      sourcemap: false,
      rollupOptions: {
        output: {
          manualChunks: {
            vendor: ["react", "react-dom", "react-router-dom"],
          },
        },
      },
    },

    optimizeDeps: {
      include: [
        "react",
        "react-dom",
        "react-router-dom",
        "@tanstack/react-query",
        "i18next",
        "react-i18next",
        "i18next-react-postprocessor",
        "react-redux",
        "redux",
        "redux-thunk",
        "axios",
        "keycloak-js",
        "react-hook-form",
        "lodash",
        "date-fns",
        "recharts",
        "leaflet",
        "leaflet-draw",
        "react-date-range",
        "react-time-picker",
        "react-table",
        "react-tooltip",
        "react-simple-maps",
        "react-google-recaptcha",
        "html2canvas",
        "jspdf",
        "jspdf-autotable",
        "xlsx",
        "dom-to-image",
        "exifr",
        "jquery",
        "qrcode",
        "uuid",
        "prop-types",
        "pdfmake/build/pdfmake.js",
        "@turf/turf",
        "@googlemaps/js-api-loader",
      ],
      exclude: Object.keys(moduleAliases), // prevents double-bundling of local workspace packages
      esbuildOptions: {
        loader: { ".js": "jsx" },
      },
    },
  };
});
