// Browser-only OCR. No upload, object URL, persistent result or remote fallback.
const MAX_BYTES = 8 * 1024 * 1024;
const MAX_PIXELS = 24_000_000;
const MAX_EDGE = 12_000;
const TYPES = ["image/png", "image/jpeg", "image/webp"];
const BAD_FILE = "PNG, JPG 또는 WebP 사진 한 장을 선택해 주세요.";
const UNREADABLE = "사진을 열 수 없어요. 문자 부분만 다시 캡처해 주세요.";
const MODEL_ERROR = "글자 읽기 도구를 준비하지 못했어요. 연결을 확인하거나 직접 입력해 주세요.";
const OCR_ERROR = "글자를 읽지 못했어요. 문자 부분만 크게 잘라 다시 시도하거나 직접 입력해 주세요.";
class PhotoError extends Error {}

function cancelled() {
  return new DOMException("사진 읽기를 취소했어요.", "AbortError");
}

// Reject oversized images before browser decoding, including JPEGs with EXIF.
function dimensions(data, type) {
  const view = new DataView(data);
  const string = (start, length) => String.fromCharCode(...new Uint8Array(data, start, length));
  if (type === "image/png" && string(0, 8) === "\x89PNG\r\n\x1a\n" && string(12, 4) === "IHDR") {
    return [view.getUint32(16), view.getUint32(20)];
  }
  if (type === "image/jpeg" && view.getUint16(0) === 0xffd8) {
    let i = 2;
    while (i + 8 < data.byteLength && view.getUint8(i) === 0xff) {
      while (i < data.byteLength && view.getUint8(i) === 0xff) i++;
      if (i + 8 > data.byteLength) break;
      const marker = view.getUint8(i++);
      const size = view.getUint16(i);
      if (size < 2 || i + size > data.byteLength || marker === 0xda || marker === 0xd9) break;
      if ([0xc0, 0xc1, 0xc2].includes(marker) && size >= 8) {
        return [view.getUint16(i + 5), view.getUint16(i + 3)];
      }
      i += size;
    }
  }
  if (type === "image/webp" && string(0, 4) === "RIFF" && string(8, 4) === "WEBP") {
    const variant = string(12, 4);
    if (variant === "VP8X" && !(view.getUint8(20) & 2)) {
      const size = (i) => 1 + view.getUint16(i, true) + (view.getUint8(i + 2) << 16);
      return [size(24), size(27)];
    }
    if (variant === "VP8 " && string(23, 3) === "\x9d\x01\x2a") {
      return [view.getUint16(26, true) & 0x3fff, view.getUint16(28, true) & 0x3fff];
    }
    if (variant === "VP8L" && view.getUint8(20) === 0x2f) {
      const bits = view.getUint32(21, true);
      return [1 + (bits & 0x3fff), 1 + ((bits >>> 14) & 0x3fff)];
    }
  }
  throw new PhotoError(BAD_FILE);
}

function checkSize(width, height) {
  if (!width || !height) throw new PhotoError(UNREADABLE);
  if (width * height > MAX_PIXELS || Math.max(width, height) > MAX_EDGE) {
    throw new PhotoError("사진 해상도가 너무 커요. 문자 부분만 잘라 다시 선택해 주세요.");
  }
}

// Decode in the browser, discard EXIF, flatten transparency and cap the canvas.
async function pixels(file, check, onPreview) {
  const bytes = await file.arrayBuffer();
  check();
  checkSize(...dimensions(bytes, file.type));
  const image = await createImageBitmap(file);
  const canvas = document.createElement("canvas");
  try {
    check();
    const { width, height } = image;
    checkSize(width, height);
    const scale = Math.min(
      Math.max(width, height) <= 1200 ? 2 : 1,
      2600 / Math.max(width, height),
      Math.sqrt(4_000_000 / (width * height)),
    );
    canvas.width = Math.max(1, Math.round(width * scale));
    canvas.height = Math.max(1, Math.round(height * scale));
    const context = canvas.getContext("2d", { alpha: false });
    context.fillStyle = "#fff";
    context.fillRect(0, 0, canvas.width, canvas.height);
    context.imageSmoothingEnabled = true;
    context.imageSmoothingQuality = "high";
    context.drawImage(image, 0, 0, canvas.width, canvas.height);
    const png = await new Promise((resolve) => canvas.toBlob(resolve, "image/png"));
    check();
    if (onPreview) onPreview(png);
    return new Uint8Array(await png.arrayBuffer());
  } finally {
    image.close();
    canvas.width = canvas.height = 0;
  }
}

// Own the actual Worker from its first tick. Tesseract.js 7.0.0 createWorker()
// resolves only *after* model initialization, too late to abort downloads.
function recognize(worker, root, image, progress) {
  const langs = "kor+eng";
  const tasks = [
    ["load", { options: { corePath: root, lstmOnly: true, logging: false } }, 0.1],
    [
      "loadLanguage",
      {
        langs,
        options: {
          langPath: root,
          gzip: true,
          lstmOnly: true,
          cacheMethod: "none",
        },
      },
      0.21,
    ],
    ["initialize", { langs, oem: 1, config: {} }, 0.39],
    ["recognize", { image, options: {}, output: { text: true } }, 0.47],
  ];
  return new Promise((resolve, reject) => {
    let step = 0;
    const fail = () => reject(new PhotoError(step < 3 ? MODEL_ERROR : OCR_ERROR));
    const next = () => {
      const [action, payload, start] = tasks[step];
      try {
        progress(start);
        worker.postMessage(
          { jobId: action, workerId: "local", action, payload },
          action === "recognize" ? [image.buffer] : [],
        );
      } catch {
        fail();
      }
    };
    worker.onerror = fail;
    worker.onmessageerror = fail;
    worker.onmessage = ({ data: { jobId, data, status } }) => {
      const [action, , start] = tasks[step];
      if (jobId !== action) return;
      if (status === "progress") {
        const end = tasks[step + 1]?.[2] ?? 0.99;
        if (Number.isFinite(data?.progress))
          progress(start + (end - start) * Math.min(data.progress, 1));
      } else if (status === "resolve") {
        if (action === "recognize") {
          const text = data?.text?.trim();
          if (!text) return fail();
          resolve(text);
        } else {
          step++;
          next();
        }
      } else {
        fail();
      }
    };
    next();
  });
}

function readLines(worker, image, progress) {
  return new Promise((resolve, reject) => {
    worker.onerror = worker.onmessageerror = () => reject(new PhotoError(MODEL_ERROR));
    worker.onmessage = ({ data }) => {
      if (data.failed) reject(new PhotoError(OCR_ERROR));
      else if (data.text) resolve(data);
      else if (Number.isFinite(data.progress)) progress(data.progress);
    };
    worker.postMessage(image);
  });
}

export async function readPhoto(file, { signal, onProgress, onPreview, onDetails } = {}) {
  if (signal?.aborted) throw cancelled();
  if (!(file instanceof Blob) || !TYPES.includes(file.type) || file.size < 24) {
    throw new Error(BAD_FILE);
  }
  if (file.size > MAX_BYTES) throw new Error("사진이 너무 커요. 8MB 이하로 잘라 주세요.");
  if (
    typeof Worker === "undefined" ||
    typeof createImageBitmap === "undefined" ||
    typeof WebAssembly === "undefined"
  ) {
    throw new Error("이 브라우저에서는 사진을 읽기 어려워요. 문자를 직접 입력해 주세요.");
  }
  const base = new URL(import.meta.env?.BASE_URL || "/", location.origin);
  if (base.origin !== location.origin || !["https:", "http:"].includes(base.protocol)) {
    throw new Error(MODEL_ERROR);
  }
  const root = new URL("ocr", base).href;
  let worker, timer, abort;
  let previous = -1;
  let stopped = false;
  const check = () => {
    if (stopped || signal?.aborted) throw cancelled();
  };
  const progress = (value) => {
    if (!stopped && value > previous) {
      previous = Math.min(1, value);
      onProgress?.(previous);
    }
  };
  progress(0);
  check();
  const interrupt = new Promise((_, reject) => {
    abort = () => reject(cancelled());
    signal?.addEventListener("abort", abort, { once: true });
    timer = setTimeout(
      () => reject(new PhotoError("사진을 읽는 데 너무 오래 걸려요. 직접 입력해 주세요.")),
      90_000,
    );
  });
  try {
    const image = await Promise.race([pixels(file, check, onPreview), interrupt]);
    check();
    if (typeof OffscreenCanvas === "function" && typeof WebAssembly.validate === "function") {
      try {
        try {
          worker = new Worker(root + "/korean-worker.mjs", { type: "module" });
        } catch {
          throw new PhotoError(MODEL_ERROR);
        }
        const result = await Promise.race([readLines(worker, image, progress), interrupt]);
        check();
        onDetails?.({ engine: "korean", uncertain: result.uncertain });
        progress(1);
        return result.text;
      } catch (e) {
        check();
        if (!(e instanceof PhotoError) || ![OCR_ERROR, MODEL_ERROR].includes(e.message)) throw e;
        worker?.terminate();
        worker = null;
      }
    }
    try {
      worker = new Worker(root + "/worker.min.js");
    } catch {
      throw new PhotoError(MODEL_ERROR);
    }
    const text = await Promise.race([recognize(worker, root, image, progress), interrupt]);
    check();
    progress(1);
    onDetails?.({ engine: "standard", uncertain: true });
    return text;
  } catch (error) {
    if (signal?.aborted) throw cancelled();
    if (error instanceof PhotoError) throw error;
    throw new Error(UNREADABLE);
  } finally {
    stopped = true;
    clearTimeout(timer);
    signal?.removeEventListener("abort", abort);
    if (worker) {
      worker.onmessage = worker.onerror = worker.onmessageerror = null;
      worker.terminate();
    }
  }
}
