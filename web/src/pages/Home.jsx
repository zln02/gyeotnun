/**
 * S1 - 홈: 확인 시작 + 오늘의 훈련
 * 담당: 팀원 E
 *
 * 시니어 UX 원칙
 *  - 첫 화면에 버튼은 3개 이하. 무엇을 눌러야 할지 고민할 여지를 없앤다.
 *  - '사진 확인'이 가장 크고 맨 위에 있다. 실제 사용의 90%가 카톡 캡처다.
 *  - 안내 문구는 명령형이 아니라 초대형("~해 보세요")으로 쓴다.
 *
 * ★ 2026-08 Figma 이식(1차): 사진/문자 입력을 "안내 → 선택/입력 → 미리 보고 확인"
 *   3단계 모달로 바꿨다(곁눈(figma)/src/app/screens/home.tsx 의 CaptureGuide/
 *   StepGuide/ModalShell 을 plain CSS 로 옮김, styles.css 의 "S1 홈 - Figma 이식"
 *   절 참고). API 호출(createCheck)·상태 흐름(start)·계측(logClick/logError)·
 *   공유 수신(share=1) 로직은 이식 전과 동일하다.
 *
 * ★ 2026-08 Figma 이식(2차): 위 모달 로직은 그대로 두고, 화면 상단(헤더·히어로
 *   카드·확인 카드 3개·SNS 안내·포인트 배너)과 하단 고정 네비게이션을 새 Figma
 *   화면 그대로 새로 짰다(styles.css "S1 홈 - 신규 레이아웃" 절 참고). 393x852
 *   고정 좌표는 가져오지 않고 Flex 로 재구성했다 - 다른 폰 크기에서도 깨지지
 *   않아야 하기 때문. "링크 확인" 카드는 기존에 UI가 없던 createCheck({link})
 *   경로를 문자 모달과 같은 패턴으로 새로 노출한 것이다(백엔드는 이미 지원).
 *
 * ★ 2026-08 이름 개인화: 헤더의 "OO 님의 곁눈"을 실제로 채우기 위해, 기기에만
 *   저장되는(회원가입 없음) 이름 입력을 추가했다(api.js 의 getDisplayName/
 *   setDisplayName). deviceId() 는 원래 "이름을 받지 않기 위한" 무작위 값이라는
 *   원칙을 그대로 두고, 이름은 완전히 별개의 선택 항목으로 로컬에만 둔다.
 *   서버에는 보내지 않는다. 처음 방문했고 아직 이름/건너뛰기 기록이 없을 때만
 *   한 번 물어보고, 이후엔 헤더 제목을 눌러 언제든 다시 바꿀 수 있게 했다.
 */
import { useEffect, useRef, useState } from 'react'
import { getDisplayName, setDisplayName } from '../api.js'
import { STATIC_DEMO } from '../staticDemo.js'
import { logClick, logError } from '../events.js'
import { withCode } from '../errorCodes.js'
import BottomNav from '../components/BottomNav.jsx'

import envelopeImg from '../assets/home/envelope.png'
import icPhoto from '../assets/home/ic_photo.png'
import icLink from '../assets/home/ic_link.png'
import icSms from '../assets/home/ic_sms.png'
import icPencil from '../assets/home/ic_pencil.svg'
import icBell from '../assets/home/ic_bell.svg'
import icChevron from '../assets/home/ic_chevron.svg'
// ★ 2026-08-15 Figma 이식: 모달 버튼의 이모지(✓ 🖼️ →)를 아이콘으로 교체한다.
//   이모지는 안드로이드·iOS·삼성 순정 브라우저가 각자 다른 그림으로 그려서
//   기기마다 버튼 모양이 달라졌다. SVG 로 고정한다.
import buttonCheckIcon from '../assets/home/button-check.svg'
import photoSelectIcon from '../assets/home/photo-select.svg'

const SCREEN = 'S1'

// Web Share Target(sw.js)이 공유받은 이미지를 담아 두는 캐시 위치.
// manifest.json 의 share_target.action("/share")과 sw.js 가 같은 이름을 쓴다.
const SHARE_CACHE = 'gyeotnun-share-v1'
const SHARE_KEY = '/__shared-image'

function StepGuide({ steps }) {
  return (
    <ol className="step-guide" aria-label="이용 순서 안내">
      {steps.map((step, i) => (
        <li key={step}>
          <span className="step-badge" aria-hidden="true">{i + 1}</span>
          <p className="step-text">{step}</p>
        </li>
      ))}
    </ol>
  )
}

function CaptureGuide() {
  return (
    <figure className="capture-guide" aria-label="화면 사진 찍는 방법">
      <div className="img-wrap">
        <picture>
          <source srcSet="/capture-guide.webp" type="image/webp" />
          <img
            src="/capture-guide.png"
            width="290"
            height="142"
            alt="음량 낮추기 버튼과 측면 버튼 위치를 표시한 휴대폰 그림"
            decoding="async"
          />
        </picture>
      </div>
      <figcaption>오른쪽의 두 버튼을 함께 눌러요.</figcaption>
    </figure>
  )
}

/** 모달 공용 뼈대 - 배경을 눌러도, X 버튼을 눌러도 onClose 가 불린다. */
function ModalShell({ label, eyebrow, title, onClose, children, footer }) {
  return (
    <div className="modal-backdrop" role="presentation" onClick={onClose}>
      <section
        role="dialog"
        aria-modal="true"
        aria-label={label}
        className="modal-shell"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="modal-head">
          <div style={{ minWidth: 0 }}>
            <p className="modal-eyebrow">{eyebrow}</p>
            <h2 className="modal-title">{title}</h2>
          </div>
          <button type="button" onClick={onClose} aria-label="닫기" className="modal-close">✕</button>
        </div>
        <div className="modal-body">{children}</div>
        <div className="modal-footer">{footer}</div>
      </section>
    </div>
  )
}

function HomeHeader({ displayName, onEditName, onBell }) {
  return (
    <div className="home-header">
      <div>
        <p className="home-eyebrow">오늘도 스스로 확인하는 시간</p>
        <button
          type="button"
          className="home-title-btn"
          onClick={onEditName}
          aria-label={displayName ? '이름 바꾸기' : '이름 입력하기'}
        >
          <h1 className="home-title">{displayName ? `${displayName} 님의 곁눈` : '나의 곁눈'}</h1>
          <img src={icPencil} width="14" height="14" alt="" aria-hidden="true" className="home-title-edit" />
        </button>
      </div>
      {/* 종 그림만 있으면 무슨 버튼인지 못 알아보신다 - 글자를 같이 낸다 */}
      <button type="button" className="home-bell" aria-label="알림" onClick={onBell}>
        <img src={icBell} width="20" height="20" alt="" aria-hidden="true" />
        <span>알림</span>
      </button>
    </div>
  )
}

function HeroCard({ onLearn }) {
  return (
    <div className="hero-wrap">
      <section className="hero-card">
        <img src={envelopeImg} className="hero-illust" width="87" height="87" alt="" aria-hidden="true" />
        <div className="hero-copy">
          <h2 className="hero-title">지원금 문자,<br />어디부터 볼까요?</h2>
          <p className="hero-sub">공식 출처와 조건을 함께 찾아봐요.</p>
        </div>
      </section>
      {/* ★ 2026-08-15: 여기 있던 'G 120' 배지를 뺐다. 포인트 제도가 어디에도 없다 -
          서버에도, 이 기기에도 포인트를 세는 곳이 없다. 받지 못할 보상을 걸어
          훈련을 누르게 만드는 셈이라, 곁눈이 막으려는 수법을 곁눈이 쓰는 게 된다.
          포인트 API 가 실제로 생기면 그때 되살린다. */}
      <button type="button" className="hero-cta" onClick={onLearn}>
        <span>오늘의 훈련</span>
      </button>
    </div>
  )
}

/**
 * ★ 2026-08-15 Figma 이식: 카드에서 설명 줄("클릭하여 사진 선택하기")을 뺐다.
 *   대신 아이콘을 종류별로 키워(iconClass) 사진·링크·문자를 그림으로 구분한다.
 *   제목만 남아 한 줄이 되면서 카드 높이가 낮아지고 세 장이 한 눈에 들어온다.
 */
function ConfirmCard({ icon, iconClass, title, onClick }) {
  return (
    <button type="button" className="confirm-card" onClick={onClick}>
      <img src={icon} className={`confirm-card-icon ${iconClass}`} alt="" aria-hidden="true" />
      <span className="confirm-card-text">
        <b className="confirm-card-title">{title}</b>
      </span>
      <span className="confirm-card-arrow" aria-hidden="true">
        <img src={icChevron} width="10" height="10" alt="" />
      </span>
    </button>
  )
}

function ConfirmCluster({ onPhoto, onLink, onText }) {
  return (
    <section className="confirm-cluster" aria-label="확인 방법 고르기">
      <div className="confirm-cards">
        <ConfirmCard icon={icPhoto} iconClass="confirm-card-icon--photo" title="사진 확인" onClick={onPhoto} />
        <ConfirmCard icon={icLink} iconClass="confirm-card-icon--link" title="링크 확인" onClick={onLink} />
        <ConfirmCard icon={icSms} iconClass="confirm-card-icon--sms" title="문자 확인" onClick={onText} />
      </div>
    </section>
  )
}

/**
 * ★★ 2026-08-15: PointBanner 를 삭제했다 ★★
 *   여기 있던 문장은 이랬다.
 *     "방금 전 · 순자 님이 의심스러운 결제를 멈추고 280,000원을 지켜 30 포인트를 받았어요."
 *   이 중 사실인 것은 하나도 없다. 일어나지 않은 사건, 있지도 않은 금액,
 *   존재하지 않는 포인트다. 게다가 사용자 이름을 넣어 "당신이 한 일"처럼 읽힌다.
 *   곁눈은 "서버가 실제로 관찰한 것만 화면에 낸다"는 원칙 위에 서 있는 서비스다.
 *   지어낸 성과로 사람을 안심시키는 건, 지어낸 위협으로 겁주는 것과 같은 종류의
 *   거짓말이다. 포인트·적립 내역 API 가 실제로 생기면 그때 실제 값으로 되살린다.
 *   (관련 CSS: .point-banner / .point-g-badge / .point-text 도 함께 지웠다.)
 */

function StaticDemoHome({ onSubmit, onTraining }) {
  const arrow = (
    <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.3" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M4 12h16m-7-7 7 7-7 7" />
    </svg>
  )
  return (
    <main className="portfolio-demo-home">
      <header className="demo-masthead">
        <div>
          <img src={import.meta.env.BASE_URL + 'logo-192.png'} width="48" height="48" alt="" />
          <strong>곁눈</strong>
          <span>예시 체험</span>
        </div>
        <a href="watch.html">
          <svg width="23" height="23" viewBox="0 0 24 24" fill="none" aria-hidden="true">
            <circle cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="1.8" />
            <path d="M10 7.5v9l7-4.5z" fill="currentColor" />
          </svg>
          시연 영상
        </a>
      </header>

      <div className="demo-intro">
        <div>
          <h1>이 문자, 어디부터<br /><em>확인할까요?</em></h1>
          <p>곁눈은 진위를 판정하지 않아요.<br />예시로 확인하는 법을 함께 배워요.</p>
        </div>
        <svg className="demo-letter" viewBox="0 0 360 250" fill="none" aria-hidden="true">
          <ellipse cx="181" cy="225" rx="129" ry="11" fill="#C1E5D2" />
          <g transform="rotate(-8 156 124)">
            <path d="M48 93 143 21q14-10 28 0l94 72v108q0 13-13 13H61q-13 0-13-13z" fill="#196F51" />
            <rect x="69" y="53" width="175" height="147" rx="14" fill="white" />
            <path d="M98 84h54m-54 24h92" stroke="#88BEA7" strokeWidth="11" strokeLinecap="round" />
            <path d="m48 93 108 69 109-69v108q0 13-13 13H61q-13 0-13-13z" fill="#4FB88E" />
            <path d="m50 208 94-64q12-8 24 0l95 64q-4 6-12 6H62q-8 0-12-6" fill="#24946C" />
          </g>
          <g strokeLinecap="round">
            <path d="m269 163 47 45" stroke="#124635" strokeWidth="24" />
            <path d="m287 180 29 28" stroke="#FFB936" strokeWidth="25" />
            <circle cx="230" cy="126" r="57" fill="#F8FFFC" fillOpacity=".95" stroke="#124635" strokeWidth="12" />
            <path d="M201 104q9-13 25-14" stroke="#BBE5D3" strokeWidth="7" />
            <path d="M216 119v8m28-8v8m-25 14q11 10 22 0" stroke="#124635" strokeWidth="7" />
            <path d="m45 65-18-9m36-10L52 27m236 41 17-13m-30-4 7-20" stroke="#FFB52B" strokeWidth="8" />
          </g>
        </svg>
      </div>

      <div className="portfolio-demo-notice" role="note">
        <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
          <rect x="4" y="10" width="16" height="11" rx="3" />
          <path d="M7 10V7a5 5 0 0 1 10 0v3m-5 4v3" />
        </svg>
        <div>
          <strong>실제 문자나 사진을 받지 않아요.</strong>
          <p>미리 만든 예시와 답변만 보여 드려요. 사진 속 글자 읽기, 인터넷 검색, AI 분석은 하지 않아요.</p>
        </div>
      </div>

      <div className="demo-choices">
        <button type="button" className="portfolio-demo-primary" aria-labelledby="demo-first demo-example" aria-describedby="demo-example-detail"
          onClick={() => onSubmit({ text: '★긴급★ 65세 이상 어르신 전원 매달 40만원 지급 확정! 신청 안 하면 못 받습니다.' })}>
          <span className="demo-topic" id="demo-first">
            <svg width="32" height="32" viewBox="0 0 32 32" fill="none" aria-hidden="true">
              <path d="M3 12a9 9 0 0 1 9-9h8a9 9 0 0 1 9 9v4a9 9 0 0 1-9 9h-8l-7 5 1-8a9 9 0 0 1-3-6z" fill="#ADEACF" />
              <path d="M10 12h12m-12 5h7" stroke="#14563B" strokeWidth="2.5" strokeLinecap="round" />
            </svg>
            지원금 안내 문자
          </span>
          <span id="demo-example-detail">“누구나 매달 지원금을 받는다”는 문구를 보고 출처와 지급 조건을 살펴봐요.</span>
          <span className="demo-action" id="demo-example">예시 문자 확인하기 {arrow}</span>
        </button>

        <button type="button" className="portfolio-demo-secondary" aria-labelledby="demo-second demo-practice" aria-describedby="demo-practice-detail" onClick={onTraining}>
          <span className="demo-topic" id="demo-second">
            <svg width="32" height="32" viewBox="0 0 32 32" fill="none" aria-hidden="true">
              <circle cx="16" cy="16" r="14" fill="#FFE19B" />
              <path d="M16 8v9l5 3" stroke="#704208" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
            의심스러운 부분 찾기
          </span>
          <span id="demo-practice-detail">효도지원금 문자를 읽고 네 단계에 걸쳐 직접 답을 골라 봐요.</span>
          <span className="demo-action" id="demo-practice">5분 훈련 시작하기 {arrow}</span>
        </button>
      </div>

      <footer className="demo-footer">
        <div>Second Look 팀 · 포트폴리오 시연<br />제8회 K-디지털 트레이닝 해커톤 아이디어상</div>
        <a className="portfolio-demo-repo" href="https://github.com/zln02/gyeotnun" target="_blank" rel="noopener noreferrer">
          코드·실측 기록 보기 <span aria-hidden="true">↗</span><span className="demo-new-window"> (새 창)</span>
        </a>
      </footer>
    </main>
  )
}

export default function Home({ onSubmit, notice, onTraining }) {
  if (STATIC_DEMO) return <StaticDemoHome onSubmit={onSubmit} onTraining={onTraining} />
  const fileRef = useRef(null)
  const [busy, setBusy] = useState(false)
  // ★ notice: 업로드가 실패해 '확인 중' 화면에서 홈으로 되돌아온 경우, App 이
  //   실패 안내를 들려 보낸다. 홈이 새로 마운트되므로 초기값으로 받아야 한다.
  const [error, setError] = useState(notice?.kind === 'error' ? notice.message : '')
  // status:"failed" 는 네트워크 오류가 아니라 서버가 "처리는 됐지만 못 읽었다"고
  // 알려 준 정상 응답이다(10MB 초과, 사진 인식 실패 등). catch 가 아니라 여기서 구분한다.
  const [failMessage, setFailMessage] = useState(notice?.kind === 'fail' ? notice.message : '')

  // ---- 사진 모달 상태 ----
  const [photoOpen, setPhotoOpen] = useState(false)
  const [previewUrl, setPreviewUrl] = useState(null)
  const [previewFile, setPreviewFile] = useState(null)

  // ---- 문자 모달 상태 ----
  const [textOpen, setTextOpen] = useState(false)
  const [textDraft, setTextDraft] = useState('')
  const [textConfirmed, setTextConfirmed] = useState(null)

  // ---- 링크 모달 상태 (2026-08 Figma 이식 2차에서 신규 추가 - API는 기존 것) ----
  const [linkOpen, setLinkOpen] = useState(false)
  const [linkDraft, setLinkDraft] = useState('')
  const [linkConfirmed, setLinkConfirmed] = useState(null)

  // ---- 하단 네비 "준비 중" 안내 ----
  const [navToast, setNavToast] = useState('')
  const navToastTimer = useRef(null)
  useEffect(() => () => window.clearTimeout(navToastTimer.current), [])

  // ---- 이름 입력 (2026-08, 기기에만 저장 - 회원가입 아님) ----
  const [displayName, setDisplayNameValue] = useState(() => getDisplayName())
  const [nameOpen, setNameOpen] = useState(false)
  const [nameDraft, setNameDraft] = useState('')
  useEffect(() => {
    // 처음 방문(이름도 없고, "나중에" 누른 기록도 없을 때)에만 한 번 먼저 물어본다.
    if (!displayName && !localStorage.getItem('gyeotnun_name_skipped')) {
      setNameDraft('')
      setNameOpen(true)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  /**
   * ★ 실제 요청은 App 이 보낸다(onSubmit).
   *   이 화면은 요청을 보내자마자 '확인 중' 화면으로 바뀌면서 언마운트되는데,
   *   요청 주인이 여기 있으면 타임아웃 뒤 '다시 시도'·'그만두기'를 붙일 데가
   *   없어진다(이미 사라진 컴포넌트라서). 그래서 요청 소유권만 App 으로 옮겼다.
   */
  function start(payload) {
    setBusy(true)
    setError('')
    setFailMessage('')
    onSubmit(payload)
  }

  // ★ 카카오톡 등에서 '공유 → 곁눈'으로 들어온 경우: sw.js 가 이미지를 캐시에 넣고
  //   '/?share=1' 로 리다이렉트해 온다. 여기서 꺼내 S1 업로드 흐름 그대로 이어붙인다.
  //   지원하지 않는 브라우저(caches 없음)나 캐시에 아무것도 없으면 안내만 하고
  //   넘어간다 - 이 경로가 실패해도 '사진으로 확인하기' 버튼은 항상 그대로 동작해야 한다.
  //   ★ 2026-08 실측: 공유 목록에 곁눈이 뜨고 눌러서 열리기까지는 되는데(관문 통과)
  //   OS/브라우저 조합에 따라 실제 파일이 아예 첨부되지 않고 열리는 경우가 있었다
  //   (manifest.json 의 accept 에 확장자 누락이 원인 - 고쳤지만, 조용히 실패하면
  //   사용자는 원인을 알 길이 없으므로 실패 시 안내 문구 + 계측을 남긴다).
  useEffect(() => {
    const params = new URLSearchParams(window.location.search)
    if (params.get('share') !== '1') return
    window.history.replaceState({}, '', window.location.pathname)
    if (!('caches' in window)) return
    ;(async () => {
      try {
        const cache = await caches.open(SHARE_CACHE)
        const res = await cache.match(SHARE_KEY)
        if (!res) {
          logError(SCREEN, 'IN-003')
          setFailMessage(withCode('공유된 사진을 받지 못했습니다. 아래 "사진으로 확인하기"로 다시 시도해 주세요.', 'IN-003'))
          return
        }
        const blob = await res.blob()
        await cache.delete(SHARE_KEY)
        const file = new File([blob], 'shared-image.jpg', { type: blob.type || 'image/jpeg' })
        start({ image: file })
      } catch (e) {
        logError(SCREEN, 'IN-003')
        setFailMessage(withCode('공유된 사진을 받지 못했습니다. 아래 "사진으로 확인하기"로 다시 시도해 주세요.', 'IN-003'))
      }
    })()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  // 모달을 벗어날 때(닫기/성공 제출) 미리보기 objectURL 을 반드시 정리한다.
  useEffect(() => () => { if (previewUrl) URL.revokeObjectURL(previewUrl) }, [previewUrl])

  function resetPhotoPreview() {
    setPreviewUrl((prev) => { if (prev) URL.revokeObjectURL(prev); return null })
    setPreviewFile(null)
    if (fileRef.current) fileRef.current.value = ''
  }
  function openPhotoModal() { logClick(SCREEN, 'photo_upload'); setPhotoOpen(true) }
  function closePhotoModal() { logClick(SCREEN, 'photo_modal_close'); setPhotoOpen(false); resetPhotoPreview() }
  function pickPhoto() { fileRef.current?.click() }
  function handleFileChange(e) {
    const file = e.target.files?.[0]
    if (!file) return
    setPreviewUrl((prev) => { if (prev) URL.revokeObjectURL(prev); return URL.createObjectURL(file) })
    setPreviewFile(file)
  }
  function retryPhoto() { logClick(SCREEN, 'photo_retry'); resetPhotoPreview() }
  function confirmPhoto() {
    logClick(SCREEN, 'photo_confirm')
    const file = previewFile
    setPhotoOpen(false)
    resetPhotoPreview()
    start({ image: file })
  }

  function openTextModal() { logClick(SCREEN, 'paste_text_toggle'); setTextDraft(''); setTextConfirmed(null); setTextOpen(true) }
  function closeTextModal() { logClick(SCREEN, 'text_modal_close'); setTextOpen(false); setTextDraft(''); setTextConfirmed(null) }
  function reviewText() { logClick(SCREEN, 'text_review'); setTextConfirmed(textDraft.trim()) }
  function retryText() { logClick(SCREEN, 'text_retry'); setTextDraft(''); setTextConfirmed(null) }
  function confirmText() {
    logClick(SCREEN, 'submit_text')
    const value = textConfirmed
    setTextOpen(false)
    setTextDraft('')
    setTextConfirmed(null)
    start({ text: value })
  }

  function openLinkModal() { logClick(SCREEN, 'link_upload_toggle'); setLinkDraft(''); setLinkConfirmed(null); setLinkOpen(true) }
  function closeLinkModal() { logClick(SCREEN, 'link_modal_close'); setLinkOpen(false); setLinkDraft(''); setLinkConfirmed(null) }
  function reviewLink() { logClick(SCREEN, 'link_review'); setLinkConfirmed(linkDraft.trim()) }
  function retryLink() { logClick(SCREEN, 'link_retry'); setLinkDraft(''); setLinkConfirmed(null) }
  function confirmLink() {
    logClick(SCREEN, 'submit_link')
    const value = linkConfirmed
    setLinkOpen(false)
    setLinkDraft('')
    setLinkConfirmed(null)
    start({ link: value })
  }

  function showNavToast(msg) {
    setNavToast(msg)
    window.clearTimeout(navToastTimer.current)
    navToastTimer.current = window.setTimeout(() => setNavToast(''), 2200)
  }
  function handleNavTap(key) {
    logClick(SCREEN, `nav_${key}`)
    if (key === 'home') { window.scrollTo({ top: 0, behavior: 'smooth' }); return }
    if (key === 'learn') { onTraining(); return }
    if (key === 'fab') { openPhotoModal(); return }
    // ★ 성장/내 정보: 아직 화면이 없다 - 새 화면을 만들지 말고 "준비 중" 안내만
    showNavToast('준비 중입니다')
  }
  function handleBell() {
    logClick(SCREEN, 'notification_bell')
    showNavToast('준비 중입니다')
  }

  function openNameModal() {
    logClick(SCREEN, displayName ? 'name_edit_open' : 'name_prompt_open')
    setNameDraft(displayName)
    setNameOpen(true)
  }
  function skipNameModal() {
    logClick(SCREEN, 'name_skip')
    localStorage.setItem('gyeotnun_name_skipped', '1')
    setNameOpen(false)
  }
  function confirmNameModal() {
    logClick(SCREEN, 'name_confirm')
    const saved = setDisplayName(nameDraft)
    setDisplayNameValue(saved)
    localStorage.removeItem('gyeotnun_name_skipped')
    setNameOpen(false)
  }

  return (
    <>
      <HomeHeader displayName={displayName} onEditName={openNameModal} onBell={handleBell} />

      {failMessage && (
        <div className="error-box">
          <p>{failMessage}</p>
          {/* ★ 10MB 초과 · 인식 실패 공통 안내: 문자 직접 입력 경로로 바로 넘겨준다 */}
          <button
            className="btn figma-outline"
            style={{ marginTop: 12 }}
            onClick={() => { logClick(SCREEN, 'retry_as_text'); setFailMessage(''); openTextModal() }}
          >
            <span aria-hidden="true">⌨️</span> 글로 입력하기
          </button>
        </div>
      )}
      {error && <div className="error-box">{error}</div>}

      <HeroCard onLearn={() => { logClick(SCREEN, 'hero_to_training'); onTraining() }} />

      <ConfirmCluster
        onPhoto={busy ? undefined : openPhotoModal}
        onLink={busy ? undefined : openLinkModal}
        onText={busy ? undefined : openTextModal}
      />

      {/* 하단 고정 네비 아래에 콘텐츠가 가리지 않도록 여백 확보 */}
      <div aria-hidden="true" style={{ height: 110 }} />
      {/* ★ 짧은 화면(360x800 등)에서는 마지막 요소가 하단 네비 뒤로 일부만 비치며
          글자가 잘려 보이는("깨진" 것처럼 보이는) 문제가 있었다 - 기기별 여백을
          딱 맞추는 대신, 네비 위에 배경색으로 자연스럽게 페이드되는 막을 깔아
          어떤 화면 크기에서도 텍스트가 어중간하게 잘려 보이지 않게 했다. */}
      <div className="bottom-scrim" aria-hidden="true" />
      <BottomNav active="home" onTap={handleNavTap} />
      <div className="nav-toast-wrap" aria-live="polite">
        {navToast && <div className="nav-toast">{navToast}</div>}
      </div>

      {photoOpen && (
        <ModalShell
          label="사진으로 내용 확인하기"
          eyebrow={previewUrl ? '사진 살펴보기' : '사진으로 살펴보기'}
          title={previewUrl ? '이 사진으로 이어갈까요?' : '화면 사진을 찍어주세요'}
          onClose={closePhotoModal}
          footer={previewUrl ? (
            <div className="modal-actions-2">
              <button type="button" className="action-secondary" onClick={retryPhoto}>
                <span aria-hidden="true">↺</span> 다시 고르기
              </button>
              <button type="button" className="action-primary" onClick={confirmPhoto}>
                <img className="action-primary-check-icon" src={buttonCheckIcon} width="21" height="21" alt="" aria-hidden="true" />
                <span>네, 맞아요</span>
              </button>
            </div>
          ) : (
            <button type="button" className="action-primary" onClick={pickPhoto}>
              <img src={photoSelectIcon} width="23" height="23" alt="" aria-hidden="true" />
              <span>사진 선택하기</span>
            </button>
          )}
        >
          {!previewUrl ? (
            <>
              <CaptureGuide />
              <StepGuide steps={[
                '"찰칵" 소리가 나면 화면 사진이 저장돼요.',
                '아래 사진 선택하기 버튼을 눌러 방금 찍은 사진을 골라요.',
              ]} />
            </>
          ) : (
            <>
              <div className="photo-preview">
                <img src={previewUrl} alt="선택한 화면 사진 미리보기" />
              </div>
              <StepGuide steps={['카카오톡 화면 사진이 맞나요?', '살펴볼 내용이 맞나요?']} />
            </>
          )}
        </ModalShell>
      )}

      {textOpen && (
        <ModalShell
          label="문자로 내용 확인하기"
          eyebrow="문자로 살펴보기"
          title={textConfirmed !== null ? '이 내용으로 이어갈까요?' : '받은 문자를 붙여넣어 주세요'}
          onClose={closeTextModal}
          footer={textConfirmed !== null ? (
            <div className="modal-actions-2">
              <button type="button" className="action-secondary" onClick={retryText}>
                <span aria-hidden="true">↺</span> 다시 입력
              </button>
              <button type="button" className="action-primary" onClick={confirmText}>
                <img className="action-primary-check-icon" src={buttonCheckIcon} width="21" height="21" alt="" aria-hidden="true" />
                <span>네, 맞아요</span>
              </button>
            </div>
          ) : (
            <button type="button" className="action-primary" disabled={!textDraft.trim()} onClick={reviewText}>
              <img className="action-primary-check-icon" src={buttonCheckIcon} width="21" height="21" alt="" aria-hidden="true" />
              <span>입력한 내용 보기</span>
            </button>
          )}
        >
          {textConfirmed === null ? (
            <>
              <div className="input-hint">
                <span aria-hidden="true">💬</span>
                <p style={{ margin: 0 }}>받은 문자 내용을 그대로 옮겨주세요.</p>
              </div>
              <StepGuide steps={[
                '받은 문자를 길게 눌러 전체 내용을 복사해요.',
                '아래 빈칸을 누르고 붙여넣어 주세요.',
                '입력한 내용 보기 버튼을 눌러주세요.',
              ]} />
              <label style={{ display: 'block', marginTop: 18 }}>
                <span style={{ display: 'block', marginBottom: 8, fontSize: 19, fontWeight: 800, color: 'var(--fg-ink-title)' }}>받은 문자</span>
                <textarea
                  className="textarea"
                  value={textDraft}
                  onChange={(e) => setTextDraft(e.target.value)}
                  placeholder="받은 문자 내용을 여기에 붙여넣으세요."
                />
              </label>
            </>
          ) : (
            <>
              <div className="confirm-box">{textConfirmed}</div>
              <StepGuide steps={['위에 적힌 내용을 천천히 읽어보세요.', '처음 받은 문자와 같은지 살펴보세요.']} />
            </>
          )}
        </ModalShell>
      )}

      {linkOpen && (
        <ModalShell
          label="링크로 내용 확인하기"
          eyebrow="링크로 살펴보기"
          title={linkConfirmed !== null ? '이 주소로 이어갈까요?' : '받은 주소를 붙여넣어 주세요'}
          onClose={closeLinkModal}
          footer={linkConfirmed !== null ? (
            <div className="modal-actions-2">
              <button type="button" className="action-secondary" onClick={retryLink}>
                <span aria-hidden="true">↺</span> 다시 입력
              </button>
              <button type="button" className="action-primary" onClick={confirmLink}>
                <img className="action-primary-check-icon" src={buttonCheckIcon} width="21" height="21" alt="" aria-hidden="true" />
                <span>네, 맞아요</span>
              </button>
            </div>
          ) : (
            <button type="button" className="action-primary" disabled={!linkDraft.trim()} onClick={reviewLink}>
              <img className="action-primary-check-icon" src={buttonCheckIcon} width="21" height="21" alt="" aria-hidden="true" />
              <span>입력한 주소 보기</span>
            </button>
          )}
        >
          {linkConfirmed === null ? (
            <>
              <div className="input-hint">
                <span aria-hidden="true">🔗</span>
                <p style={{ margin: 0 }}>받은 문자나 게시글 속 주소를 그대로 옮겨주세요.</p>
              </div>
              <StepGuide steps={[
                '받은 주소를 길게 눌러 복사해요.',
                '아래 빈칸을 누르고 붙여넣어 주세요.',
                '입력한 주소 보기 버튼을 눌러주세요.',
              ]} />
              <label style={{ display: 'block', marginTop: 18 }}>
                <span style={{ display: 'block', marginBottom: 8, fontSize: 19, fontWeight: 800, color: 'var(--fg-ink-title)' }}>받은 주소</span>
                <textarea
                  className="textarea"
                  style={{ minHeight: 80 }}
                  value={linkDraft}
                  onChange={(e) => setLinkDraft(e.target.value)}
                  placeholder="https:// 로 시작하는 주소를 여기에 붙여넣으세요."
                  inputMode="url"
                />
              </label>
            </>
          ) : (
            <>
              <div className="confirm-box">{linkConfirmed}</div>
              <StepGuide steps={['위에 적힌 주소가 맞는지 살펴보세요.', '처음 받은 주소와 같은지 확인해요.']} />
            </>
          )}
        </ModalShell>
      )}

      {nameOpen && (
        <ModalShell
          label="이름 입력"
          eyebrow="곁눈 사용"
          title={displayName ? '이름을 바꿔볼까요?' : '이름을 알려주시겠어요?'}
          onClose={() => { logClick(SCREEN, 'name_modal_close'); setNameOpen(false) }}
          footer={
            <div className="modal-actions-2">
              {displayName ? (
                <button type="button" className="action-secondary" onClick={() => { logClick(SCREEN, 'name_modal_close'); setNameOpen(false) }}>
                  취소
                </button>
              ) : (
                <button type="button" className="action-secondary" onClick={skipNameModal}>
                  나중에 할게요
                </button>
              )}
              <button type="button" className="action-primary name-confirm-action" disabled={!nameDraft.trim()} onClick={confirmNameModal}>
                <img className="action-primary-check-icon" src={buttonCheckIcon} width="21" height="21" alt="" aria-hidden="true" />
                <span>이렇게 부를게요</span>
              </button>
            </div>
          }
        >
          <div className="input-hint">
            <span aria-hidden="true">😊</span>
            <p style={{ margin: 0 }}>이 기기에만 저장돼요. 화면 위 이름을 눌러 언제든 바꿀 수 있어요.</p>
          </div>
          <label style={{ display: 'block', marginTop: 18 }}>
            <span style={{ display: 'block', marginBottom: 8, fontSize: 19, fontWeight: 800, color: 'var(--fg-ink-title)' }}>부를 이름</span>
            <input
              type="text"
              className="name-input"
              value={nameDraft}
              onChange={(e) => setNameDraft(e.target.value)}
              placeholder="예) 순자"
              maxLength={12}
              autoFocus
            />
          </label>
        </ModalShell>
      )}

      <input ref={fileRef} type="file" accept="image/*" style={{ display: 'none' }} onChange={handleFileChange} />
    </>
  )
}
