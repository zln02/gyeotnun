import { topics, actions } from "./guidance.js";
const KEY = "gn.decisions.v1";
export function records() {
  try {
    const value = JSON.parse(localStorage.getItem(KEY) || "[]");
    if (!Array.isArray(value)) return null;
    const cleaned = value
      .filter(
        (r) =>
          r &&
          Number.isSafeInteger(r.day) &&
          r.day > 0 &&
          r.day < 4000000 &&
          Object.hasOwn(actions, r.action) &&
          Object.hasOwn(topics, r.topic) &&
          typeof r.topic === "string" &&
          typeof r.action === "string",
      )
      .slice(0, 20)
      .map(({ day, action, topic }) => ({ day, action, topic }));
    return value.length !== cleaned.length ? null : cleaned;
  } catch {
    return null;
  }
}
export function remember(action, topic) {
  const recent = records();
  if (
    !recent ||
    typeof action !== "string" ||
    typeof topic !== "string" ||
    !Object.hasOwn(actions, action) ||
    !Object.hasOwn(topics, topic)
  )
    return false;
  const now = new Date();
  const day = Date.UTC(now.getFullYear(), now.getMonth(), now.getDate()) / 86400000;
  try {
    localStorage.setItem(KEY, JSON.stringify([{ day, action, topic }, ...recent].slice(0, 20)));
    return true;
  } catch {
    return false;
  }
}
export function clearRecords() {
  try {
    localStorage.removeItem(KEY);
    return true;
  } catch {
    return false;
  }
}
