// This is a reading aid. A missing cue never means that a message is authentic.
// Match small clauses independently so that a warning does not hide a later request.
export const MAX = 1500;
const url =
  /(?:\b(?:https?|hxxps?):\/\/|www\.|(?:[a-z0-9-]{1,63}\.)+(?:invalid|example|test|com|net|org|kr|co|me|ly|io|app|link|xyz|info|shop|site|online|cc|top|to|click|biz|dev|ai|page|gl)\b)[^\s<>"'‘’가-힣]*/iu;
const rules = {
  secret:
    /(?:인증(?:번호|코드|문자|숫자|키)|비밀(?:번호|키)|비번|보안(?:카드|코드|번호)|신분증|주민(?:등록)?번호|주민증|면허증|여권|계좌정보|카드(?:번호|정보|사진)|통장사본|otp|cvc|개인정보).{0,21}?(?:입력|회신|전달|보내|보내기|보내달|보내줘|보내세|송부|제출|제공|공유|전송|답장|알려|요청|요구|첨부|적어|기입|촬영|올려|불러|말해|등록|찍어)/iu,
  money:
    /(?:송금|이체|입금|결제|지불|납부|선납|납입|대납|충전|정산|구매)(?:(?:을|를|해|하|해줄|하여|해줄것을|해달라|부탁|바라|진행|필요|요청|요구|유도|완료해|독촉|해서|하도록|하는|바람|하란|마쳐|해줘|하세요|바랍니다|요망|하라|해야|지시|좀|부터|먼저|바래|촉구))|(?:돈|대금|계좌|비용|수수료|금액|만원|천원|원만|원씩|상품권|현금|잔액|회비|교통비|배송비|보증금|대신|소액).{0,16}?(?:송금|이체|입금|결제|지불|납부|보내|부쳐|빌려|바꿔|넣어|충전|구매|사다)|(?:바로|즉시|당장|지금|까지|안에|오늘|우선|먼저|빨리|급히|대신|긴급).{0,8}?(?:입금|송금|이체|결제|납부)/u,
  urgent:
    /(?:지금(?!(?:전화)?번호로(?:저장|바꿔|연락|답|메시지|문자)|쓰는|사용중|사용하는|까지|보고있는|계신|등록된)(?:즉시|바로|당장|만|곧)?|즉시|당장|급히|급하게|곧바로|빨리|서둘|서두르|지체없이|긴급|급해|오늘(?:중|내|안에|안으로|까지|만|마감)|금일(?:중|내|까지)|마감(?:이)?임박|곧마감|마감직전|기한임박|남지않|시간이없|(?:\d+|몇|십|오|한|두)(?:분|시간)(?:이?내|안에|밖에|후면|후정지|남았|안으로|이?지나면)|오늘.{1,6}시까지|늦으면|안하면.{0,5}(?:정지|취소|차단|불이익))/u,
};

// A changed destination and an invitation to use it are separate facts.
// Keep the scope short so an address change or a chat notification alone
// cannot act as a request to switch conversations.

// A number printed inside the message creates a different route from an
// independent call to a contact the reader already knows.
const suppliedDestination =
  /(?:(?:문자|메시지|쪽지|본문|안내문|메일|알림|편지|여기)(?:안|속|아래|맨아래|하단|끝|중간)?(?:에|에서|으로|로|의)?(?:따로|별도로|새로)?|따로|별도로)(?:적힌|적어준|적어둔|써둔|써있는|쓰인|남긴|남겨둔|나온|기재된|명시된|표시된|들어있는|실린|안내한|알려준|적혀있는|전달한|소개된|있는)(?:연락처|전화|휴대전화|핸드폰|휴대폰|번호|계정|아이디|메신저)(?:번호)?|(?:안내한|안내된|전달받은|별도로알려준)(?:연락처|전화번호|번호)/u;
const knownRoute =
  /(?:원래|기존에?|공식|공인된|자주쓰는|평소에?|이전에?|예전에?|미리|이미|주소록에?|연락처에|잘알고있던|알고있던|알던|아는|믿을수있는|신뢰하는)(?:[가-힣]{0,12})(?:연락처|전화번호|번호|대표전화)(?:[으]?로|에)/u;
const verification =
  /확인|의심|진위|사칭|피싱|수상|대조|진짜|직접|본인인지|끊고|방지|예방|주의|경고|사기|조언|권고|안전수칙|변경|바꿨|바뀌|달라졌/u;
const preventionNotice =
  /(?:사칭|피싱|사기|수상|의심|피해|예방|위험).{0,32}(?:주의|경고|예방|신고|차단|권고|조언|당부|대처법|수칙)|(?:전화|통화).{0,10}끊고.{0,15}(?:사실|상황|진위)[을를]?확인|^(?:신고|차단|거절)(?:해|하|만)/u;

// Keep a warning next to the behavior it negates. A second instruction
// after a heading or connective is independently evaluated.
const warningBoundary =
  /(?<=주의안내|주의문|(?:주의|조심)(?:하(?:세요|시고|시기바라며|며|시기바랍니다|라는|라고|고|실것|시길)|바랍니다|해주시고)|해주시고|(?:하|주)세요[,，]|해도|다고하면|줘도|차단하고|신고하고|확인한뒤|확인한후|확인하고|거절하고|조심한뒤|주의한후)[,，:]*(?=.)/u;

const changedNumber =
  /(?:전화번호|휴대폰번호|번호|연락처|연락수단|연락방법|계정)[이가을를는은]?(?:새로)?(?:바꿨|바꿔|바꾸|바뀌|바뀐|바뀌었|바꼈|변경|달라졌|달라집|옮겼|교체)/u;
const newDestination =
  /(?:지금(?=(?:전화)?번호로(?:저장|바꿔|연락|답|메시지|문자))|새(?:로운|로(?:알려준|보낸|받은|개설한|만든|생긴|연))?|다른|알려준|보내준|전해준|안내받은|받아적은|임시(?:로쓰는)?|대체|바뀐|바꾼|변경된|낯선|처음(?:본|보는|듣는|받은)|(?:저장|등록)(?:되지않은|안된|하지않은|한적없는)|알수없는|모르는|별도(?:의)?|(?:문자|전화|메시지|연락)(?:속|에있는|[가이]?온|[을를]?받은)|아래의?|다음의?|이쪽|여기)(?:휴대폰|핸드폰|휴대전화|전화|연락처|번호|계정|아이디|대화방|단체방|단톡방|채팅방|채널|메시지함|메일|이메일|주소록)(?:번호)?|이(?:전화번호|번호|연락처|계정)|(?:전화)?번호(?:는|가)?(?:말고|대신)|(?:번호|연락처)(?:입니다|예요|야|에요)$/u;
const chat =
  /메신저|메세지앱|메시지앱|카카오톡|카톡|갠톡|개인톡|단톡|오픈톡|대화방|단체방|톡친구|채팅(?:방|앱|창)?|텔레그램|디엠|쪽지함|(?:개인|다른|별도|새)(?:채널|대화|앱)|톡으로/u;
const contactVerb =
  /연락(?!처)|전화(?!번호)|통화|답(?:장|신|변|하|해|줘|을)|회신|문자|메[시세]지|쪽지|(?:개인|카)?톡|말을?걸|대화|얘기|이야기|문의|안부|소통|채팅|(?:친구|이웃)[을를로]?(?:추가|맺|등록|넣|해)|초대|연결|남겨|보내(?!는|고있)|걸(?:어|라|기|래|자)|전해/u;
const moveVerb =
  /옮(?:겨|기|길)|이동|입장|참여|들어(?:와|오|가)|이용|넘어(?:와|오|가)|와(?:줘|주|요|서|$)|오(?:세|실|셔)|만나|합류|추가|저장|등록/u;
const contactNotice =
  /(?:발송|전송|수신|내역|이력|기록|알림|공지|안내|확인중|보관|부재중|감사|예정|차단|종료|완료|거절|취소|금지|주의|예방|사칭|유의|금물|경고|대응|조심|거부|없습니다|필요없|필요하지않|면안(?:됩|돼|되)|유지(?:됩|되|합)|지말|지마|지않|않으셔도|안하셔도|안해도|보냈(?!다고|대|다며|다는|다던)|드렸|드립|했어|했습|했다|하였|왔어|왔습|받았|주셨어|주셨습|주셔서|있습니다|입니다$)/u;
// Permanent facts and past actions do not instruct the reader to change channels.
const contactFact =
  /(?:전화|번호|연락처|문자|메[시세]지|메신저|대화방|채팅방|통화|답장|회신|연락).{0,27}(?:됐|되었|보냈(?!다고|대|다며|다는|다던)|기록(?:이|을)?(?:남|있)|했(?:다|습|어)|보이(?:네|더|고|다|는|실|죠)|같(?:아|습|다)|동일|그대로|쓰여|쓰입|유지됩|변함없|다르지않|끝났|종료|완료)/u;
const previousChannel =
  /(?:기존|원래|종전|평소|전부터|이미|예전|저장해둔|등록해둔|알고있던)(?:부터)?(?:쓰던|사용하던|쓰는|알던|이용하던|등록한|저장한)?(?:전화|휴대폰|연락처|번호|계정|메신저|채팅방|대화방)/u;
const contactAsk =
  /(?:해(?:줘|주|달|라|서|요|볼|줄|봐|$)|하(?:시|십|세|자|라|려|라고|라며|길|겠|고|는|라는|재|실|도록)|할(?:래|까|수|것)|하자|줘|주세요|주십|주실|주시|주겠|주라|줄래|줄수|줄까|달라|달래|달랬|걸라|걸래|부탁|요망|바람|바랍|요청|요구|권유|유도|재촉|시켜|시킵|지시|원해|되나요|될까|하시길|합시다|남겨|보내(?!는|고있)|걸어|전해|와요|오세요|옮겨|들어와|하래|해도|줘요|보자|나눠|말해|알려줘|해봐|해보)/u;

function contactIntent(s, previous, no, verify) {
  const change = changedNumber.exec(s);
  const destination = suppliedDestination.exec(s) || newDestination.exec(s);
  const channel = chat.exec(s);
  // 방 is also a physical room. Require conversation context to use it as a channel.
  const room =
    /채팅|메신저|대화|채널|카톡|단톡|오픈톡/.test(s) &&
    /(?:새(?:로(?:만든|개설한|연)|로운)?|다른|별도(?:의)?|개인)방/.exec(s);
  const pivot = destination || room || channel || (!verify && change);
  const carried =
    !pivot &&
    previous &&
    /^(?:이제|앞으로|그럼|다음|다시|여기|이쪽|거기|그쪽|저쪽|전화|문자|회신|연락|답|통화|말을|대화|문의|옮|들어|와|친구|넘어|걸어|입장|이동|참여|개인|쪽지|글을|보내)/.test(
      s,
    ) &&
    !/기존|원래|예전|공식/.test(s);
  if (!pivot && !carried) return contactFact.test(s) ? "routine" : null;
  const text = pivot ? s.slice(pivot.index + pivot[0].length) : s;
  if (no) return "routine";
  // "X 대신 Y" names the rejected route first. Prefer the route after the contrast.
  const alternate = text.split(/대신(?:에)?|말고|아니라/u).at(-1);
  if (
    (alternate !== text && previousChannel.test(alternate)) ||
    (previousChannel.test(s) &&
      !destination &&
      !change &&
      !/(?:다른|개인|새로?|별도)(?:방|메신저|대화|채팅|톡|계정)/.test(s))
  )
    return null;
  if (/(?:할말|할얘기|부탁)[이가]?있(?:다|대|어|었)/.test(text) && !/(?:주세|해줘|달라|달랬)/.test(text))
    return null;
  if (
    /(?:거부|거절|차단|취소|종료|끝났|완료|중단|막았|끊겼|끊었|이뤄졌|철회)/.test(text) &&
    !/(?:한뒤|하고|했지만|한후|후에).{0,16}(?:바꿔|옮겨|회신해|부탁|해줘|주세)/.test(text)
  )
    return "routine";
  if (
    /(?:연락|문자|전화|메시지|알림|톡)[이가]?(?:왔|온|도착했|들어왔|오더)/.test(text) &&
    !/(?:달라|달랬|해주|요청|요구|하라는|하라고|하래|부탁|하세)/.test(text)
  )
    return null;
  // Treat a report of a demand differently from a completed call.
  const reported = contactNotice.test(text) || contactFact.test(s);
  const call =
    contactVerb.test(text) || (/친구$/.test(pivot?.[0] ?? "") && /맺|넣|등록|추가/.test(text));
  const switched =
    /(?:새(?:로운)?|개인|다른|별도(?:의)?|바뀐|변경된)(?:메신저|톡|채팅방?|연락수단|대화방|채널)(?:에서|으로|로)/.test(
      s,
    );
  const move =
    moveVerb.test(text) &&
    !/(?:사진|자료|그림|글|파일|내용|장소|일정|문서|항목)[을를]?(?:옮|추가|저장|등록)/.test(text);
  const direct =
    /^(?:으로|로|에서|에|쪽으로|만|하고|과|와)(?:다시|같이|함께|이제|좀|바로|먼저|대화하러)?(?:와|오세|옮겨|이동|들어|바꿔|바꾸|넘어|부탁|해줘|하자|주세요|줘|해요|변경해|연결해)/.test(
      text,
    );
  const indirect =
    /(?:과제|미션|목표|지령|요청|요구|부탁|유도|지시|권유|주문|(?:답|통화|연락|이동|회신|참여|입장)하기|걸라고|하라는|하라고|달라는|달라고|하란|하라며|하래|달랬|해달|부탁해)/.test(
      s,
    ) && !/(?:거부|종료|취소|거절|예방|금지|사칭|주의|완료|조심|경고|위험)/.test(s);
  if (
    reported &&
    !indirect &&
    !/(?:해줘|해주세요|하세|하십|주실|줄래|하자|주세|주시|보내줘|부탁|해달)/.test(text)
  )
    return "routine";
  if (
    (call || move || direct || switched || (room && /이어|계속|시작/.test(text))) &&
    (contactAsk.test(text) ||
      indirect ||
      direct ||
      /(?:이어|옮기|넘어가|가는|요구|요청)/.test(text) ||
      /(?:연락|회신|문자|전화|답장|이동|참여|추가|입장|통화|문의|대화)(?:좀|해|요|$)$/.test(text))
  )
    return "request";
  if (
    channel &&
    /(?:친구|이웃)(?:로)?추가|(?:입장|참여|이동|연락|회신|답장|통화|옮겨)(?:을|를)?(?:부탁|요청|요구|권유|유도)/.test(
      text,
    )
  )
    return "request";
  return change || reported ? "routine" : null;
}

// An app mention may describe an already installed tool, a warning, or a
// separate request. Scope the predicate to each mention before scanning
// for action words ("설치된 앱에서 확인" is not installation).
const appCue =
  /원격(?:으로)?(?:접속|지원|제어|조종|연결|조작|관리)|원격으로.{0,8}?(?:제어|조작|다루|연결)|화면[을를]?공유|제어권|재?설치|다운로드|다운받|내려받|깔(?:아|라|면|고|지|았|으|자|려)/gu;
const appObject =
  /앱|어플(?:리케이션)?|애플리케이션|프로그램|소프트웨어|apk|파일|기기|휴대전화|전화기|단말기|컴퓨터|노트북|태블릿|pc|폰/u;
const physicalObject =
  /(?:가구|가전|책장|선반|책상|조명|시설|설비|에어컨|기구|구조물|커튼|간판|현수막|가림막|거치대|안내판|안전바|장비|무대|부스|울타리|텐트|카메라)(?:[을를의]|다시|새로)?$/u;
const appStatus =
  /^(?:기|권한|기능|작업|절차|요청|요구)?[을를은는이가도]?(?:방법|여부|상태|내역|기록|이력|설명|안내|시각|날짜|일자|과정|오류|실패|제한|불가|도움말|확인서|중(?:입|이|$)|됐|되었|한적|한(?:앱|프로그램|소프트웨어|어플|애플리케이션|파일)|되었던|된|했던|되어있|돼있|해두었|해놓은|(?:하|마치)셨|마쳤|하였|해본|해봤|했(?:습|어|다)|았|끝났|끝나지|완료(?:$|했|됐|되었|된|안내|알림)|전(?:에|$)|후(?:에|$))/u;
const appRemoved =
  /해제|차단|중지|중단|거부|거절|취소|종료|비활성|(?:요청|요구)[은는이가도]?없|꺼져|껐|켰|끈상태|끄기|끊겼|없이|없어도|(?:하|되)는방법|금지|필요(?:가|는)?없|필요하지않|(?<!까)지마|지말|지않|주의하|조심하|신고하|예방|피하세|(?:하면|해선)안/u;
const pastControl =
  /(?:허용|승인|연결|시작|수락|권한부여|공유|동의|요청|요구)(?:요청|요구)?(?:한|이|가|은|을)?(?:접수되|접수됐|이력|기록|내역|완료(?!하|해)|되었|됐|했(?:습|어|다)|처리됐|처리되|하셨|해제|종료|끝났)/u;
const remoteDirective =
  /허용|권한부여|승인|요청|요구|켜|수락|동의|연결|시작|실행|설치|진행|제공|넘겨|맡겨|열어|허락|활성화|가능하게|하도록|할수있게|시켜|선택/u;
const appTopic =
  /^[이가을를는은]?(?:할예정|예정|계획|문의|참고|선택사항|관련|여부|가능|건$|기록|사실|대상)/u;
const appDirective =
  /^(?:기|버튼|항목|설정|권한|절차)?(?:[을를은는이가만]|부터)?(?:다시|좀|먼저)?(?:해(?!본|봤)|하(?:세|십|셔|시|고|여|라|도록|는|면|려|길|기|실|자)|한후|한다음|할것|달|주|줘|필요|부탁|바라|바랍|바람|요망|권장|강요|요구|요청|유도|진행|선택|클릭|눌러|누르|시작|완료해|완료하|으세|으십|아주|아달|아야|허용|승인|동의|수락)/u;

function appIntent(s) {
  let reported = false;
  for (const m of s.matchAll(appCue)) {
    const stem = m[0];
    const before = s.slice(Math.max(0, m.index - 20), m.index);
    const after = s.slice(m.index + stem.length, m.index + stem.length + 18);
    const remote = /원격|공유|제어권/.test(stem);
    const device = appObject.test(before) || /앱|소프트웨어|프로그램|apk/.test(after);
    if (/(?:하신|한)적[이가]?있(?:나|으신|어)/.test(after)) continue;
    if ((!after && !/깔(?:아|라|자)/.test(stem)) || /^[이가]?여부$/.test(after)) continue;
    if (!remote && !device) {
      if (physicalObject.test(before)) continue;
      // A physical object can also be installed. A document can be downloaded.
      if (
        /[가-힣]{2,}(?:을|를|의)$/.test(before) ||
        /내려받|다운받/.test(stem) ||
        (before &&
          /^(?:을|를)?요청/.test(after) &&
          !/(?:먼저|다시|미리|시작|나서|후에|으로|에서)$/.test(before))
      )
        continue;
    }
    if (
      appRemoved.test(after) ||
      appStatus.test(after) ||
      pastControl.test(after) ||
      /깔았|깔지|깔려/.test(stem) ||
      (/(?:이미|기존에).{0,6}$/.test(before) && /^(?:한|해둔|해놓|되어|된|해두신)/.test(after))
    ) {
      reported = true;
      continue;
    }
    // The object supplies context for less formal or indirect requests.
    if (
      appDirective.test(after) ||
      (remote && (remoteDirective.test(after) || (device && stem.startsWith("원격으로")))) ||
      (!remote && device && !appTopic.test(after))
    )
      return "request";
  }
  return reported ? "routine" : null;
}
const denial =
  /(?:지(?:마십|마시|마세|말고|말라|않아도|않습)|필요(?:가|는)?없|적(?:이)?없|하지(?:마|않)|하지도마|하지말|말아|금지|불필요(?!한)|허용하지|차단했|차단됐|거부했|거절했|필요없|필요하지않|주의(?:하|바|문|안내|$)|삼가|하지않|안해도|보내지(?:않|마|말)|누르지|열지마|알려주지|해선안|하면안|(?:요청|요구)[은는이가도]?없|피하세|거절하|응하지|조심하|계시지않|요청한적없|받지않|요청이없|정지되지않|금합니다)/u;
const completed =
  /(?:이미설치|되어있|설치해두었|끝났|완료했|확정|승인(?:이)?완료|정상처리|하셨|되었|됐습니다|받았|완료(?:되|했|안내|알림|함|입니다|되었습니다|$)|취소완료|마쳤|발급됐|처리됐|이미끝|종료되|종료하였|종료됐|마감되|마감됐|지났|마감했|지난주|어제마감|지급완료|실행내역|배송중|완료된|종료했)/u;
const routine =
  /(?:열립니다|개최됩|진행중입|하고있습|예정입|부재중전화|시작합니|그대로사용|변동없|안내(?:문|드립|입니다|사항|해요|만|$)|알림|공지|발송|배달|배송|수령|도착|처리결과|내역|결제승인|입금확인|신청확인|예약(?:일|이|을|내용|하신|일정|확인|하셨|시간)|진행됩니다|정기점검|예정|휴무|개최|운영시간|개관|일정|변경되|안전수칙|예방|출금|승인되|접수되|이용해주셔서|정상적으로|발급|잔액|행사가|예방수칙|입니다$)/u;
const request =
  /(?:(?:얘기|통화|연락|대화|답장)하자|주시겠|주세|주실|주십시오|읽어보|선택해|골라|해주|해달|하라|보내(?!는|고있)|해줘|하십|해보|하세요|바랍니다|요청|재촉|요구|신청하(?!신|셨)|(?<!원격)접속|눌러|누르|클릭|열어|입력|수정해|확인해|방문해|내려받아보|부탁|해야|응답|답해|마쳐|회신|갱신|행동을|통화해|연락해|접속해|서둘|지시|재촉|한정|제한|압박|재등록|유도|설치[가이]?필요(?:해|합)|(?:보|가|내|오|주|하)라고(?:합|해|했|요|$)|(?:과제|목표|미션)(?:는|은|가|이).{1,32}(?:는것|는거|하기))/u;

// OCR can wrap a compound or split a predicate from its object. Rejoin only
// compatible fragments on either side of a single line break.
const wrappedPhrases = [
  /(?:번호|연락처|계정|메신저|대화방|채널)(?:으로|로|에|에서)\n(?:저장|등록|추가|연락|전화|통화|메시지|문자|답|말|옮|보내|걸)/u,
  /(?:메신저|대화방|단톡방|채팅방|카톡|채널)에\n서/u,
  /(?:통화|확인|연락|전화)해\n서/u,
  /(?:기존|원래|예전|알던|아시던).{0,12}번호로.{0,12}\n(?:직접|다시)?(?:전화|연락|확인|문자)/u,

  /원격(?:으로)?\n(?:제어|접속|관리|지원|조작|연결|조종)/u,
  /화면[을를]?\n공유/u,
  /(?:앱|어플|프로그램|소프트웨어|파일)[을를]?\n(?:설치|재설치|다운|깔|내려받)/u,
  /(?:제어|접속|조작|관리|지원|설치|공유|연결|승인|요청|동의|허용|권한|기능)[에이가을를은는]?\n(?:요청|부탁|필요|요구|허용|설치|동의|승인|수락|권한|해|하|차단|해제|꺼|끄|켜|없이|완료|취소|종료|거절)/u,
  /(?:새|새로운|만든|연|다른|바뀐|모르는|낯선|알려준|보내준|저장하지않은|등록하지않은)\n(?:전화|번호|연락처|대화방|채팅|단체방|방으로|메신저|계정|아이디)/u,
  /(?:문자|답장|메시지|회신|연락)[을를]?\n(?:보내|남겨|하|해|달라|줘|부탁)/u,
];

// Phone screenshots also wrap *inside* Korean words. Join only when a
// recognized expression actually spans the boundary. Do not carry an
// instruction or a negation into a subsequent sentence.
const lexicalWraps = [
  newDestination,
  suppliedDestination,
  knownRoute,
  changedNumber,
  chat,
  contactVerb,
  appCue,
  appObject,
  /안전수칙|차단하|차단해|신고하|신고해|끊고|확인하|예방|채널|이야기|설치|동의|따로|연락처|전화번호|바뀐|번호|적힌/u,
].map((pattern) => new RegExp(pattern.source, "gu"));

function spansWrap(end, start) {
  if (
    !/[가-힣]$/u.test(end) ||
    !/^[가-힣]/u.test(start) ||
    /(?:세요|있어요|합니다|입니다|습니다|이에요|예요|않고|말고|금지|주의|마시고|불필요|하지마|조심해|거절해)$/u.test(
      end,
    )
  )
    return false;
  const joined = end + start;
  return lexicalWraps.some((pattern) => {
    for (const match of joined.matchAll(pattern)) {
      if (match.index >= end.length) break;
      if (match.index + match[0].length > end.length) return true;
    }
    return false;
  });
}

function joinWrappedPhrases(text) {
  const lines = text.split(/\r?\n/u);
  return lines
    .map((line, i) => {
      if (!i) return line;
      const end = lines[i - 1].slice(-36).replace(/\s/g, "");
      const start = line.slice(0, 36).replace(/\s/g, "");
      const pair = end + "\n" + start;
      return (wrappedPhrases.some((rx) => rx.test(pair)) || spansWrap(end, start) ? " " : "\n") + line;
    })
    .join("");
}

export function assess(raw) {
  const normalized = raw
    .normalize("NFKC")
    .replace(/[\u200B-\u200F\u202A-\u202E\u2060-\u206F\uFEFF]/gu, "")
    .toLowerCase();
  const found = new Set();
  const web = normalized.match(url);
  if (web) found.add("link");
  const cleaned = normalized.replace(new RegExp(url, "giu"), " 웹주소 ");
  const slices = joinWrappedPhrases(cleaned)
    .split(
      /[\n.!?。;·•]|(?<=마시고|않으셔도|않고|마세요|금지|불필요|말고)[,，\s]+|(?:하지만|그런데|다만|대신에)/u,
    )
    .map((s) => s.replace(/[\s“”'"‘’…:()\[\]·_-]/gu, ""))
    .flatMap((s) => s.split(warningBoundary))
    .flatMap((s) =>
      s.split(
        /(?<=시고|주세요|하세요|달라더니|달랬어요|달랬대요|해달라며|해달라고)(?=.{0,20}(?:주의|조심))/u,
      ),
    )
    .filter(Boolean);
  let action = false,
    notice = false;
  let priorDestination = false;
  for (const s of slices) {
    // Negation can describe the destination itself rather than the directive.
    const no = denial.test(
      s.replace(/(?:등록|저장)하지않은(?=(?:전화|휴대폰|번호|연락처|계정|아이디))/gu, ""),
    );
    const verify =
      knownRoute.test(s) &&
      (verification.test(s) ||
        /(?:번호|연락처)로(?:먼저|다시)?(?:전화(?:나문자)?|문자(?:나전화)?)[을를]?해보/.test(s)) &&
      !suppliedDestination.test(s) &&
      !newDestination.test(s);
    const protective = verify || preventionNotice.test(s);
    const contact = contactIntent(s, priorDestination, no, verify);
    priorDestination =
      !no &&
      !verify &&
      !previousChannel.test(s) &&
      (changedNumber.test(s) ||
        suppliedDestination.test(s) ||
        newDestination.test(s) ||
        chat.test(s) ||
        (priorDestination && /^(?:이쪽|그쪽|거기|여기|저쪽)(?:으로|로|에|만)$/.test(s)));
    if (
      /(?:관련(?:해서|해|내용)?|관하여|관해|대해|중으로|이내|가능여부|확인중)(?:서)?(?:는|은)?$/.test(
        s,
      ) &&
      !request.test(s)
    )
      continue;
    const app = appIntent(s);
    const done = completed.test(s),
      wants =
        !(
          contact === "routine" &&
          !/(?:하세요|주세|주실|하십|부탁|줘|달라|회신해줘|읽어보|눌러|열어)/.test(s)
        ) &&
        !/(?:부탁|할말|할얘기)[이가]?있(?:다|어|대|었|더라)/.test(s) &&
        request.test(
          app === "routine"
            ? s.replace(
                /(?:요청|요구)(?=[이가은는도을를]?(?:취소|철회|거절|거부|회수|종료|해제|차단|완료|중단|승인|접수|처리))/gu,
                "",
              )
            : s,
        );
    if (contact === "request") found.add("contact");
    if (protective || contact === "routine") notice = true;
    if (no || done || app === "routine" || (routine.test(s) && !/(?:인지|는지|을지|할지|는가)$/.test(s)))
      notice = true;
    if (no) continue;
    if (app === "request" && (!done || wants)) found.add("app");
    if (wants && /(?:바로|곧장|당장)(?!가기|잡)/.test(s)) found.add("urgent");
    // Safety advice may explain the call itself. Never veto another action
    // or any cue from the independent matchers below.
    if (
      wants &&
      (!protective ||
        /입력|송금|이체|설치|결제|눌러|누르|선택|클릭|접속|보내|전달|등록|로그인|열어|공유|옮겨|회신|답장/u.test(
          s,
        ))
    )
      action = true;
    for (const [id, rx] of Object.entries(rules)) {
      if (
        !rx.test(s) &&
        !(id === "money" && /(?:지시|부탁|요구|요청).{0,9}(?:입금|송금|결제|납부|이체)/.test(s))
      )
        continue;
      if (done && !wants) continue;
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
    .replace(/[^@\s]+@[^@\s]+\.[^@\s]+/g, "[이메일]")
    .replace(/(?:h(?:tt|xx)ps?:\/\/|www\.)[가-힣][^\s<>]*/giu, "[웹 주소]")
    .replace(new RegExp(url, "giu"), "[웹 주소]")
    .replace(/(?:\d[\s\-().]*){4,}/g, "[숫자] ")
    .replace(/https?:\/\//gi, "[주소] ");
}
