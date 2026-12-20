import { createRequire } from "node:module";
import { createServer } from "node:http";
import fs from "node:fs";
import path from "node:path";
import { pathToFileURL } from "node:url";
import { createHash } from "node:crypto";
import assert from "node:assert/strict";
const { chromium } = createRequire(import.meta.url)(process.env.PLAYWRIGHT_PATH || "playwright");
const root = path.resolve(process.argv[2] || "dist");
const src = path.resolve(process.argv[3] || "src/signals.js");
const extra = path.resolve(process.argv[4] || "eval/new-photo.json");
const fingerprint = createHash("sha256").update(fs.readFileSync(src)).digest("hex");
const { assess } = await import(pathToFileURL(src));
const io = (file) => fs.readFileSync(file, "utf8");
const sum = (file) => createHash("sha256").update(fs.readFileSync(file)).digest("hex");
assert.equal(sum(extra), io(extra.replace(/\.json$/, ".sha256")).split(/\s/)[0]);
const cases = JSON.parse(io(extra));
const bubbles = process.argv.includes("--bubbles");
const legacy = bubbles ? [] : JSON.parse(io("eval/photos-replay.json"));
const normalize = (t) => t.normalize("NFC").replace(/\s/g, "");
const variants = [
  [42, "#fff", "#101515"],
  [24, "#ffec76", "#1e2225"],
  [20, "#22262b", "#fdfdfd"],
];
const all = [
  ...legacy.map((x, i) => ({ ...x, id: "old-" + (i + 1) })),
  ...cases.map(({ id, text, expected }, i) => {
    const [size, bg, fg] = variants[i % 3];
    return { id, sentence: text, size, bg, fg, expected, bubbles, multi: i % 2 === 1 };
  }),
];
const serve = createServer((req, res) => {
  const f = path.resolve(
    root,
    "." + decodeURI(req.url.split("?")[0].replace(/^\/gyeotnun\//, "/")).replace(/^\/$/, "/index.html"),
  );
  if (!f.startsWith(root + "/") || !fs.existsSync(f) || !fs.statSync(f).isFile()) {
    res.writeHead(404);
    res.end();
    return;
  }
  const types = {
    ".html": "text/html; charset=utf-8",
    ".css": "text/css",
    ".js": "text/javascript",
    ".mjs": "text/javascript",
    ".wasm": "application/wasm",
    ".svg": "image/svg+xml",
    ".woff2": "font/woff2",
    ".webmanifest": "application/manifest+json",
    ".png": "image/png",
  };
  res.writeHead(200, { "Content-Type": types[path.extname(f)] || "application/octet-stream" });
  fs.createReadStream(f).pipe(res);
});
await new Promise((r) => serve.listen(0, "127.0.0.1", r));
const base = "http://127.0.0.1:" + serve.address().port + "/gyeotnun/";
let browser;
try {
  browser = await chromium.launch({
    channel: process.env.BROWSER_CHANNEL || "chrome",
    headless: true,
    args: ["--disable-background-networking"],
  });
  const page = await browser.newPage({
    viewport: { width: 390, height: 844 },
    locale: "ko-KR",
    serviceWorkers: "block",
    reducedMotion: "reduce",
  });
  const forbidden = [];
  await page.context().route("**/*", (r) => {
    if (r.request().method() === "GET" && r.request().url().startsWith(base)) return r.continue();
    forbidden.push(r.request().method());
    return r.abort();
  });
  await page.goto(base);
  await page.waitForSelector("#sms");
  await page.evaluate(() => document.fonts.ready);
  const input = page.locator("#sms"),
    file = page.locator("input[type=file]"),
    results = [];
  for (const sample of all) {
    const { id, sentence, size, bg, fg, multi, expected } = sample;
    const data = await page.evaluate(({ sentence, size, bg, fg, multi, bubbles }) => {
      const c = document.createElement("canvas"),
        ctx = c.getContext("2d");
      const font = "500 " + size + "px GN";
      ctx.font = font;
      if (bubbles) {
        // Render a mobile chat bubble with word wrapping; no ground-truth label is drawn.
        const dark = size === 20;
        const font = "500 32px GN";
        ctx.font = font;
        const rows = [""];
        for (const ch of sentence) {
          if (ctx.measureText(rows.at(-1) + ch).width > 520) rows.push("");
          rows[rows.length - 1] += ch;
        }
        c.width = 720;
        c.height = 160 + rows.length * 51;
        ctx.font = font;
        ctx.fillStyle = dark ? "#181b21" : size === 24 ? "#c8dbee" : "#fff";
        ctx.fillRect(0, 0, c.width, c.height);
        ctx.fillStyle = dark ? "#393c42" : size === 24 ? "#fff" : "#e8edf1";
        ctx.beginPath();
        ctx.roundRect(36, 48, 588, rows.length * 51 + 58, 32);
        ctx.fill();
        ctx.fillStyle = dark ? "#fefefe" : "#142126";
        rows.forEach((row, i) => ctx.fillText(row, 70, 112 + i * 51));
        return c.toDataURL("image/jpeg", 0.78).split(",")[1];
      }
      const lines = [sentence];
      if (multi) {
        const space = [...sentence.matchAll(/\s/g)]
          .map((m) => m.index)
          .sort((a, b) => Math.abs(a - sentence.length / 2) - Math.abs(b - sentence.length / 2))[0];
        if (space) lines.splice(0, 1, sentence.slice(0, space), sentence.slice(space + 1));
      }
      c.width = Math.ceil(Math.max(...lines.map((l) => ctx.measureText(l).width)) + size * 2);
      c.height = Math.ceil((3 + (lines.length - 1) * 1.65) * size);
      ctx.font = font;
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, c.width, c.height);
      ctx.fillStyle = fg;
      lines.forEach((l, i) => ctx.fillText(l, size, (1.85 + i * 1.65) * size));
      return c.toDataURL().split(",")[1];
    }, sample);
    if (await input.inputValue())
      await page.getByRole("button", { name: "지우기", exact: true }).click();
    let start = Date.now();
    await file.setInputFiles({
      name: bubbles ? "bubble.jpg" : "synthetic.png",
      mimeType: bubbles ? "image/jpeg" : "image/png",
      buffer: Buffer.from(data, "base64"),
    });
    await page.waitForSelector("#input-help [role=status],#input-help [role=alert]", { timeout: 90000 });
    const read = await input.inputValue(),
      { signals: flags, context } = assess(read);
    results.push({
      id,
      read,
      exact: normalize(sentence) === normalize(read),
      flags,
      context,
      ...(expected ? { correct: !!read && flags.sort().join() === expected.slice().sort().join() } : {}),
      ms: Date.now() - start,
    });
    if (results.length % 6 === 0) console.error(results.length, "/", all.length);
  }
  const focus = results.slice(legacy.length);
  assert.equal(forbidden.length, 0);
  console.log(
    JSON.stringify(
      {
        data: sum(extra),
        bubbles,
        source: fingerprint,
        build: sum(path.join(root, "index.html")),
        legacy: results.slice(0, legacy.length).filter((x) => x.exact).length,
        total: focus.length,
        exact: focus.filter((x) => x.exact).length,
        correct: focus.filter((x) => x.correct).length,
        results,
      },
      null,
      2,
    ),
  );
} finally {
  await browser?.close();
  serve.close();
}
