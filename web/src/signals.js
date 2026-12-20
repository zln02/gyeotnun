// This is a reading aid. A missing cue never means that a message is authentic.
// Match small clauses independently so that a warning does not hide a later request.
export const MAX = 1500;
const url =
  /(?:\b(?:https?|hxxps?):\/\/|www\.|(?:[a-z0-9-]{1,63}\.)+(?:invalid|example|test|com|net|org|kr|co|me|ly|io|app|link|xyz|info|shop|site|online|cc|top|to|click|biz|dev|ai|page|gl)\b)[^\s<>"'‘’가-힣]*/iu;
const rules = {
  secret:
    /(?:인증(?:번호|코드|문자|숫자|키)|비밀(?:번호|키)|비번|보안(?:카드|코드|번호)|신분증|주민(?:등록)?번호|주민증|면허증|여권|계좌정보|카드(?:번호|정보|사진)|통장사본|otp|cvc|개인정보).{0,21}?(?:입력|회신|전달|보내|보내기|보내달|보내줘|보내세|송부|제출|제공|공유|전송|답장|알려|요청|요구|첨부|적어|기입|촬영|올려|불러|말해|등록|찍어)/iu,
  app: /(?:원격(?:접속|지원|제어|조종|연결|조작)|화면공유)(?:.{0,16}(?:허용|승인|요청|요구|켜|수락|동의|진행|연결|설치|해주|해달|부탁|하세))|(?:앱|어플|애플리케이션|프로그램|소프트웨어|파일|apk|어플리케이션).{0,16}?(?:설치|다운로드|내려받|깔아)|(?:설치|다운로드|원격(?:제어|조작)|화면공유)(?:를|를위해|을|버튼을?|항목을?|설정을?|권한을?)?(?:진행해|선택|클릭|눌러|누르|허락|허용|승인|활성화|하세|하셔|해줘|해주|해달|부탁|요청|동의|수락|바랍|해야)|(?:기기|휴대폰|컴퓨터|노트북|전화기|스마트폰|태블릿|단말기|폰|pc)(?:에|으로|에서).{0,17}?(?:깔아|설치|내려받|다운로드)|깔아(?:줘|주세|주시|달라|야해)|(?:기기|휴대폰|컴퓨터|화면|전화기|pc)(?:를|을|에)?원격으로.{0,7}?(?:제어|조작|다루|연결)/iu,
  money:
    /(?:송금|이체|입금|결제|지불|납부|선납|납입|대납|충전|정산|구매)(?:(?:을|를|해|하|해줄|하여|해줄것을|해달라|부탁|바라|진행|필요|요청|요구|유도|완료해|독촉|해서|하도록|하는|바람|하란|마쳐|해줘|하세요|바랍니다|요망|하라|해야|지시|좀|부터|먼저|바래|촉구))|(?:돈|대금|계좌|비용|수수료|금액|만원|천원|원만|원씩|상품권|현금|잔액|회비|교통비|배송비|보증금|대신|소액).{0,16}?(?:송금|이체|입금|결제|지불|납부|보내|부쳐|빌려|바꿔|넣어|충전|구매|사다)|(?:바로|즉시|당장|지금|까지|안에|오늘|우선|먼저|빨리|급히|대신|긴급).{0,8}?(?:입금|송금|이체|결제|납부)/u,
  contact:
    /(?:새(?:로운)?(?:휴대폰|전화|연락처|번호|핸드폰|메신저|계정|채팅|카톡|대화방)|다른(?:전화|번호|연락처|대화|채팅|메신저|앱|계정)|바뀐|변경된|아래(?:의)?(?:전화|번호|연락처)|별도|개인톡|오픈채팅|이번호|메신저|카톡|카카오톡|채팅방|텔레그램|낯선번호|모르는번호|문자속번호|새로알려).{0,24}?(?:전화|연락|통화|문자|답장|회신|옮|이동|추가|말을걸|대화|바꿔|들어|보내|요청|요구|접속|초대|연결|이용)/u,
  urgent:
    /(?:지금(?:즉시|바로|당장|만|곧)?|즉시|당장|급히|급하게|곧바로|빨리|서둘|서두르|지체없이|긴급|급해|오늘(?:중|내|안에|까지|만|마감)|금일(?:중|내|까지)|마감(?:이)?임박|곧마감|마감직전|기한임박|남지않|시간이없|(?:\d+|몇|십|오|한|두)(?:분|시간)(?:이?내|안에|밖에|후면|후정지|남았|안으로|이?지나면)|오늘.{1,6}시까지|늦으면|안하면.{0,5}(?:정지|취소|차단|불이익))/u,
};
const denial =
  /(?:지(?:마시|마세|말고|말라|않아도|않습)|필요(?:가)?없|적(?:이)?없|하지(?:마|않)|하지도마|하지말|말아|금지|불필요|허용하지|차단했|차단됐|거부했|거절했|필요없|필요하지않|주의(?:하|바|문|안내|$)|삼가|하지않|안해도|보내지(?:않|마|말)|누르지|열지마|알려주지|해선안|하면안|요청없|요구없|피하세|거절하|응하지|조심하|계시지않|요청한적없|받지않|요청이없|정지되지않|금합니다)/u;
const completed =
  /(?:이미설치|되어있|설치해두었|끝났|완료했|확정|승인(?:이)?완료|정상처리|하셨|되었|됐습니다|받았|완료(?:되|했|안내|알림|함|입니다|되었습니다|$)|취소완료|마쳤|발급됐|처리됐|이미끝|종료되|마감되|마감됐|지났|마감했|지난주|어제마감|지급완료|실행내역|배송중|완료된|종료했)/u;
const routine =
  /(?:열립니다|개최됩|진행중입|하고있습|예정입|부재중전화|시작합니|그대로사용|변동없|안내(?:문|드립|입니다|사항|해요|만|$)|알림|공지|발송|배달|배송|수령|도착|처리결과|내역|결제승인|입금확인|신청확인|예약(?:일|이|을|내용|하신|일정|확인|하셨|시간)|진행됩니다|정기점검|예정|휴무|개최|운영시간|개관|일정|변경되|안전수칙|예방|출금|승인되|접수되|이용해주셔서|정상적으로|발급|잔액|행사가|예방수칙|입니다$)/u;
const request =
  /(?:주시겠|주세|주실|주십시오|읽어보|선택해|골라|해주|해달|하라|보내|해줘|하십|해보|하세요|바랍니다|요청|재촉|요구|신청하(?!신|셨)|접속|눌러|누르|클릭|열어|입력|수정해|확인해|방문해|부탁|해야|응답|답해|마쳐|회신|갱신|행동을|통화해|연락해|접속해|서둘|지시|재촉|한정|제한|압박|재등록|유도)/u;
export function assess(raw) {
  const normalized = raw
    .normalize("NFKC")
    .replace(/[\u200B-\u200F\u202A-\u202E\u2060-\u206F\uFEFF]/gu, "")
    .toLowerCase();
  const found = new Set();
  const web = normalized.match(url);
  if (web) found.add("link");
  const cleaned = normalized.replace(new RegExp(url, "giu"), " 웹주소 ");
  const slices = cleaned
    .split(
      /[\n.!?。;·•]|(?<=마시고|않으셔도|않고|마세요|금지|불필요|말고)[,，\s]+|(?:하지만|그런데|다만|대신에)/u,
    )
    .map((s) => s.replace(/[\s“”'"‘’…:()\[\]·_-]/gu, ""))
    .filter(Boolean);
  let action = false,
    notice = false;
  for (const s of slices) {
    if (
      /(?:관련해서|관련|관하여|중으로|이내|관련해|관련내용|가능여부|확인중)$/.test(s) &&
      !request.test(s)
    )
      continue;
    const no = denial.test(s),
      done = completed.test(s),
      wants = request.test(s);
    if (no || done || routine.test(s)) notice = true;
    if (no) continue;
    if (wants && /(?:바로|곧장|당장)(?!가기|잡)/.test(s)) found.add("urgent");
    if (wants) action = true;
    for (const [id, rx] of Object.entries(rules)) {
      if (
        !rx.test(s) &&
        !(id === "money" && /(?:지시|부탁|요구|요청).{0,9}(?:입금|송금|결제|납부|이체)/.test(s))
      )
        continue;
      if (done && !wants) continue;
      if (
        id === "app" &&
        !wants &&
        /(?:설치방법|설치여부|설치상태|설치과정|안내서|이력|허용내역|기록|설치된|설치한|설치되어|설치돼|설치했던|설치되어있|설치실패|도움말|설치중|설치시각|설치일|설치파일|설치수|설치전|설치후|설치안내|불가|금합니다|권한해제)/.test(
          s,
        )
      )
        continue;
      if (id === "urgent" && !wants && routine.test(s) && !/(마감(?:이)?임박|긴급|재촉|압박)/u.test(s))
        continue;
      if (
        id === "money" &&
        /(?:영수증|입금자명|완료내역|결제일|결제금액|입금내역|결제내역|송금내역|결제취소|입금예정|입금완료|처리내역|승인내역)/u.test(
          s,
        ) &&
        !wants
      )
        continue;
      found.add(id);
    }
  }
  const priority = ["secret", "app", "money", "contact", "link", "urgent"];
  const signals = priority.filter((x) => found.has(x));
  const hasAction = signals.some((s) => !["link", "urgent"].includes(s));
  const context =
    hasAction || action || signals.includes("urgent") ? "request" : notice ? "routine" : "unclear";
  return { signals, context, topic: signals[0] ?? context };
}
export function validInput(text) {
  if (!text.trim()) return "문자를 입력하거나 아래 예시를 선택해 주세요.";
  if (text.length > MAX) return "문자가 너무 길어요. 필요한 부분만 1,500자 이내로 입력해 주세요.";
  if (!/[\p{L}\p{N}]/u.test(text)) return "읽을 수 있는 글자가 없어요. 원문과 대조해 주세요.";
  return "";
}
// Never render user-controlled URLs as anchors. Redact identifiers in the review only.
export function excerpt(text) {
  return text
    .normalize("NFKC")
    .replace(/[\u200B-\u200F\u202A-\u202E\u2060-\u206F\uFEFF]/gu, "")
    .replace(/\S+@\S+\.\S+/g, "[이메일]")
    .replace(new RegExp(url, "giu"), "[웹 주소]")
    .replace(/(?:\d[\s\-().]*){4,}/g, "[숫자] ")
    .replace(/https?:\/\//gi, "[주소] ");
}
