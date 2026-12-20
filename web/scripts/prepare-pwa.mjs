import { report } from "./evidence.mjs";
// Run after the Vite build. No external tool or network dependency.
import { createHash } from "node:crypto";
import { readFileSync, readdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

const base = "/gyeotnun/";
const dist = fileURLToPath(new URL("../dist/", import.meta.url));
const index = readFileSync(join(dist, "index.html"), "utf8");
const local = /<script\b[^>]*\bsrc="\/gyeotnun\/assets\/index-[\w-]+\.js"/.test(index);
if (local) prepare();
else if (process.env.VITE_STATIC_DEMO === "1") throw new Error("곁눈 정적 빌드 경로를 확인하세요.");

function prepare() {
  const manifest = {
    id: base,
    name: "곁눈 · 받은 문자 확인하기",
    short_name: "곁눈",
    lang: "ko",
    start_url: base,
    scope: base,
    display: "standalone",
    background_color: "#f4faf7",
    theme_color: "#f4faf7",
    icons: [192, 512].map((size) => ({
      src: base + "reader-" + size + ".png",
      sizes: size + "x" + size,
      type: "image/png",
      purpose: "any maskable",
    })),
  };
  writeFileSync(join(dist, "reader.webmanifest"), JSON.stringify(manifest, null, 2) + "\n");

  // Strict allowlist. Never cache the old team UI, videos, reports or a directory listing.
  const assets = readdirSync(join(dist, "assets"));
  function chunk(stem, suffix) {
    const matches = assets.filter((name) => name.startsWith(stem + "-") && name.endsWith("." + suffix));
    if (matches.length !== 1 || !/^[\w-]+\.\w+$/.test(matches[0])) {
      throw new Error("곁눈 오프라인 필수 파일을 확인하세요: " + stem + "." + suffix);
    }
    return "assets/" + matches[0];
  }
  const showcase = join(dist, "showcase.html");
  const font = chunk("PretendardVariable", "woff2");
  writeFileSync(
    showcase,
    readFileSync(showcase, "utf8").replace(
      "<!-- reader-font -->",
      `<style>@font-face{font-family:GN;src:url("${font}") format("woff2");font-weight:100 950;font-display:swap}</style>`,
    ),
  );
  report(font);
  const shell = [
    "index.html",
    "reader.webmanifest",
    "reader-192.png",
    "reader-512.png",
    "eyes.svg",
    "guide.svg",
    chunk("index", "js"),
    chunk("client", "js"),
    chunk("reader", "js"),
    chunk("reader", "css"),
    chunk("photo", "js"),
    chunk("PretendardVariable", "woff2"),
  ];
  const ocr = [
    ...[
      "korean-worker.mjs",
      "lines.mjs",
      "ort.wasm.min.mjs",
      "ort-wasm-simd-threaded.mjs",
      "ort-wasm-simd-threaded.wasm",
      "korean-v5.txt",
      "korean-v5.onnx",
    ].map((name) => "ocr/" + name),
    "ocr/worker.min.js",
    "ocr/kor.traineddata.gz",
    "ocr/eng.traineddata.gz",
    "ocr/tesseract-core-lstm.wasm.js",
    "ocr/tesseract-core-simd-lstm.wasm.js",
    "ocr/tesseract-core-relaxedsimd-lstm.wasm.js",
  ];
  function fingerprint(paths) {
    const entries = paths.map((path) => {
      const hash = createHash("sha256")
        .update(readFileSync(join(dist, path)))
        .digest("base64");
      return [base + path, "sha256-" + hash];
    });
    const version = createHash("sha256").update(JSON.stringify(entries)).digest("hex").slice(0, 20);
    return { version, resources: Object.fromEntries(entries) };
  }
  const inventory = { base, shell: fingerprint(shell), ocr: fingerprint(ocr) };
  writeFileSync(
    join(dist, "reader-sw.js"),
    "(" + worker.toString() + ")(" + JSON.stringify(inventory, null, 2) + ")\n",
  );
  console.log("곁눈 오프라인 기본 파일", shell.length, "개 · 사진 도구는 사용할 때만 저장");
}

// This function is copied verbatim into dist/reader-sw.js. All cache keys are
// canonical build paths, never a user Request, query string, uploaded blob or API response.
function worker({ base, shell, ocr }) {
  const origin = self.location.origin;
  if (self.registration.scope !== origin + base || self.location.pathname !== base + "reader-sw.js") {
    throw new Error("Invalid reader scope");
  }
  const shellPrefix = "gyeotnun-reader-shell-";
  const ocrPrefix = "gyeotnun-reader-ocr-";
  const app = shellPrefix + shell.version;
  const models = ocrPrefix + ocr.version;
  const home = base + "index.html";
  function asset(path, integrity) {
    // Reject cross-origin redirects, HTML error documents and partial deployments.
    return new Request(origin + path, {
      integrity,
      credentials: "omit",
      redirect: "error",
      cache: "no-store",
      referrerPolicy: "no-referrer",
    });
  }

  self.addEventListener("install", (event) => {
    // Atomic install. Let the old worker finish serving its open windows before activation.
    event.waitUntil(
      caches
        .open(app)
        .then((cache) =>
          cache.addAll(Object.entries(shell.resources).map(([path, hash]) => asset(path, hash))),
        ),
    );
  });
  self.addEventListener("activate", (event) => {
    event.waitUntil(
      (async () => {
        const obsolete = (await caches.keys()).filter(
          (key) =>
            (key.startsWith(shellPrefix) && key !== app) ||
            (key.startsWith(ocrPrefix) && key !== models),
        );
        await Promise.all(obsolete.map((key) => caches.delete(key)));
        await self.clients.claim();
      })(),
    );
  });

  async function cached(path, group, name) {
    const cache = await caches.open(name).catch(() => null);
    const hit = cache && (await cache.match(origin + path).catch(() => null));
    if (hit) return hit;
    const response = await fetch(asset(path, group.resources[path]));
    if (cache && response.ok) await cache.put(origin + path, response.clone()).catch(() => {});
    return response;
  }

  async function navigate(request) {
    try {
      const live = await fetch(request);
      if (live.status < 500) return live;
    } catch {
      // The offline fallback always uses the canonical home, never the navigation URL.
    }
    return cached(home, shell, app);
  }

  self.addEventListener("fetch", (event) => {
    const request = event.request;
    if (request.method !== "GET" || request.headers.has("range") || request.headers.has("authorization"))
      return;
    const url = new URL(request.url);
    const path = url.pathname;
    if (url.origin !== origin || !path.startsWith(base) || url.searchParams.has("legacy")) return;
    if (request.mode === "navigate" && (path === base || path === home)) {
      event.respondWith(navigate(request));
      return;
    }
    if (url.search || url.hash) return;
    if (Object.hasOwn(shell.resources, path)) event.respondWith(cached(path, shell, app));
    else if (Object.hasOwn(ocr.resources, path)) event.respondWith(cached(path, ocr, models));
  });
}
