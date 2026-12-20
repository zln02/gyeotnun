import { readFileSync } from "node:fs";
import { createHash } from "node:crypto";
import { assess } from "../src/signals.js";
const file = (name) => readFileSync(new URL(name, import.meta.url));
const sample = process.argv.includes("--application")
  ? "application"
  : process.argv.includes("--holdout")
    ? "holdout"
    : "cases";
const data = file(sample + ".json");
const hash = (bytes) => createHash("sha256").update(bytes).digest("hex");
if (
  hash(data) !==
  String(file(sample + ".sha256"))
    .trim()
    .split(/\s/)[0]
)
  throw Error("자료 변경. 먼저 기준을 동결하세요.");
const inputs = JSON.parse(data);
const out = {
  dataset: hash(data),
  implementation: hash(file("../src/signals.js")),
  total: inputs.length,
  confusion: {},
  contexts: 0,
  sets: 0,
  errors: [],
  routine: { n: 0, falseAction: 0 },
  signals: {},
  missed: [],
};
for (const { id, text, expected, context } of inputs) {
  if (context === "routine") out.routine.n++;
  let result;
  try {
    result = assess(text);
  } catch {
    out.errors.push(id);
    continue;
  }
  const row = (out.confusion[context] ??= { request: 0, routine: 0, unclear: 0 });
  row[result.context]++;
  if (context === result.context) out.contexts++;
  if (context === "routine" && result.context === "request") out.routine.falseAction++;
  let correct = true;
  for (const kind of new Set([...expected, ...result.signals])) {
    const s = (out.signals[kind] ??= { tp: 0, fp: 0, fn: 0 });
    if (!expected.includes(kind)) {
      s.fp++;
      correct = false;
    } else if (!result.signals.includes(kind)) {
      s.fn++;
      correct = false;
    } else s.tp++;
  }
  if (correct) out.sets++;
  if (!correct || context !== result.context)
    out.missed.push({ id, context, expected, observed: result.context, signals: result.signals });
}
console.log(JSON.stringify(out, null, 2));
if (out.errors.length) process.exitCode = 1;
