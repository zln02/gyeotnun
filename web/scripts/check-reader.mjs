import { createRequire } from "node:module";
import { spawn } from "node:child_process";
import { once } from "node:events";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import assert from "node:assert/strict";
const { chromium } = createRequire(import.meta.url)(process.env.PLAYWRIGHT_PATH || "playwright");
const hosted = process.argv.includes("--published");
const base = hosted ? "https://zln02.github.io/gyeotnun/" : "http://127.0.0.1:4328/gyeotnun/";
const folder = process.env.GYEOTNUN_SCREENSHOTS;
if (folder) mkdirSync(folder, { recursive: true });
let browser, server;
try {
  if (!hosted) {
    server = spawn(process.execPath, ["scripts/preview-local.mjs", "--port", "4328"], {
      stdio: ["ignore", "pipe", "inherit"],
    });
    await Promise.race([
      once(server.stdout, "data"),
      once(server, "exit").then(() => {
        throw Error("Preview failed");
      }),
    ]);
  }
  browser = await chromium.launch({
    channel: process.env.BROWSER_CHANNEL || "chrome",
    headless: true,
    args: ["--disable-background-networking"],
  });
  const page = await browser.newPage({
    viewport: { width: 1440, height: 950 },
    reducedMotion: "reduce",
    locale: "ko-KR",
  });
  page.setDefaultTimeout(hosted ? 35000 : 15000);
  const errors = [],
    traffic = [];
  page.on("pageerror", (e) => errors.push(e.message));
  page.context().on("request", (r) => traffic.push([r.method(), r.url()]));
  page.on("response", (r) => {
    if (r.status() >= 400) errors.push(r.status() + " " + r.url());
  });
  await page
    .context()
    .route("**/*", (r) =>
      r.request().url().startsWith(base) && r.request().method() === "GET" ? r.continue() : r.abort(),
    );
  const go = async (h = "") => {
    await page.goto(base + h);
    await page.waitForSelector("h1,button");
    await page.evaluate(() => document.fonts.ready);
  };
  const shot = async (n, fullPage = false) => {
    if (folder)
      await page.screenshot({ path: folder + "/" + n + ".png", animations: "disabled", fullPage });
  };
  const vp = async (width, height = 870) => {
    await page.setViewportSize({ width, height });
    await page.evaluate(() => document.fonts.ready);
  };
  const btn = (name) => page.getByRole("button", { name, exact: true });
  const act = async (n) => btn(n).first().click();
  await go();
  await page.waitForFunction(() => !!navigator.serviceWorker?.controller);
  assert.equal(await page.locator("[rel=manifest]").count(), 1);
  await act("홈 화면에 추가");
  await page.getByText(/기본 화면이 준비됐어요/).waitFor();
  await act("닫기");
  const checkOnline = await page.evaluate(async () => {
    let m = await fetch("reader.webmanifest").then((r) => r.json());
    return [m.start_url, m.scope, m.display];
  });
  assert.deepEqual(checkOnline, ["/gyeotnun/", "/gyeotnun/", "standalone"]);
  {
    await go();
    const inp = page.locator("#sms");
    const body = async () => page.locator("body").innerText();
    const main = async () => page.locator("main").innerText();
    const fill = async (t) => inp.fill(t);
    await act("문자 확인하기");
    assert.match(await main(), /문자를 입력/);
    await fill("가".repeat(1501));
    await act("문자 확인하기");
    assert.match(await main(), /이내/);
    await page.evaluate(() => {
      Object.defineProperty(navigator, "clipboard", {
        value: {
          readText: async () => {
            throw Error();
          },
        },
        configurable: true,
      });
    });
    await act("지우기");
    await act("붙여넣기");
    assert.match(await main(), /길게/);
    await page.evaluate(() => {
      Object.defineProperty(navigator, "clipboard", {
        value: { readText: async () => "도서관 예약이 완료되었습니다." },
        configurable: true,
      });
    });
    await act("붙여넣기");
    assert.match(await inp.inputValue(), /도서관/);
    await act("문자 확인하기");
    assert.match(await main(), /안내 표현/);
    await act("다른 단서 직접 고르기");
    await act("연락처 변경");
    assert.match(await main(), /직접 선택/);
    await act("안내 표현");
    assert.doesNotMatch(await main(), /직접 선택/);
    await act("수정하기");
    await act("지우기");
    await act("긴급 도움");
    assert.deepEqual(
      await page.locator('a[href^="tel:"]').evaluateAll((a) => a.map((e) => e.getAttribute("href"))),
      ["tel:112", "tel:118"],
    );
    await page.keyboard.press("Escape");
    await act("자세히");
    await act("닫기");
    await act("앱 설치");
    await inp.press("End");
    await inp.press("Space");
    await act("문자 확인하기");
    assert.match(await main(), /연습 예시/);
    await act("이미 했어요");
    await act("다음 행동 보기");
    assert.equal(await page.locator('input[type=checkbox],a[href^="tel:"]').count(), 0);
    await act("주변에 도움을 요청할게요");
    await act("선택 마치기");
    assert.match(await main(), /다른 전화기/);
    assert.match(await main(), /연습 완료/);
    await act("새 문자 확인");
    await fill(
      "연습을 위한 가상 문장, 새 번호로 연락해 주세요. 앱 설치를 요청합니다. https://parcel.invalid 123456",
    );
    await act("문자 확인하기");
    assert.doesNotMatch(await main(), /123456|parcel\.invalid/);
    await act("연락처 변경");
    await act("이미 했어요");
    await act("다음 행동 보기");
    await page.goBack();
    await act("웹 주소 포함");
    await page.goForward();
    await act("도움을 받을게요");
    await act("선택 마치기");
    assert.match(await main(), /다른 전화기/);
    await act("새 문자 확인");
    assert.equal(await page.evaluate(() => localStorage.getItem("gn.decisions.v1")), null);
    await fill("완료 안내입니다. 거북이털 123456");
    await act("문자 확인하기");
    await act("아직 안 했어요");
    await act("다음 행동 보기");
    assert.match(await main(), /보호나라/);
    await act("지금은 보류할게요");
    await page.locator("input[type=checkbox]").check();
    await act("선택 마치기");
    await act("확인 기록");
    const rows = await page.evaluate(() => JSON.parse(localStorage.getItem("gn.decisions.v1")));
    assert.equal(rows.length, 1);
    assert.deepEqual(Object.keys(rows[0]).sort(), ["action", "day", "topic"]);
    assert(!JSON.stringify(rows).includes("거북이털"));
    await act("기록 모두 지우기");
    await act("취소");
    await act("기록 모두 지우기");
    await act("지우기");
    assert.match(await main(), /기록을 지웠어요/);
    await page.evaluate(() => localStorage.setItem("gn.decisions.v1", "not valid"));
    await act("문자 확인");
    await act("확인 기록");
    await act("기록 모두 지우기");
    await act("지우기");
    await act("연습하기");
    for (let i = 0; i < 4; i++) {
      await page.locator(".choices button").first().click();
      if (!i) {
        assert.match(await main(), /내 선택/);
        assert.equal(await page.locator(".revisit svg").count(), 0);
      }
      await act(i === 3 ? "연습 결과 보기" : "다음 문제");
    }
    assert.match(await main(), /4개 중 2개/);
    await act("다시 연습하기");
    await act("문자 확인");
    await fill("새 입력 테스트");
    await act("문자 확인하기");
    await page.goBack();
    assert.equal(await inp.inputValue(), "새 입력 테스트");
    await fill("변경");
    await page.goForward();
    assert.equal(await inp.inputValue(), "변경");
    await page.reload();
    assert.equal(await inp.inputValue(), "");
    assert(traffic.every(([m, u]) => m === "GET" && u.startsWith(base)));
    console.log(
      "PASS flow, local GET only, no outgoing requests, storage opt-in, delete, quiz and recovery",
    );
  }
  {
    await go();
    const overflow = [],
      tiny = new Set();
    let checks = 0;
    const scan = async (state) => {
      for (const w of [320, 360, 375, 390, 430, 495, 600, 768, 920, 960, 1024, 1280, 1440]) {
        await vp(w, 844);
        const [o, smalls] = await page.evaluate(() => {
          const smalls = [...document.querySelectorAll("button:not(:disabled),a:not(.skip),summary")]
            .filter((x) => x.offsetWidth > 0 && (x.offsetWidth < 44 || x.offsetHeight < 44))
            .map((x) => x.innerText.slice(0, 30) + x.offsetWidth + "/" + x.offsetHeight);
          return [document.documentElement.scrollWidth - innerWidth, smalls];
        });
        checks++;
        if (o > 0) overflow.push([state, w, o]);
        smalls.forEach((k) => tiny.add(k));
      }
    };
    await scan("home");
    await vp(320, 568);
    const direct = btn("문자 입력 없이 상황 고르기");
    const rect = await direct.boundingBox();
    assert(rect && rect.y + rect.height + 68 < 568);
    await direct.click();
    await scan("shortcut");
    await vp(390, 844);
    await shot("shortcut");
    await act("새 번호로 연락하래요");
    assert.match(await page.locator("main h1").innerText(), /답하지 마세요/);
    assert.match(await page.locator("main .sub").innerText(), /전에 저장/);
    assert.equal(await page.locator("main a[href]").count(), 0);
    await shot("safe-call");
    await scan("contactAction");
    await act("다른 상황 고르기");
    for (const option of [
      "돈을 보내 달래요",
      "인증번호나 신분증을 달래요",
      "앱을 깔거나 허용하래요",
      "문자 속 주소를 누르래요",
      "무슨 뜻인지 모르겠어요",
    ]) {
      await act(option);
      assert((await page.locator("main .sub").innerText()).includes("세요"));
      await act("다른 상황 고르기");
    }
    await act("문자 입력으로 돌아가기");
    await go("?study=1");
    await page.locator("#sms").fill("새 번호로 연락해 주세요.");
    await act("문자 확인하기");
    assert.match(await page.locator("main h1").innerText(), /답하지 마세요/);
    await act("긴급 도움");
    assert.equal(await page.locator("a:not(.skip)").count(), 0);
    await act("닫기");
    await act("아직 안 했어요");
    await act("다음 행동 보기");
    assert.equal(await page.locator("input[type=checkbox],a:not(.skip)").count(), 0);
    await go();
    await vp(390, 844);
    await vp(1440, 950);
    await shot("desktop");
    await vp(390, 844);
    await shot("mobile");
    await act("큰 글씨");
    await scan("zoom");
    await vp(360, 830);
    await shot("larger", true);
    await act("큰 글씨");
    await vp(390, 844);
    await act("택배 안내");
    await act("문자 확인하기");
    await shot("check", true);
    await shot("check-fold");
    await scan("review");
    await act("아직 안 했어요");
    await act("다음 행동 보기");
    await scan("next");
    await vp(390, 844);
    await shot("next");
    await act("따로 확인할게요");
    await act("선택 마치기");
    await shot("done");
    await act("새 문자 확인");
    await act("연습하기");
    await scan("quiz");
    await vp(390, 844);
    await shot("practice");
    await page.locator(".choices button").first().click();
    await shot("feedback");
    await act("확인 기록");
    await scan("history");
    await act("문자 확인");
    await vp(390, 844);
    await page.emulateMedia({ colorScheme: "dark" });
    await shot("night");
    await page.emulateMedia({ colorScheme: "light" });
    await page.addStyleTag({ content: "html{font-size:200% !important}" });
    await scan("scale");
    await vp(320, 690);
    await shot("x2");
    await act("번호 변경");
    await act("문자 확인하기");
    await scan("x2check");
    console.log(
      "Total width checks",
      checks,
      "Overflow",
      overflow,
      "small",
      Array.from(tiny).slice(0, 10),
    );
    if (overflow.length || tiny.size) process.exitCode = 1;
  }
  if (process.argv.includes("--photos")) {
    await go();
    const sentences = [
      "도서관 예약이 완료되었습니다.",
      "가상 문자입니다. 새 번호로 연락해 주세요.",
      "연습용 앱 설치를 요청합니다.",
      "택배 안내 https://parcel.invalid",
    ];
    const variants = [
      [42, "#fff", "#101515"],
      [24, "#ffec76", "#1e2225"],
      [20, "#22262b", "#fdfdfd"],
    ];
    const normalize = (s) => s.normalize("NFC").replace(/\s/g, "");
    const results = [];
    const choose = page.locator("input[type=file]");
    for (const sentence of sentences)
      for (const [size, bg, fg] of variants) {
        const encoded = await page.evaluate(
          ([str, size, bg, fg]) => {
            let c = document.createElement("canvas"),
              ctx = c.getContext("2d");
            ctx.font = "500 " + size + "px GN";
            c.width = Math.ceil(ctx.measureText(str).width + 2 * size);
            c.height = 3 * size;
            ctx.font = "500 " + size + "px GN";
            ctx.fillStyle = bg;
            ctx.fillRect(0, 0, c.width, c.height);
            ctx.fillStyle = fg;
            ctx.fillText(str, size, 1.85 * size);
            return c.toDataURL().split(",")[1];
          },
          [sentence, size, bg, fg],
        );
        if (await page.locator("#sms").inputValue()) await act("지우기");
        await choose.setInputFiles({
          name: "synthetic.png",
          mimeType: "image/png",
          buffer: Buffer.from(encoded, "base64"),
        });
        await page.waitForSelector("#input-help [role=status], #input-help [role=alert]", {
          timeout: 30000,
        });
        const read = await page.locator("#sms").inputValue();
        results.push({ sentence, size, bg, fg, read, exact: normalize(sentence) === normalize(read) });
      }
    if (folder) writeFileSync(folder + "/ocr-check.json", JSON.stringify(results, null, 2) + "\n");
    console.log(
      results.length,
      results.filter((x) => x.exact).length,
      results.filter((x) => !x.exact).map(({ size, read }) => ({ size, read })),
    );

    await go();
  }
  const input = page.locator("#sms"),
    file = page.locator("input[type=file]");
  await go();
  const png = await page.evaluate(() => {
    const c = document.createElement("canvas");
    c.width = 940;
    c.height = 170;
    let b = c.getContext("2d");
    b.fillStyle = "white";
    b.fillRect(0, 0, 940, 170);
    b.fillStyle = "black";
    b.font = "500 52px GN";
    b.fillText("도서관 예약이 완료되었습니다.", 50, 105);
    return c.toDataURL().split(",")[1];
  });
  const img = { name: "sample.png", mimeType: "image/png", buffer: Buffer.from(png, "base64") };
  await file.setInputFiles({ ...img, buffer: Buffer.from("not a png") });
  await page.waitForSelector("[role=alert]");
  await input.fill("수정 전");
  await file.setInputFiles(img);
  await act("취소");
  assert.equal(await input.inputValue(), "수정 전");
  await file.setInputFiles(img);
  await page.waitForSelector("[role=status], [role=alert]", { timeout: 60000 });
  console.log(
    "recognition:",
    await input.inputValue(),
    await page.locator("#input-help").innerText(),
    traffic.length,
  );
  assert.match((await input.inputValue()).replace(/\s/g, ""), /도서관예약이완료되었습니다/);
  const photoPreview = page.locator(".previewCrop img");
  await photoPreview.evaluate((x) => x.decode());
  const previewSource = await photoPreview.getAttribute("src");
  assert.match(previewSource, /^blob:/);
  await act("사진 확대");
  assert.equal(await photoPreview.getAttribute("class"), "double");
  await input.fill("도서관 예약이 완료되었습니다.");
  assert.equal(await photoPreview.count(), 1);
  await act("사진 닫기");
  assert.equal(await photoPreview.count(), 0);
  await act("문자 확인하기");
  assert.match(await page.locator(".chips").innerText(), /안내 표현/);
  assert(traffic.every(([m, u]) => m === "GET" && u.startsWith(base)));

  await page.context().setOffline(true);
  await page.reload();
  await page.waitForSelector("#sms");
  await file.setInputFiles(img);
  await page.waitForSelector("[role=status], [role=alert]", { timeout: 60000 });
  assert.match((await input.inputValue()).replace(/\s/g, ""), /도서관예약이완료되었습니다/);
  await act("문자 확인하기");
  assert.match(await page.locator(".chips").innerText(), /안내 표현/);
  await act("연습하기");
  await page.locator(".choices button").first().click();
  await page.context().setOffline(false);
  console.log("offline OCR / review / practice passed");
  const entries = await page.evaluate(async () =>
    (
      await Promise.all(
        (await caches.keys())
          .filter((k) => k.startsWith("gyeotnun-reader-"))
          .map(async (key) => (await (await caches.open(key)).keys()).map((r) => r.url)),
      )
    ).flat(),
  );
  assert(
    entries.length >= 12 &&
      entries.every((u) => u.startsWith(base) && !u.includes("?") && !u.includes("team-main")),
  );
  assert(
    entries.some((u) => u.endsWith("/ocr/korean-v5.onnx")),
    "한국어 인식기 캐시 누락",
  );
  assert(!entries.some((u) => u.endsWith("/ocr/worker.min.js")), "기본 시험에서 예비 도구로 전환됨");
  // Offline replay of published, anonymized test cases. No SMS is sent or phone call made.
  await go();
  await vp(360, 740);
  await page.context().setOffline(true);
  const cases = JSON.parse(readFileSync(new URL("../eval/closed.json", import.meta.url)));
  const images = JSON.parse(readFileSync(new URL("../eval/closed-img-replay.json", import.meta.url)));
  for (const [i, row] of cases.entries()) {
    assert.equal(row.id, images.results[i].id);
    for (const input of [row.text, images.results[i].read]) {
      await page.locator("#sms").fill(input);
      await act("문자 확인하기");
      const title = await page.locator("main h1").innerText();
      if (row.expected.includes("contact")) {
        assert.match(title, /답하지 마세요/);
        assert.match(await page.locator("main .sub").innerText(), /전에 저장한 번호/);
      } else assert.doesNotMatch(title, /새 번호나 대화방/);
      assert.doesNotMatch(title, /안전합니다|사기입니다/);
      assert.equal(await page.locator('main a[href^="tel:"]').count(), 0);
      await act("수정하기");
    }
  }
  console.log("offline UI actions", cases.length, "texts + OCR transcripts");
  await page.context().setOffline(false);
  await go("evidence.html");
  await vp(360, 790);
  const count = await page.locator("details").count();
  assert(count > 0);
  await page.locator("summary").first().click();
  await shot("evidence");
  assert(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
  const failed = await page.locator(".bad").count();
  await page.locator("#miss").check();
  assert.equal(await page.locator("details:visible").count(), failed);
  await go("study.html");
  assert.equal(await page.locator('a[href^="tel:"]').count(), 0);
  await go("showcase.html");
  for (const label of ["입력", "단서", "행동", "연습", "확인 전화"]) {
    await act(label);
    await page.locator("#preview").evaluate((img) => img.decode());
    assert.equal(await btn(label).getAttribute("aria-pressed"), "true");
  }
  await act("입력");
  await vp(1440, 950);
  await shot("showcase");
  await vp(390, 844);
  await shot("showcase-mobile", true);
  assert(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
  await go("?legacy=1");
  await page.locator(".portfolio-demo-home").waitFor();
  assert.equal(await page.locator("[rel=manifest]").count(), 0);
  assert(traffic.every(([m, u]) => m === "GET" && u.startsWith(base)));
  console.log("Legacy OK, cache files", entries.length);
  await page.locator(".portfolio-demo-primary").click();
  await page.locator(".portfolio-demo-home").waitFor({ state: "hidden" });
  await go("?legacy=1");
  await page.locator(".portfolio-demo-secondary").click();
  await page.locator(".portfolio-demo-home").waitFor({ state: "hidden" });
  await page.goto(base + "watch.html");
  const video = page.locator("video");
  await video.evaluate((v) => {
    v.muted = true;
    return v.play();
  });
  await page.waitForFunction(() => document.querySelector("video").currentTime > 0.1);
  const metadata = await video.evaluate((v) => {
    v.pause();
    return [v.duration, v.textTracks[0]?.cues?.length];
  });
  console.log("Legacy media duration, captions", metadata);
  assert(metadata[0] > 40 && metadata[1] > 0);
  assert(traffic.every(([m, u]) => m === "GET" && u.startsWith(base)));
  assert.deepEqual(errors, []);
} finally {
  await browser?.close();
  server?.kill();
}
