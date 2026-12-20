const frames = [
  ["home", "받은 글을 붙여넣거나 사진에서 읽는 첫 화면", document.querySelector("#caption").textContent],
  [
    "check",
    "주소를 가리고 주의할 표현을 강조한 화면",
    "문자 속 웹 주소를 바로 누르지 않도록 가렸어요. 택배 안내는 평소 쓰던 공식 앱에서 확인하도록 안내해요.",
  ],
  [
    "next",
    "다음 행동을 직접 고르는 화면",
    "이미 돈이나 정보를 보냈는지 먼저 물어봐요. 답변에 따라 공식 경로를 찾거나 도움을 요청할 수 있어요.",
  ],
  [
    "quiz",
    "가상 문자 연습에서 내 선택과 권장 행동을 비교하는 화면",
    "가상 문자로 연습하고, 내 선택과 권장 행동이 달랐다면 이유를 바로 확인할 수 있어요.",
  ],
  [
    "call",
    "이전 연락처로 확인하는 방법과 통화 문장",
    "‘새 번호로 연락하래요’를 고르면 전에 저장한 연락처로 확인하는 방법을 볼 수 있어요. 곁눈은 주소록을 읽거나 전화를 걸지 않아요.",
  ],
];
const buttons = [...document.querySelectorAll("button")],
  preview = document.querySelector("#preview");
buttons.forEach((btn, index) =>
  btn.addEventListener("click", () => {
    buttons.forEach((el, i) => el.setAttribute("aria-pressed", String(i === index)));
    const [key, alt, caption] = frames[index];
    preview.src = "flow-" + key + ".png";
    preview.alt = alt;
    document.querySelector("#caption").textContent = caption;
  }),
);
