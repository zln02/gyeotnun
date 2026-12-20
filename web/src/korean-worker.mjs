// Korean/English PP-OCRv5 recognizer. Run in a dedicated worker with no persistent input or result.
import * as ort from "./ort.wasm.min.mjs";
import { locateLines, ctc } from "./lines.mjs";
ort.env.wasm.wasmPaths = new URL("./", self.location.href).href;
ort.env.wasm.numThreads = 1;
ort.env.wasm.proxy = false;
ort.env.logLevel = "error";
function output(progress) {
  self.postMessage({ progress });
}

function inputTensor(source, line) {
  const { x, y, w, h, dark } = line;
  const H = 48,
    pad = 5;
  const W = Math.ceil((w * (H - pad * 2)) / h + pad * 2);
  if (W > 1900 || W < 16) throw Error("crop");
  const canvas = new OffscreenCanvas(W, H);
  const ctx = canvas.getContext("2d", { alpha: false });
  ctx.imageSmoothingQuality = "high";
  ctx.fillStyle = dark ? "black" : "white";
  ctx.fillRect(0, 0, W, H);
  ctx.drawImage(source, x, y, w, h, pad, pad, W - 2 * pad, H - 2 * pad);
  const bytes = ctx.getImageData(0, 0, W, H).data;
  const width = Math.max(96, Math.ceil(W / 8) * 8);
  const arr = new Float32Array(3 * width * H);
  for (let row = 0; row < H; row++)
    for (let col = 0; col < W; col++) {
      const j = row * width + col,
        i = (row * W + col) * 4;
      for (let c = 0; c < 3; c++)
        arr[c * width * H + j] = (dark ? 1 : -1) * (1 - bytes[i + 2 - c] / 127.5);
    }
  return new ort.Tensor("float32", arr, [1, 3, H, width]);
}
async function scan(bytes) {
  const bmp = await createImageBitmap(new Blob([bytes], { type: "image/png" }));
  const canvas = new OffscreenCanvas(bmp.width, bmp.height);
  const ctx = canvas.getContext("2d", { willReadFrequently: true });
  ctx.drawImage(bmp, 0, 0);
  bmp.close();
  const block = ctx.getImageData(0, 0, canvas.width, canvas.height);
  const boxes = locateLines(block);
  if (!boxes.length || boxes.length > 36) throw Error("layout");
  output(0.16);
  const [model, dict] = await Promise.all(
    ["korean-v5.onnx", "korean-v5.txt"].map(async (name) => {
      const res = await fetch(new URL(name, self.location.href), {
        credentials: "omit",
        redirect: "error",
      });
      if (!res.ok) throw Error("assets");
      return name.endsWith("txt") ? res.text() : new Uint8Array(await res.arrayBuffer());
    }),
  );
  output(0.39);
  const tokens = ["", ...dict.trimEnd().split(/\r?\n/), " "];
  const session = await ort.InferenceSession.create(model, {
    executionProviders: ["wasm"],
    graphOptimizationLevel: "all",
  });
  try {
    const shape = session.inputMetadata[0].shape;
    if (shape[2] !== 48 || session.outputMetadata[0].shape[2] !== tokens.length) throw Error("shape");
    let rows = [],
      uncertain = false;
    for (const box of boxes) {
      const tensor = inputTensor(canvas, box);
      const res = (await session.run({ [session.inputNames[0]]: tensor }))[session.outputNames[0]];
      const { text, unsure } = ctc(res.data, tokens);
      tensor.dispose();
      res.dispose();
      if (!text || unsure || box.short) uncertain = true;
      rows.push(text);
      output(0.5 + (0.48 * rows.length) / boxes.length);
    }
    const text = rows.join("\n").trim();
    if (!text) throw Error("empty");
    return { text, uncertain };
  } finally {
    await session.release();
  }
}
self.onmessage = async ({ data }) => {
  try {
    self.postMessage(await scan(data));
  } catch {
    self.postMessage({ failed: true });
  }
};
