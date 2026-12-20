import { createHash } from "node:crypto";
import { readFile } from "node:fs/promises";
// Copy only local, pinned runtime files. Never download code or models during a build.
import { createRequire } from "node:module";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { copyFile, mkdir, stat, writeFile } from "node:fs/promises";

const require = createRequire(import.meta.url);
const dist = fileURLToPath(new URL("../public/ocr/", import.meta.url));
const licenses = join(dist, "licenses");
const tesseract = require.resolve("tesseract.js/package.json");
const fromWorker = createRequire(tesseract);

function pinned(pkg, version, resolve = require) {
  const path = resolve.resolve(pkg + "/package.json");
  if (resolve(path).version !== version) {
    throw new Error(pkg + " 버전이 변경됐습니다. 자산 경로와 워커 메시지 호환성을 먼저 확인하세요.");
  }
  return dirname(path);
}

const jsRoot = pinned("tesseract.js", "7.0.0");
const core = pinned("tesseract.js-core", "7.0.0", fromWorker);
const langs = ["kor", "eng"].map((code) => ({
  code,
  path: pinned("@tesseract.js-data/" + code, "1.0.0"),
}));

await mkdir(licenses, { recursive: true });
const worker = join(jsRoot, "dist", "worker.min.js");
await copyFile(worker, join(dist, "worker.min.js"));
await copyFile(worker + ".LICENSE.txt", join(dist, "worker.min.js.LICENSE.txt"));
await copyFile(join(jsRoot, "LICENSE.md"), join(licenses, "tesseract.js.txt"));
await copyFile(join(core, "LICENSE"), join(licenses, "tesseract.js-core.txt"));

// Tesseract.js 7 selects exactly one of these embedded WASM builds at runtime.
const sizes = [];
for (const arch of ["", "simd-", "relaxedsimd-"]) {
  const name = "tesseract-core-" + arch + "lstm.wasm.js";
  await copyFile(join(core, name), join(dist, name));
  sizes.push((await stat(join(dist, name))).size);
}

let required = (await stat(worker)).size;
for (const { code, path } of langs) {
  const name = code + ".traineddata.gz";
  await copyFile(join(path, "4.0.0_best_int", name), join(dist, name));
  required += (await stat(join(dist, name))).size;
}

const notices = [
  "Gyeotnun OCR · Tesseract.js v7",
  "tesseract.js 7.0.0 · Apache-2.0 · https://github.com/naptha/tesseract.js",
  "tesseract.js-core 7.0.0 · Apache-2.0 · https://github.com/naptha/tesseract.js-core",
  "kor + eng traineddata 4.0.0_best_int · https://github.com/naptha/tessdata · Apache-2.0",
  "@tesseract.js-data/{kor,eng} 1.0.0 · npm metadata MIT · only the compressed data are copied.",
  "See licenses/tesseract.js-core.txt for Apache-2.0 and worker.min.js.LICENSE.txt for bundle notices.",
  "buffer · https://github.com/feross/buffer/blob/master/LICENSE",
  "base64-js · https://github.com/beatgammit/base64-js/blob/master/LICENSE",
  "ieee754 · https://github.com/feross/ieee754/blob/master/LICENSE",
];
for (const [pkg, license] of [
  ["regenerator-runtime", "LICENSE"],
  ["wasm-feature-detect", "LICENSE"],
  ["idb-keyval", "LICENCE"],
  ["bmp-js", "LICENSE"],
  ["is-url", "LICENSE-MIT"],
  ["zlibjs", "LICENSE"],
]) {
  const root = dirname(fromWorker.resolve(pkg + "/package.json"));
  const file = pkg + ".txt";
  await copyFile(join(root, license), join(licenses, file));
  notices.push(pkg + " · licenses/" + file);
}
await writeFile(join(dist, "NOTICE.txt"), notices.join("\n") + "\n");
console.log(
  "보조 인식기 · 필요할 때 최대 " +
    ((required + Math.max(...sizes)) / 1e6).toFixed(2) +
    " MB (HTTP 압축 전)",
);

const ort = join(hereDir(), "node_modules/onnxruntime-web");
function hereDir() {
  return fileURLToPath(new URL("../", import.meta.url));
}
const resources = {
  "korean-v5.onnx": "322f140154c820fcb83c3d24cfe42c9ec70dd1a1834163306a7338136e4f1eaa",
  "korean-v5.txt": "a88071c68c01707489baa79ebe0405b7beb5cca229f4fc94cc3ef992328802d7",
};
let size = 0;
for (const [file, digest] of Object.entries(resources)) {
  const src = join(hereDir(), "models", file);
  const buf = await readFile(src);
  if (createHash("sha256").update(buf).digest("hex") !== digest) throw Error("한국어 인식 파일 불일치");
  await copyFile(src, join(dist, file));
  size += buf.length;
}
for (const file of ["korean-worker.mjs", "lines.mjs"])
  await copyFile(join(hereDir(), "src", file), join(dist, file));
for (const file of ["ort.wasm.min.mjs", "ort-wasm-simd-threaded.mjs", "ort-wasm-simd-threaded.wasm"]) {
  const src = join(ort, "dist", file);
  await copyFile(src, join(dist, file));
  size += (await stat(src)).size;
}
for (const name of ["paddleocr-license.txt", "onnxruntime-license.txt"])
  await copyFile(join(hereDir(), "models", name), join(licenses, name));
notices.push(
  "PaddleOCR Korean PP-OCRv5 mobile · PaddlePaddle Authors · Apache-2.0 · https://huggingface.co/monkt/paddleocr-onnx/tree/7b02d0a30a07ba2b92ad1ff5a8941ae2c633de65/languages/korean",
  "ONNX Runtime Web · Microsoft · MIT · https://github.com/microsoft/onnxruntime",
);
await writeFile(join(dist, "NOTICE.txt"), notices.join("\n") + "\n");
console.log("한글 인식 도구 " + (size / 1e6).toFixed(2) + " MB (HTTP 압축 전)");
