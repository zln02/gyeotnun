// No DOM, storage, network, clock, raw message or sender in the return value.
import { assess, validInput, MAX } from "./signals.js";

const paths = {
  contact: [
    "새 번호나 대화방에 답하지 마세요",
    "연락처에서 전에 저장한 번호를 찾아 전화하세요. 연결이 안 되면 다른 가족에게 먼저 확인하세요.",
  ],
  secret: [
    "인증번호를 알려 주지 마세요",
    "비밀번호나 신분증도 보내지 마세요. 평소 쓰던 공식 앱이나 대표번호로 확인하세요.",
  ],
  app: [
    "설치나 허용을 멈추세요",
    "다른 사람이 휴대폰을 조작하지 못하게 하세요. 이미 허용했다면 다른 전화기로 도움을 요청하세요.",
  ],
  money: ["돈을 보내지 마세요", "문자 속 번호를 쓰지 말고 전에 저장해 둔 번호로 직접 전화하세요."],
  link: ["문자 속 주소를 누르지 마세요", "평소 쓰던 공식 앱을 직접 열어 같은 안내가 있는지 확인하세요."],
  urgent: [
    "서두르지 말고 잠시 멈추세요",
    "평소 알고 있던 대표번호로 전화해 정말 오늘까지 해야 하는지 물어보세요.",
  ],
  routine: [
    "신청한 내용과 맞는지 보세요",
    "예약증이나 평소 쓰던 앱과 비교하세요. 안내처럼 보여도 보낸 사람은 확인되지 않았어요.",
  ],
  request: [
    "지금은 답장을 미루세요",
    "문자 속 번호를 쓰지 말고, 평소 알고 있던 연락처로 직접 확인하세요.",
  ],
  unclear: [
    "보낸 사람을 확인할 수 없어요",
    "답장을 미루고 전에 저장한 연락처로 물어보세요. 새 번호를 알려 왔다면 그 번호는 쓰지 마세요.",
  ],
  yes: [
    "추가로 보내지 마세요",
    "돈을 보냈거나 피해가 의심되면 즉시 경찰 112에 신고하세요. 의심스러운 앱을 설치했다면 다른 전화기를 쓰세요.",
  ],
  unsure: [
    "상대와 연락을 잠시 멈추세요",
    "돈이나 정보를 더 보내지 마세요. 의심스러운 앱을 설치했을 수 있다면 다른 전화기로 도움을 요청하세요.",
  ],
};
export function adviceFor(topic, stage = "no") {
  if (!Object.hasOwn(paths, topic) || !["no", "yes", "unsure"].includes(stage))
    throw new RangeError("지원하지 않는 선택입니다.");
  const action = stage === "no" ? topic : stage;
  const [title, step] = paths[action];
  return {
    action,
    title,
    step,
    ...(action === "contact" ? { ask: "방금 새 연락처를 알려 준 거 맞아?" } : {}),
  };
}
export function inspectMessage(text) {
  if (typeof text !== "string" || text.length > MAX || validInput(text))
    return { version: 1, error: "invalid_input" };
  const cues = assess(text);
  return { version: 1, ...cues, advice: adviceFor(cues.topic) };
}
