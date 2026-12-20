import React, { useEffect, useState, useRef } from "react";
import { createRoot } from "react-dom/client";
import {
  ArrowRight,
  ArrowLeft,
  ClipboardPaste,
  ImagePlus,
  MessageSquareText,
  CalendarDays,
  Package,
  BookOpen,
  History,
  Phone,
  LifeBuoy,
  Trash2,
  ChevronRight,
  LockKeyhole,
  Check,
  X,
  PhoneCall,
  ExternalLink,
  AppWindow,
  Search,
  ScanText,
  Clock,
  Wallet,
  Link,
  KeyRound,
  RotateCcw,
  Type,
} from "lucide-react";
import { inspectMessage, adviceFor } from "./triage.js";
import { excerpt, validInput, MAX } from "./signals.js";
import { examples, exercises, topics, channels, actions } from "./guidance.js";
import { records, remember, clearRecords } from "./records.js";
import "./reader.css";

const study = new URLSearchParams(location.search).get("study") === "1";
const prefix = import.meta.env.BASE_URL;
const nav = [
  ["home", "문자 확인", MessageSquareText],
  ["practice", "연습하기", BookOpen],
  ["history", "확인 기록", History],
];
const pictos = {
  delivery: Package,
  contact: Phone,
  app: AppWindow,
  routine: CalendarDays,
  link: Link,
  secret: KeyRound,
  money: Wallet,
  urgent: Clock,
  request: Search,
  unclear: Search,
};
const processSteps = ["문자 입력", "단서 확인", "다음 행동"];
function Source({ name }) {
  if (study) return null;
  const [title, url] = channels[name];
  return (
    <a href={url} target="_blank" rel="noreferrer noopener" className="source">
      {title}
      <ExternalLink aria-hidden size={16} />
      <span className="sr">새 탭에서 열기</span>
    </a>
  );
}
function Help({ embedded = false, practice = false }) {
  if (practice || study)
    return (
      <>
        <h2 id="modal-name">연습용 도움 안내</h2>
        <SafetyNote sample />
      </>
    );
  return (
    <div className="help">
      <h2 id={embedded ? undefined : "modal-name"}>지금 도움이 필요하신가요?</h2>
      <p>돈을 보냈거나 피해가 의심되면 문자 확인을 마칠 때까지 기다리지 마세요.</p>
      <p className="caution">
        의심스러운 앱을 설치했거나 원격 제어를 허용했다면 아래 버튼을 누르지 말고 다른 전화기를
        사용하세요.
      </p>
      <a className="dial red" href="tel:112">
        <PhoneCall />
        <div>
          <b>경찰 112</b>
          <span>피싱 피해·의심 신고</span>
        </div>
        <ChevronRight />
      </a>
      <a className="dial" href="tel:118">
        <PhoneCall />
        <div>
          <b>한국인터넷진흥원 118</b>
          <span>의심 문자·악성 앱 상담</span>
        </div>
        <ChevronRight />
      </a>
      <p className="note">
        전화 버튼을 누르면 기기의 전화 앱을 엽니다. 여기에는 대한민국 신고·상담 번호가 표시됩니다.
      </p>
      <Source name="report" />
      <Source name="kisa" />
    </div>
  );
}
function Popup({ children, close }) {
  const ref = useRef();
  useEffect(() => {
    const el = ref.current;
    el.showModal();
    return () => el.close();
  }, []);
  return (
    <dialog
      ref={ref}
      onCancel={close}
      onClick={(e) => {
        if (e.target === ref.current) close();
      }}
      aria-labelledby="modal-name"
    >
      <div className="popup">
        <button className="close" aria-label="닫기" onClick={close}>
          <X />
        </button>
        {children}
      </div>
    </dialog>
  );
}
function Install() {
  const [ready, changed] = useState(false);
  useEffect(() => {
    let active = true;
    navigator.serviceWorker?.ready
      .then((reg) => {
        if (active && reg.active?.scriptURL.endsWith("/reader-sw.js")) changed(true);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);
  return (
    <>
      <h2 id="modal-name">홈 화면에서 곁눈 열기</h2>
      <p>
        <strong>아이폰</strong>
        <br />
        Safari에서 공유를 누른 뒤 ‘홈 화면에 추가’를 선택하세요. ‘웹 앱으로 열기’가 보이면 켜 주세요.
      </p>
      <p>
        <strong>안드로이드</strong>
        <br />
        Chrome 오른쪽 위 메뉴에서 ‘홈 화면에 추가’를 누르세요. 기기에 따라 ‘설치’ 또는 ‘바로가기
        만들기’로 표시돼요.
      </p>
      <p className="note" role="status">
        {ready
          ? "이 브라우저에 기본 화면이 준비됐어요. 인터넷 없이 문자 입력과 연습을 할 수 있어요."
          : "처음에는 인터넷에 연결해 주세요. 저장을 지원하지 않는 브라우저에서는 연결이 필요합니다."}
      </p>
      <p className="note">
        사진 인식은 도구를 모두 내려받은 뒤에만 오프라인에서 가능해요. 공식 안내 사이트는 인터넷이
        필요해요.
      </p>
    </>
  );
}
function Privacy() {
  return (
    <>
      <h2 id="modal-name">문자와 사진은 어디로 가나요?</h2>
      <p>
        이 확인 화면은 기기 안에서 문구를 대조합니다. 문자와 사진은 서버에 올리지 않으며, 문자 안의
        주소도 열지 않습니다.
      </p>
      <p>
        처음 사진을 읽을 때 인식 파일 약 25MB를 받습니다. 기기에 따라 보조 도구 약 9MB가 더 필요할 수
        있어요. 결과에는 틀린 글자가 있을 수 있어요.
      </p>
      <p>
        기록 저장을 선택하면 이 브라우저에 날짜·선택한 단서 종류·다음 행동만 최대 20건 남습니다. 같은
        사이트의 다른 페이지에서도 브라우저 저장소를 쓸 수 있어요. 공용 기기에서는 저장하지 마세요.
      </p>
      <p>
        입력 내용과 별개로 웹사이트를 열 때 호스팅 업체가 접속 정보를 처리할 수 있어요. 원문을 지우려면
        ‘지우기’ 또는 ‘새 문자 확인’을 누르세요. 새로고침해도 원문은 복구되지 않습니다.
      </p>
      <p className="note">
        외부 공식 안내는 해당 기관의 사이트에서 열립니다. 곁눈은 발신자 신원이나 링크의 진위를 검증하지
        않습니다.
      </p>
    </>
  );
}
function Steps({ at }) {
  return (
    <ol className="steps" aria-label="확인 순서">
      {processSteps.map((label, i) => (
        <li key={label} aria-current={at === i ? "step" : undefined} className={i < at ? "passed" : ""}>
          <i aria-hidden>{i < at ? <Check size={16} /> : i + 1}</i>
          {label}
          {i < at && <span className="sr"> 완료</span>}
        </li>
      ))}
    </ol>
  );
}
function PhotoCompare({ blob, clear }) {
  const ref = useRef();
  const [zoom, setZoom] = useState(false);
  useEffect(() => {
    const url = URL.createObjectURL(blob);
    const el = ref.current;
    el.src = url;
    return () => {
      el.removeAttribute("src");
      URL.revokeObjectURL(url);
    };
  }, [blob]);
  return (
    <div className="compare">
      <div className="line">
        <b>선택한 사진</b>
        <button type="button" className="link" aria-pressed={zoom} onClick={() => setZoom(!zoom)}>
          {zoom ? "사진 줄이기" : "사진 확대"}
        </button>
        <button className="link" type="button" onClick={clear}>
          사진 닫기
        </button>
      </div>
      <div className="previewCrop" tabIndex={0} role="region" aria-label="선택한 사진 보기">
        <img ref={ref} className={zoom ? "double" : ""} alt="직접 고른 문자 사진" />
      </div>
      <p className="note">글자가 빠지거나 달라질 수 있어요. 사진과 대조해 아래 글을 고쳐 주세요.</p>
    </div>
  );
}
const shortcuts = [
  ["contact", "새 번호로 연락하래요"],
  ["money", "돈을 보내 달래요"],
  ["secret", "인증번호나 신분증을 달래요"],
  ["app", "앱을 깔거나 허용하래요"],
  ["link", "문자 속 주소를 누르래요"],
  ["unsure", "무슨 뜻인지 모르겠어요"],
];
function FirstStep({ topic, answer, sample, mixed = false }) {
  const { title, step, ask } = adviceFor(topic, answer || "no");
  return (
    <section className="firstStep" aria-live="polite">
      {sample && <p className="rehearse">연습 예시 · 실제로 전화하거나 정보를 보내지 마세요.</p>}
      <h1>{title}</h1>
      <p className="sub">{step}</p>
      {mixed && (!answer || answer === "no") && (
        <p className="also">새 연락처로 답하지 마세요. 전에 저장한 번호로 확인하세요.</p>
      )}
      {ask && (
        <div className="callScript">
          <Phone aria-hidden />
          <div>
            <b>아는 사람에게 이렇게 물어보세요</b>
            <p>“{ask}”</p>
          </div>
        </div>
      )}
    </section>
  );
}
function Shortcuts({ back, help, sample }) {
  const [topic, choose] = useState("");
  const region = useRef(null);
  useEffect(() => {
    if (!region.current) return;
    window.scrollTo({ top: 0, behavior: "instant" });
    const title = region.current.querySelector("h1");
    title?.setAttribute("tabindex", "-1");
    title?.focus({ preventScroll: true });
  }, [topic]);
  return (
    <div className="inner quick" ref={region}>
      {topic ? (
        <>
          <FirstStep topic={topic} sample={sample} />
          <div className="paper">
            <h2>이미 보냈거나 설치했다면</h2>
            <SafetyNote sample={sample} />
            {!sample && (
              <button className="link" onClick={help}>
                <LifeBuoy />
                도움 전화 보기
              </button>
            )}
          </div>
          <button className="primary" onClick={() => choose("")}>
            다른 상황 고르기
          </button>
        </>
      ) : (
        <>
          <h1>무엇을 해 달라고 했나요?</h1>
          <p className="sub">문자를 옮기지 않아도 돼요. 들은 말과 가까운 것을 하나 고르세요.</p>
          <div className="choices">
            {shortcuts.map(([id, label]) => {
              const Icon = pictos[id] || Search;
              return (
                <button key={id} onClick={() => choose(id)}>
                  <Icon aria-hidden />
                  {label}
                  <ChevronRight aria-hidden />
                </button>
              );
            })}
            <button className="urgentChoice" onClick={help}>
              <LifeBuoy aria-hidden />
              이미 보냈거나 설치했어요
              <ChevronRight aria-hidden />
            </button>
          </div>
        </>
      )}
      <button className="back" onClick={back}>
        <ArrowLeft />
        문자 입력으로 돌아가기
      </button>
    </div>
  );
}
function Home({ draft, setDraft, run, privacy, quick }) {
  const text = useRef(),
    file = useRef(),
    task = useRef(),
    version = useRef(0);
  const [preview, showPhoto] = useState(null);
  const [progress, loading] = useState(null),
    [message, feedback] = useState(""),
    [error, complain] = useState("");
  const busy = progress !== null;
  function cancel() {
    task.current?.abort();
    task.current = null;
    version.current++;
    loading(null);
  }
  useEffect(
    () => () => {
      task.current?.abort();
      version.current++;
    },
    [],
  );
  function edit(value, kind = "text", msg = "") {
    cancel();
    if (kind !== "photo" || !value) showPhoto(null);
    setDraft({ value, kind });
    feedback(msg);
    complain("");
  }
  async function paste() {
    const token = ++version.current;
    try {
      const value = await navigator.clipboard.readText();
      if (version.current !== token) return;
      if (!value.trim()) throw Error();
      edit(value, "text", "붙여넣었습니다. 내용을 확인해 주세요.");
    } catch {
      if (version.current === token)
        complain("자동 붙여넣기를 할 수 없어요. 입력칸을 길게 눌러 붙여넣거나 직접 입력하세요.");
    }
    text.current?.focus();
  }
  async function photo(image) {
    if (!image) return;
    cancel();
    complain("");
    feedback("");
    const controller = new AbortController();
    task.current = controller;
    loading(0);
    try {
      const { readPhoto } = await import("./photo.js");
      if (controller.signal.aborted) return;
      let decoded, details;
      const value = await readPhoto(image, {
        signal: controller.signal,
        onProgress: loading,
        onDetails: (d) => {
          details = d;
        },
        onPreview: (png) => {
          decoded = png;
        },
      });
      if (controller.signal.aborted) return;
      if (!value.trim()) throw new Error("글자가 보이도록 사진을 잘라 다시 선택해 주세요.");
      edit(
        value,
        "photo",
        details?.uncertain || details?.engine === "standard"
          ? "일부 글자가 틀렸을 수 있어요. 사진과 비교해 고치거나 상황을 직접 고르세요."
          : "사진과 아래 글자가 같은지 확인하세요. 틀린 글자는 눌러서 고칠 수 있어요.",
      );
      showPhoto(decoded);
      text.current?.focus({ preventScroll: true });
      text.current?.closest("form")?.scrollIntoView({ block: "start" });
    } catch (e) {
      if (!controller.signal.aborted) {
        cancel();
        complain(
          !navigator.onLine
            ? "사진을 읽지 못했어요. 인터넷에 연결해 다시 시도하거나 직접 입력해 주세요."
            : /[가-힣]/.test(e.message)
              ? e.message
              : "사진을 읽지 못했어요. 다시 고르거나 직접 입력하세요.",
        );
      }
    }
  }
  function submit(e) {
    e.preventDefault();
    const note = validInput(draft.value);
    if (note) {
      complain(note);
      text.current.focus();
      return;
    }
    run();
  }
  const over = draft.value.length > MAX;
  return (
    <div className="start">
      <div className="intro">
        <div>
          <h1>
            받은 문자,
            <br />
            <span>함께 살펴볼까요?</span>
          </h1>
          <p>조심할 표현을 찾고, 다음 행동을 알려드려요.</p>
        </div>
        <img width="418" height="250" src={prefix + "guide.svg"} alt="" />
      </div>
      <button className="quickStart" onClick={quick}>
        <MessageSquareText aria-hidden />
        <span>문자 입력 없이 상황 고르기</span>
        <ChevronRight aria-hidden />
      </button>
      <form className="paper compose" onSubmit={submit}>
        <div className="headline">
          <label htmlFor="sms">문자 내용</label>
          {draft.kind === "example" && <span className="sample">연습 예시</span>}
          {draft.value && (
            <button
              type="button"
              className="muted"
              onClick={() => {
                edit("");
                text.current.focus();
              }}
            >
              <X size={18} />
              지우기
            </button>
          )}
          <span className={over ? "count warning" : "count"}>
            {draft.value.length.toLocaleString("ko-KR")} / 1,500
          </span>
        </div>
        {preview && <PhotoCompare blob={preview} clear={() => showPhoto(null)} />}
        <textarea
          ref={text}
          id="sms"
          aria-invalid={!!error || over}
          aria-describedby="input-help"
          readOnly={busy}
          rows="3"
          spellCheck={false}
          autoComplete="off"
          autoCorrect="off"
          autoCapitalize="off"
          placeholder="받은 문자를 여기에 붙여넣으세요."
          value={draft.value}
          onChange={(e) => edit(e.target.value, e.target.value ? draft.kind : "text")}
        />
        <div id="input-help">
          {busy && (
            <div className="loading">
              <ScanText />
              <span>사진에서 글자를 읽고 있어요 · {Math.round(progress * 100)}%</span>
              <button type="button" onClick={cancel}>
                취소
              </button>
            </div>
          )}
          {message && !error && (
            <p role="status" className="hint">
              {message}
            </p>
          )}
          {(error || over) && (
            <p className="warning" role="alert">
              {error || validInput(draft.value)}
            </p>
          )}
        </div>
        {draft.kind === "example" && !message && (
          <p className="hint">연습 중입니다. ‘지우기’를 누르면 연습이 끝납니다.</p>
        )}
        <div className="inputActions">
          <button disabled={busy} type="button" className="soft" onClick={paste}>
            <ClipboardPaste />
            붙여넣기
          </button>
          <input
            type="file"
            hidden
            accept="image/jpeg,image/png,image/webp"
            ref={file}
            aria-label="문자 사진 선택"
            onChange={(e) => {
              const img = e.target.files[0];
              e.target.value = "";
              photo(img);
            }}
          />
          <button
            disabled={busy}
            title="PNG, JPG, WebP · 8MB 이하"
            type="button"
            className="soft"
            onClick={() => file.current.click()}
          >
            <ImagePlus />
            사진 불러오기
          </button>
          <button type="submit" disabled={busy} className="primary">
            문자 확인하기 <ArrowRight />
          </button>
        </div>
        <div className="privacy">
          <LockKeyhole size={18} />
          <span>문자와 사진은 내 기기에서만 처리해요.</span>
          <button type="button" onClick={privacy}>
            자세히
          </button>
        </div>
      </form>
      <div className="samples">
        <h2>예시로 해보기</h2>
        <div>
          {examples.map(([id, label, value]) => {
            const Icon = pictos[id];
            return (
              <button
                key={id}
                disabled={busy}
                onClick={() => {
                  edit(value, "example", "연습 예시예요. 내 문자로 바꾸려면 먼저 ‘지우기’를 누르세요.");
                  text.current.focus();
                }}
              >
                <Icon />
                {label}
              </button>
            );
          })}
        </div>
      </div>
      <p className="notice">문장 속 표현만 살펴봅니다. 사기 여부나 보낸 사람의 신원은 알 수 없어요.</p>
    </div>
  );
}
// These marks point to words in the redacted preview. They are not a risk score.
const highlights = {
  link: /\[웹 주소\]/gu,
  secret:
    /(?:인증\s*(?:번호|문자|코드)|비밀\s*번호|신분증|비번|주민\s*(?:등록)?\s*번호|개인\s*정보|OTP|CVC)/giu,
  app: /(?:앱\s*설치|설치|내려받|깔아|원격\s*(?:지원|조작|제어)|화면\s*공유|다운로드)/gu,
  contact:
    /(?:새(?:로운)?\s*(?:번호|휴대폰|연락처)|이\s*번호|다른\s*(?:전화)?번호|지금\s*(?:전화)?번호|따로\s*적힌\s*번호|번호(?:가|를)?\s*바[꿔뀌뀐꿨뀝꾼]|대화방|카톡|메신저)/gu,
  urgent: /(?:지금\s*바로|지금|서둘러|즉시|마감\s*임박|오늘\s*안에|당장|급히|긴급|바로)/gu,
  money: /(?:송금|결제|이체|입금|납부|보증금|교통비|상품권|수수료|돈을)/gu,
};
function Evidence({ text, topic }) {
  const preview = excerpt(text),
    pattern = highlights[topic],
    container = useRef();
  useEffect(() => {
    const el = container.current,
      mark = el.querySelector("mark");
    el.scrollTop = mark
      ? Math.max(
          0,
          mark.getBoundingClientRect().top - el.getBoundingClientRect().top + el.scrollTop - 48,
        )
      : 0;
  }, [text, topic]);
  const parts = [];
  let start = 0;
  for (const m of pattern ? preview.matchAll(pattern) : []) {
    parts.push(preview.slice(start, m.index), <mark key={m.index}>{m[0]}</mark>);
    start = m.index + m[0].length;
  }
  return (
    <blockquote ref={container} dir="auto" tabIndex={0}>
      {parts}
      {preview.slice(start)}
    </blockquote>
  );
}
function SafetyNote({ sample }) {
  return (
    <div className="safety" role="note">
      {sample && <strong>연습용 안내 · 실제로 전화하지 마세요.</strong>}
      <p>피해가 의심되면 경찰 112에 바로 신고하세요. 의심 문자 상담은 118입니다.</p>
      <p>
        앱을 설치했거나 원격 제어를 허용했다면 <strong>다른 전화기</strong>로 도움을 요청하세요.
      </p>
    </div>
  );
}
function Review({ draft, back, proceed, help, answer, setAnswer, active, setActive }) {
  const result = inspectMessage(draft.value);
  const keys = result.signals.length ? result.signals : [result.topic];
  const key = active && Object.hasOwn(topics, active) ? active : keys[0];
  const custom = !keys.includes(key);
  const [picker, setPicker] = useState(false);
  const [, detail] = topics[key];
  const sample = study || draft.kind === "example";
  const hasSeveral = keys.length > 1;
  const canAdd = Object.keys(highlights).some((id) => !keys.includes(id));
  const questionText = "돈이나 정보를 보냈나요? 앱 설치나 원격 제어를 허용했나요?";
  return (
    <div className="inner">
      <Steps at={1} />
      <FirstStep
        topic={key}
        answer={answer}
        sample={sample}
        mixed={key !== "contact" && keys.includes("contact")}
      />
      <div className="paper check">
        <div className="line">
          <h2>{draft.kind === "example" ? "연습 예시" : "입력한 내용"}</h2>
          <button className="link" onClick={back}>
            수정하기
          </button>
        </div>
        <Evidence text={draft.value} topic={key} />
        {hasSeveral && <p className="note">단서를 누르면 관련 표현과 설명을 볼 수 있어요.</p>}
        <div className="chips">
          {keys.map((id) => {
            const Icon = pictos[id];
            return (
              <button
                key={id}
                aria-pressed={key === id}
                disabled={!hasSeveral && !custom}
                onClick={() => setActive(id)}
              >
                <Icon />
                {topics[id][0]}
              </button>
            );
          })}
        </div>
        <div className="explanation" aria-live="polite">
          {custom ? (
            <p>
              <span className="sample">직접 선택</span> {topics[key][0]}
            </p>
          ) : (
            <p>{detail}</p>
          )}
          <p className="note">찾아낸 표현은 틀릴 수 있어요. 보낸 사람의 신원은 확인하지 못합니다.</p>
        </div>
        {!sample && canAdd && (
          <button className="link pickCue" onClick={() => setPicker(true)}>
            <Search />
            다른 단서 직접 고르기
          </button>
        )}
        {picker && (
          <Popup close={() => setPicker(false)}>
            <h2 id="modal-name">어떤 표현이 눈에 띄었나요?</h2>
            <p>문자에서 직접 본 단서를 고르면 그에 맞는 확인 방법을 보여 드려요.</p>
            <div className="choices">
              {Object.keys(highlights)
                .filter((id) => !keys.includes(id))
                .map((id) => (
                  <button
                    key={id}
                    aria-pressed={id === key}
                    onClick={() => {
                      setActive(id);
                      setPicker(false);
                    }}
                  >
                    {topics[id][0]}
                    <ChevronRight />
                  </button>
                ))}
            </div>
          </Popup>
        )}
        <details>
          <summary>공식 안내와 확인 범위</summary>
          <p className="note">
            아래 자료는 일반적인 확인 방법입니다. 이 문자나 발신자를 기관에 조회하지 않았습니다.
          </p>
          <Source name="boho" />
          <Source name="guide" />
          <Source name="kisa" />
        </details>
      </div>
      <div className="paper question">
        <h2>{questionText}</h2>
        <div className="picks">
          {[
            ["no", "아직 안 했어요"],
            ["unsure", "잘 모르겠어요"],
            ["yes", "이미 했어요"],
          ].map(([id, l]) => (
            <button key={id} aria-pressed={answer === id} onClick={() => setAnswer(id)}>
              {l}
            </button>
          ))}
        </div>
        {answer === "no" && (
          <p role="status" className="smallinfo">
            확인하기 전에는 요청에 응하지 마세요.
          </p>
        )}
        {answer && answer !== "no" && (
          <div role="status">
            <SafetyNote sample={sample} />
            {!sample && (
              <button className="link" onClick={help}>
                도움 전화 보기
              </button>
            )}
          </div>
        )}
      </div>
      <div className="row">
        <button className="back" onClick={back}>
          <ArrowLeft />
          이전
        </button>
        <button disabled={!answer} className="primary" onClick={() => proceed(key)}>
          다음 행동 보기
          <ArrowRight />
        </button>
      </div>
    </div>
  );
}
function Referral() {
  return (
    <section className="referral">
      <h2>문자가 의심된다면</h2>
      <p>
        카카오톡에서 ‘보호나라’ 채널을 직접 찾아 ‘스미싱 확인서비스’를 이용할 수 있어요. 문자를 직접
        제출하면 해당 기관으로 전송됩니다.
      </p>
      <Source name="boho" />
      <p className="note">위 링크는 이용 안내만 열어요. 곁눈에서 문자를 보내지 않습니다.</p>
    </section>
  );
}
function Decide({ answer, topic, back, done, help, sample }) {
  const [save, change] = useState(false);
  const [choice, pick] = useState("");
  const emergency = answer === "yes";
  const options = answer === "no" ? ["direct", "wait", "consult"] : ["consult", "trusted"];
  return (
    <div className="inner">
      <Steps at={2} />
      <h1>
        {sample && <span className="practiceFlag">연습 예시</span>}
        {emergency ? "지금은 도움을 먼저 받으세요" : "다음 행동을 정해 보세요"}
      </h1>
      <p className="sub">
        {emergency
          ? "추가로 돈이나 정보를 보내지 마세요."
          : answer === "unsure"
            ? "상대방과의 연락을 잠시 멈추고 믿을 수 있는 곳에 물어보세요."
            : topics[topic][3]}
      </p>
      {answer !== "no" && (
        <>
          <SafetyNote sample={sample} />
          {!sample && (
            <button className="link" onClick={help}>
              <PhoneCall />
              도움 전화 보기
            </button>
          )}
        </>
      )}
      <div className="paper choices">
        <h2>어떻게 하시겠어요?</h2>
        {options.map((id) => (
          <button key={id} aria-pressed={choice === id} onClick={() => pick(id)}>
            {actions[id][0]}
            {choice === id ? <Check /> : <ChevronRight />}
          </button>
        ))}
        {!sample && (
          <label className="remember">
            <input type="checkbox" checked={save} onChange={(e) => change(e.target.checked)} />이 기기에
            날짜·단서 종류·다음 행동 저장
          </label>
        )}
        <p className="note">
          {sample
            ? "연습 예시는 기록에 남지 않습니다."
            : "원문과 사진, 답변은 저장하지 않아요. 공용 기기에서는 저장하지 마세요."}
        </p>
        {!sample && answer === "no" && <Referral />}
      </div>
      <div className="row">
        <button className="back" onClick={back}>
          <ArrowLeft />
          이전
        </button>
        <button className="primary" disabled={!choice} onClick={() => done(choice, save)}>
          선택 마치기
          <Check />
        </button>
      </div>
    </div>
  );
}
function Finish({ info, reset, help }) {
  const [, title, note] = actions[info.choice];
  return (
    <div className="inner finish paper">
      {info.caution ? <LifeBuoy className="seal" /> : <Check className="seal" />}
      <h1>
        {info.sample && <span className="practiceFlag">연습 완료</span>}
        {title}
      </h1>
      {info.caution ? <SafetyNote sample={info.sample} /> : <p className="sub">{note}</p>}
      <p role="status" className="note">
        {info.status}
      </p>
      <button className="primary" onClick={reset}>
        새 문자 확인
        <ArrowRight />
      </button>
      {!info.sample && (
        <button className="link" onClick={help}>
          도움 전화 보기
        </button>
      )}
    </div>
  );
}

function Practice() {
  const [index, step] = useState(0),
    [answers, answer] = useState([]);
  const item = exercises[index];
  const selected = answers[index];
  const result = useRef(null);
  useEffect(() => {
    if (result.current) result.current.focus({ preventScroll: true });
    if (selected == null) window.scrollTo(0, 0);
    else result.current?.querySelector(".feedback")?.scrollIntoView({ block: "nearest" });
  }, [index, selected]);
  return (
    <div className="inner">
      <h1>문자 확인 연습</h1>
      <p className="sub">가상 문자를 보고 내가 할 행동을 골라보세요.</p>
      <div className="paper quiz" tabIndex={-1} ref={result}>
        {item ? (
          <>
            <div className="line">
              <strong>
                연습 {index + 1} / {exercises.length}
              </strong>
              <progress
                value={index + (selected == null ? 0 : 1)}
                max={exercises.length}
                aria-label="연습 진도"
              />
            </div>
            <h2>{item.title}</h2>
            <blockquote>{item.text}</blockquote>
            <div className="choices">
              {item.options.map((option, i) => (
                <button
                  className={
                    selected != null && i === item.correct
                      ? "recommended"
                      : selected === i
                        ? "revisit"
                        : ""
                  }
                  key={option}
                  aria-pressed={selected === i}
                  disabled={selected != null}
                  onClick={() => answer([...answers, i])}
                >
                  {option}
                  {selected == null ? (
                    <ChevronRight />
                  ) : i === item.correct ? (
                    <span className="choiceFlag">
                      <Check size={16} />
                      권장
                    </span>
                  ) : i === selected ? (
                    <span className="choiceFlag">내 선택</span>
                  ) : null}
                </button>
              ))}
            </div>
            {selected != null && (
              <div className="feedback" role="status">
                <h3>{item.correct === selected ? "잘 살펴보셨어요" : "다른 방법을 살펴봐요"}</h3>
                <p>{item.why}</p>
                <button className="primary" onClick={() => step(index + 1)}>
                  {index === exercises.length - 1 ? "연습 결과 보기" : "다음 문제"}
                  <ArrowRight />
                </button>
              </div>
            )}
          </>
        ) : (
          <>
            <h2>네 가지 상황을 모두 살펴봤어요.</h2>
            <p>
              권장 행동을 고른 문항은 {exercises.length}개 중{" "}
              {answers.filter((v, i) => v === exercises[i].correct).length}개입니다.
            </p>
            {exercises.map((q, i) => (
              <div className="recap" key={i}>
                <b>{q.title}</b>
                <p>내 선택 · {q.options[answers[i]]}</p>
                {answers[i] !== q.correct && (
                  <p className="recommended">권장 행동 · {q.options[q.correct]}</p>
                )}
                <p>{q.why}</p>
              </div>
            ))}
            <button
              className="primary"
              onClick={() => {
                step(0);
                answer([]);
              }}
            >
              <RotateCcw />
              다시 연습하기
            </button>
          </>
        )}
      </div>
      <p className="notice">
        선택은 연습 화면을 떠나면 지워져요. 실제 피해 가능성을 측정하는 점수가 아닙니다.
      </p>
    </div>
  );
}
function HistoryPage({ home }) {
  const [list, setList] = useState(records);
  const [confirm, ask] = useState(false);
  const [feedback, say] = useState("");
  return (
    <div className="inner">
      <h1>확인 기록</h1>
      <p className="sub">이 기기에서 저장을 선택한 기록만 최근 20건까지 표시합니다.</p>
      <div className="paper history">
        {list?.length ? (
          <>
            <ol>
              {list.map((r, i) => (
                <li key={i}>
                  <time>
                    {new Date(r.day * 86400000).toLocaleDateString("ko-KR", { timeZone: "UTC" })}
                  </time>
                  <b>{topics[r.topic][0]}</b>
                  <span>{actions[r.action][0]}</span>
                </li>
              ))}
            </ol>
            <button className="link" onClick={() => ask(true)}>
              <Trash2 size={19} />
              기록 모두 지우기
            </button>
          </>
        ) : (
          <>
            <History className="seal" />
            <h2>{list ? "저장한 기록이 없어요" : "기록을 읽을 수 없어요"}</h2>
            <p>
              {list
                ? "문자를 확인한 뒤 원하는 경우에만 저장하세요."
                : "이 브라우저의 저장 설정을 확인하세요. 문자 확인은 계속 이용할 수 있어요."}
            </p>
            {!list && (
              <button className="link" onClick={() => ask(true)}>
                기록 모두 지우기
              </button>
            )}
            <button className="primary" onClick={home}>
              문자 확인하기
              <ArrowRight />
            </button>
          </>
        )}
        <p role="status">{feedback}</p>
      </div>
      {confirm && (
        <Popup close={() => ask(false)}>
          <h2 id="modal-name">확인 기록을 모두 지울까요?</h2>
          <p>
            이 기기에 저장한 곁눈 기록{list ? " " + list.length + "건" : ""}을 지우면 되돌릴 수 없어요.
          </p>
          <div className="row">
            <button className="soft" onClick={() => ask(false)}>
              취소
            </button>
            <button
              className="primary"
              onClick={() => {
                const ok = clearRecords();
                setList(records());
                say(ok ? "기록을 지웠어요." : "저장 설정을 확인해 주세요.");
                ask(false);
              }}
            >
              지우기
            </button>
          </div>
        </Popup>
      )}
    </div>
  );
}
function Reader() {
  const [screen, setScreen] = useState("home");
  const [draft, setDraft] = useState({ value: "", kind: "text" });
  const [answer, setAnswer] = useState(""),
    [active, setActive] = useState("");
  const [info, setInfo] = useState(null),
    [popup, show] = useState(null),
    [large, zoom] = useState(false);
  const h = useRef(),
    first = useRef(true),
    sequence = useRef(1);
  const help = () => show("help");
  const go = (name, replace = false) => {
    if (name !== screen)
      window.history[replace ? "replaceState" : "pushState"](
        { gn: name, v: sequence.current },
        "",
        location.pathname + location.search,
      );
    setScreen(name);
  };
  useEffect(() => {
    window.history.replaceState(
      { gn: "home", v: sequence.current },
      "",
      location.pathname + location.search,
    );
    function pop(e) {
      show(null);
      const target = e.state?.gn;
      if (
        sequence.current === e.state?.v &&
        ["home", "review", "decision", "practice", "history", "quick"].includes(target)
      )
        setScreen(target);
      else setScreen("home");
    }
    function purge() {
      sequence.current++;
      setDraft({ value: "", kind: "text" });
      setAnswer("");
      setActive("");
      setInfo(null);
      show(null);
      setScreen("home");
    }
    window.addEventListener("popstate", pop);
    window.addEventListener("pagehide", purge);
    return () => {
      window.removeEventListener("popstate", pop);
      window.removeEventListener("pagehide", purge);
    };
  }, []);
  useEffect(() => {
    if (first.current) {
      first.current = false;
      return;
    }
    window.scrollTo({ top: 0, behavior: "instant" });
    h.current?.querySelector("h1")?.setAttribute("tabindex", "-1");
    h.current?.querySelector("h1")?.focus({ preventScroll: true });
  }, [screen]);
  const reset = () => {
    sequence.current++;
    setDraft({ value: "", kind: "text" });
    setAnswer("");
    setActive("");
    setInfo(null);
    go("home", true);
  };
  const done = (choice, save) => {
    const sample = study || draft.kind === "example";
    const status = sample
      ? "연습 예시는 기록에 남지 않습니다."
      : save
        ? remember(choice, active)
          ? "이 기기에 선택을 저장했어요."
          : "저장되지 않았어요. 브라우저 저장 설정을 확인하세요."
        : "기록을 저장하지 않았어요.";
    sequence.current++;
    setInfo({ choice, status, sample, caution: answer !== "no" });
    setDraft({ value: "", kind: "text" });
    setAnswer("");
    setActive("");
    go("finish", true);
  };
  function openTab(name) {
    if (name === "home" && screen === "finish") reset();
    else if (name !== screen) go(name);
  }
  useEffect(() => {
    if (screen === "decision" && (!active || !answer)) go("review", true);
  }, [screen, active, answer]);
  const selected = nav.some(([s]) => s === screen) ? screen : "home";
  return (
    <div className={large ? "app enlarged" : "app"}>
      <a className="skip" href="#main">
        본문으로 건너뛰기
      </a>
      <header>
        <div className="bar">
          <button className="logo" aria-label="곁눈 첫 화면" onClick={() => openTab("home")}>
            <img src={prefix + "eyes.svg"} width="42" height="42" alt="" />
            곁눈
          </button>
          <nav>
            {nav
              .filter(([name]) => !study || name !== "history")
              .map(([name, label, Icon]) => (
                <button
                  key={name}
                  aria-current={selected === name ? "page" : undefined}
                  onClick={() => openTab(name)}
                >
                  <Icon />
                  {label}
                </button>
              ))}
          </nav>
          <div className="settings">
            <button aria-pressed={large} className="zoom" onClick={() => zoom(!large)}>
              <Type />큰 글씨
            </button>
            <button className="helpBtn" onClick={help}>
              <LifeBuoy />
              긴급 도움
            </button>
          </div>
        </div>
      </header>
      <main id="main" ref={h} key={screen}>
        {study && (
          <p className="rehearse">
            연습 전용 · 가상 문자만 사용하세요. 전화 연결과 기록 저장이 꺼져 있어요.
          </p>
        )}
        {screen === "home" && (
          <Home
            draft={draft}
            setDraft={(d) => {
              sequence.current++;
              setDraft(d);
              setAnswer("");
              setActive("");
            }}
            quick={() => go("quick")}
            run={() => go("review")}
            privacy={() => show("privacy")}
          />
        )}
        {screen === "quick" && (
          <Shortcuts
            back={() => go("home", true)}
            help={help}
            sample={study || draft.kind === "example"}
          />
        )}
        {screen === "review" && (
          <Review
            draft={draft}
            back={() => go("home", true)}
            answer={answer}
            setAnswer={setAnswer}
            help={help}
            active={active}
            setActive={(id) => {
              setActive(id);
            }}
            proceed={(id) => {
              setActive(id);
              go("decision");
            }}
          />
        )}
        {screen === "decision" && answer && active && (
          <Decide
            answer={answer}
            topic={active}
            sample={study || draft.kind === "example"}
            back={() => go("review", true)}
            done={done}
            help={help}
          />
        )}
        {screen === "finish" && info && <Finish info={info} reset={reset} help={help} />}
        {screen === "practice" && <Practice />}
        {screen === "history" && <HistoryPage home={() => openTab("home")} />}
      </main>
      <footer>
        <button onClick={() => show("install")}>홈 화면에 추가</button>
        <span>·</span>
        <button onClick={() => show("privacy")}>개인정보 안내</button>
        <span>·</span>
        <button onClick={() => show("about")}>곁눈 소개</button>
      </footer>
      {popup && (
        <Popup close={() => show(null)}>
          {popup === "install" ? (
            <Install />
          ) : popup === "privacy" ? (
            <Privacy />
          ) : popup === "help" ? (
            <Help practice={screen === "practice" || draft.kind === "example" || info?.sample} />
          ) : (
            <>
              <h2 id="modal-name">곁눈 소개</h2>
              <p>
                받은 문자를 천천히 읽고 무엇을 확인할지 결정하도록 돕습니다. 정해진 표현과 비교하는
                방식이라 문맥을 놓치거나 잘못 짚을 수 있어요.
              </p>
              <p>
                원래 팀 프로젝트 Second Look의 서비스에서 출발한 후속 실험입니다. 이 화면은 문자 내용을
                분석 서버나 외부 AI로 보내지 않아요.
              </p>
              <Source name="guide" />
              <Source name="kisa" />
              {!study && (
                <>
                  <a href="showcase.html" className="source">
                    화면과 검증 결과 보기 <ArrowRight size={18} />
                  </a>
                  <a href="?legacy=1" className="source">
                    기존 팀 예시 체험 열기 <ArrowRight size={18} />
                  </a>
                </>
              )}
            </>
          )}
        </Popup>
      )}
    </div>
  );
}
createRoot(document.getElementById("root")).render(<Reader />);
