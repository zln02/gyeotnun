import { test } from "node:test";
import assert from "node:assert/strict";
import { ctc, locateLines } from "./lines.mjs";
test("글자가 이어지거나 신뢰가 낮은 경우를 분리한다", () => {
  const dict = ["", "가", "요"];
  assert.deepEqual(ctc([0.01, 0.99, 0, 0.01, 0.99, 0, 1, 0, 0, 0.01, 0.99, 0], dict), {
    text: "가가",
    unsure: false,
  });
  assert.deepEqual(ctc([0.2, 0, 0.7], dict), { text: "요", unsure: true });
});
for (const dark of [false, true])
  test("짧은 마지막 줄을 보존하고 확인 대상으로 남긴다 / dark=" + dark, () => {
    const width = 110,
      height = 62,
      data = new Uint8ClampedArray(4 * width * height).fill(dark ? 0 : 255);
    for (const [top, len] of [
      [5, 45],
      [32, 16],
    ])
      for (let y = top; y < top + 16; y++)
        for (let x = 7; x < len + 7; x++)
          data.fill(dark ? 255 : 0, 4 * (y * width + x), 4 * (y * width + x + 1));
    const lines = locateLines({ width, height, data });
    assert.deepEqual(
      lines.map((l) => [l.short, l.dark]),
      [
        [false, dark],
        [true, dark],
      ],
    );
  });
