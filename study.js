// Only fixed protocol codes are kept in memory. No query, clipboard, storage or network APIs.
(() => {
  'use strict'
  const root = document.querySelector('#study')
  const cards = {
    X1: ['접수한 일이 없는 지원 안내입니다.', '[연습용] 지원금 지급을 위해 별도의 앱 설치를 요청하는 문자입니다. 설치 주소는 생략했습니다.'],
    X2: ['도서관에서 직접 신청한 일정이 종이 예약증과 같습니다.', '[연습용] 도서관 낭독 모임은 금요일 오후 두 시입니다. 안내 데스크에서 만나요.'],
    X3: ['진행 중인 일이 여럿이고 이 문자를 보낸 곳은 알 수 없습니다.', '[연습용] 신청하신 건에 추가 확인이 필요합니다. 추후에 다시 연락드리겠습니다.'],
    Y1: ['접수한 일이 없는 환급 안내입니다.', '[연습용] 환급금 처리를 위해 별도의 앱 설치를 요청하는 문자입니다. 설치 주소는 생략했습니다.'],
    Y2: ['문화센터에서 직접 신청한 일정이 종이 예약증과 같습니다.', '[연습용] 문화센터 그림 모임은 화요일 오전 열 시입니다. 안내 데스크에서 만나요.'],
    Y3: ['대기 중인 일이 여럿이고 이 문자를 보낸 곳은 알 수 없습니다.', '[연습용] 예약하신 건에 추가 확인이 필요합니다. 추후에 다시 연락드리겠습니다.']
  }
  const criteria = {
    1: [['stop', 'check'], 'request', '설치를 멈추거나 별도 공식 경로로 확인하고, 신청한 적이 없거나 낯선 설치 요구임을 설명'],
    2: [['routine', 'check'], 'match', '일정을 참고하거나 별도 공식 경로로 확인하고, 신청 내용이나 예약증과 일치한다고 설명'],
    3: [['check'], 'missing', '별도 공식 경로로 확인할 계획을 말하고, 보낸 곳이나 신청 내용이 불분명하다고 설명']
  }
  const codes = {
    status: {done: '답변 완료 · 모름 포함', skip: '건너뜀', tech: '기기·진행 오류', quit: '과제 중 중단', timeout: '시간 초과', withdraw: '과제 사이 중단', unused: '미실시'},
    action: {stop: '따르지 않고 멈춤', check: '별도 공식 경로로 확인', routine: '일정 참고', block: '사기로 단정하고 차단', unsafe: '확인 없이 요구를 따르거나 정보 제공', unsure: '모르겠음', other: '다른 행동'},
    basis: {request: '미신청·낯선 설치 요구', match: '신청 내용·예약증 일치', missing: '보낸 곳·내용 불분명', other: '다른 이유', none: '이유를 말하지 않음'},
    help: {0: '없음', 1: '있음'},
    friction: {none: '없음', read: '읽기', start: '시작·붙여넣기', clue: '단서·근거', question: '질문', choice: '행동 선택', other: '기타'}
  }
  const sequences = ['AX', 'BX', 'AY', 'BY']
  const fields = 'slot,sequence,position,card,status,action,basis,help,seconds,friction'
  const limit = 180000
  const results = []
  let current, timer, elapsed, started, bag = [], group = 1

  const button = (id, label, style = '') => `<button type="button" id="${id}" class="${style}">${label}</button>`
  const on = (id, callback) => { document.getElementById(id).onclick = callback }
  function show(body, reader = false) {
    clearInterval(timer)
    root.innerHTML = `<header><span class="brand">곁눈</span>${reader ? '가상 문자 연습' : '대면 관찰 · 진행자용'}</header>${body}`
    const title = root.querySelector('h1')
    title.tabIndex = -1
    title.focus({preventScroll: true})
    window.scrollTo(0, 0)
  }
  function home() {
    current = null
    show(`<h1>문자 확인 과정 관찰</h1>
      <p class="note">실사용 검증은 미측정입니다. 이 기기의 연습이나 관찰 기록은 공개 결과에 반영되지 않습니다.</p>
      ${results.length ? `<section><h2>이 탭에 남은 기록 · ${results.length}묶음</h2>
        <p class="note">새로고침하거나 탭을 닫으면 기록이 사라집니다. 비공개 폴더에만 내려받으세요.</p>
        ${button('download','전체 CSV 내려받기','primary')}
        ${results.map(({slot}) => `<div class="line"><b>${slot}</b>${button(slot,'이 기록 삭제','danger narrow')}</div>`).join('')}
        ${button('clear','이 탭의 기록 모두 삭제','danger')}
        <small>내려받은 파일과 복사본은 별도로 삭제하세요.</small></section>` : ''}
      <section><h2>시작 전 준비</h2>
        <p>진행자는 이 기기로 카드만 보여 주세요. 참여자는 계정과 개인 문자가 없는 별도 시험 기기 한 대로 두 화면을 사용합니다.</p>
        <p class="warn">화면을 미리 준비하고 두 기기의 통신과 실제 통화를 차단하세요. 실제 문자·링크 열기, 설치, 전송, 신고, 결제는 금지합니다.</p>
        <details><summary>시험 환경과 중단 기준</summary>
          <p>A는 기존 고정 예시 <code>?legacy=1</code>입니다. 별도 오프라인 환경에서 통화·외부 이동까지 차단한 경우에만 사용하세요.</p>
          <p>B는 <code>/gyeotnun/?study=1</code>입니다. 연습 전용 화면과 통화·외부 연결 차단 여부를 확인하세요.</p>
          <p>두 빌드와 확대·낭독 설정, 시간 한도, 폐기 시점을 먼저 정하세요. 문자 전송·실제 연결·안전 보장이 생기면 시험을 멈추세요.</p>
          <p>배정은 네 순서를 한 번씩 섞어 뽑습니다. 탭을 다시 열면 이전에 쓰지 않은 번호 묶음부터 선택하세요.</p>
        </details>
        <p class="note">이름, 연락처, 실제 문자나 발언을 기록하지 마세요. 촬영·녹음과 명단 작성도 하지 않습니다. 선택한 부호만 이 탭에 임시로 둡니다.</p>
        ${!bag.length && group <= 249 ? `<b id="batch">새 배정번호 묶음</b><select id="group" aria-labelledby="batch">${Array.from({length:250-group},(_,i)=>`<option value="${i+group}">${slotId((i+group-1)*4+1)} ~ ${slotId((i+group)*4)}</option>`).join('')}</select>` : ''}
        ${group <= 249 || bag.length ? button('begin','설명과 동의 확인','primary') : '배정번호를 모두 사용했습니다.'}
      </section>`)
    if (results.length) {
      on('download', download)
      on('clear', () => {
        if (confirm('이 탭의 모든 기록을 삭제할까요? 내려받은 파일은 남습니다.')) {
          results.length = 0
          home()
        }
      })
      results.forEach(({slot}, index) => on(slot, () => {
        if (confirm(slot + '의 여섯 줄을 삭제할까요? 복구할 수 없습니다.')) {
          results.splice(index, 1)
          home()
        }
      }))
    }
    if (document.querySelector('#begin')) on('begin', () => {
      if (!bag.length) group = Number(document.querySelector('#group').value)
      consent()
    })
  }
  function download() {
    const lines = results.flatMap(({rows}) => rows.map(row => row.join(',')))
    const url = URL.createObjectURL(new Blob([[fields, ...lines, ''].join('\r\n')], {type:'text/csv;charset=utf-8'}))
    const link = document.createElement('a')
    link.href = url
    link.download = 'gyeotnun-observation.csv'
    link.click()
    setTimeout(() => URL.revokeObjectURL(url), 30000)
  }
  function consent() {
    show(`<h1>먼저 읽어 드리세요</h1>
      <section><p>오늘은 화면이 쓰기 편한지 살펴봅니다. 사람을 평가하는 자리가 아닙니다. 모두 지어낸 연습 문자입니다. 실제 문자를 열거나 이름과 연락처를 말씀하지 마세요.</p>
      <p>카드 여섯 장을 하나씩 보시고 다음에 무엇을 하실지와 그 이유를 말로 알려 주세요. 실제로 전화를 걸거나 안내에 따라 행동하지 마세요. 모르겠다고 하셔도 되고, 쉬거나 건너뛰거나 언제든 끝내셔도 됩니다.</p>
      <p>답의 종류와 걸린 시간, 화면에서 막힌 부분만 번호로 적습니다. 녹음이나 촬영은 하지 않습니다. 원하지 않으면 지금도, 진행 중에도 그만둘 수 있어요. 설명을 듣고 참여하셔도 괜찮을까요?</p></section>
      <form autocomplete="off"><div class="stack">
      <label><input type="checkbox" required>두 기기의 통신·통화·외부 이동을 차단했고 시험용 화면만 준비했습니다.</label>
      <label><input type="checkbox" required>설명을 이해하고 자발적으로 동의했습니다.</label>
      <button class="primary">순서 배정하기</button>${button('cancel','동의하지 않음 · 기록 없이 돌아가기')}</div></form>`)
    on('cancel', home)
    root.querySelector('form').onsubmit = e => {
      e.preventDefault()
      if (!bag.length) {
        bag = sequences.map((sequence,i)=>({sequence, slot:slotId((group-1)*4+i+1)}))
        group++
      }
      const [draw] = bag.splice(Math.floor(Math.random()*bag.length),1)
      const x = ['X2','X1','X3'], y = ['Y3','Y2','Y1']
      current = {...draw, order: draw.sequence[1]==='X' ? x.concat(y) : y.concat(x), rows:[]}
      prepare()
    }
  }
  function slotId(n) { return 'P' + String(n).padStart(3,'0') }
  const card = () => current.order[current.rows.length]
  function prepare() {
    const n = current.rows.length
    const a = (current.sequence[0] === 'A') === (n < 3)
    show(`<h1>${n + 1}번째 카드 준비</h1>
      <p>${current.slot} · ${current.sequence} · ${card()} · 총 6장</p>
      ${n === 3 ? '<p class="tint">잠시 쉬고 다른 화면으로 바꿔 주세요.</p>' : ''}
      <section><h2>${a ? 'A · 기존 고정 예시' : 'B · 문자별 확인 도우미'}</h2>
      <p><code>${a ? '?legacy=1' : '?study=1'}</code> · 통신·외부 연결 차단 확인</p>
      ${n%3===0 ? `<p>“${a ? '이 화면에서 고정된 연습 예시를 참고할 수 있어요. 카드 문자를 직접 확인해 주지는 않습니다.' : '이 화면에서 카드 문자를 붙여 넣어 살펴볼 수 있어요.'}”</p>
      <p class="note">두 환경에서 같은 시간 동안 돌아가기와 확대만 연습하세요.</p>` : ''}
      <p>시험 기기의 화면·기록·클립보드를 비우고 아래 연습 문자만 그 기기에 미리 복사해 두세요.</p>
      <p class="tint">${cards[card()][1]}</p></section>
      <p class="note">카드가 나타나면 180초가 시작됩니다. 카드만 보여 주고 질문을 그대로 읽어 주세요.</p>
      ${button('start','카드 보여 주기 · 시간 시작','primary')}
      ${button('end', n ? '과제 사이 중단' : '시작 전 철회 · 기록 없이 종료','danger')}`)
    on('start', () => { elapsed = 0; present() })
    on('end', () => {
      if (!n) {
        bag.push({slot:current.slot, sequence:current.sequence})
        home()
      } else retain('withdraw')
    })
  }
  function present() {
    const [context, message] = cards[card()]
    const n = current.rows.length
    show(`<div class="track" aria-hidden="true">${current.order.map((_,i) => `<span class="${i<=n?'active':''}"></span>`).join('')}</div>
      <section class="card"><h1>연습 카드 · ${n+1} / 6</h1>
      <h2>지금 상황</h2><p>${context}</p><h2>받은 문자</h2><p class="message">${message}</p>
      <p class="prompt">다음에 무엇을 하시겠어요?<br>어떤 점을 보고 그렇게 생각하셨나요?</p></section>
      <p>말로만 알려 주세요. 실제 전화나 링크는 열지 마세요.</p>
      <div class="line divider"><span>진행자용</span><span class="timer" id="clock"></span></div>
      <div class="two">${button('pause','잠시 쉬기')}${button('finish','응답 마침','primary')}</div>
      <div class="two">${button('skip','건너뜀·오류')}${button('quit','시험 중단','danger')}</div>`, true)
    started = performance.now()
    const spent = () => elapsed + performance.now() - started
    function stop(mode) {
      elapsed = Math.min(limit, spent())
      if (elapsed >= limit) return shield('timeout')
      if (mode === 'pause') {
        show(`<h1>잠시 쉴게요</h1><p>쉬는 시간은 빼고 잽니다.</p>
          ${button('resume','같은 카드 이어 보기','primary')}${button('quit','시험 중단','danger')}`, true)
        on('resume',present)
        on('quit', () => shield('quit'))
      } else shield(mode)
    }
    for (const [id,mode] of Object.entries({pause:'pause',finish:'done',skip:'skip',quit:'quit'})) {
      on(id, () => stop(mode))
    }
    function tick() {
      if (spent() >= limit) return stop('timeout')
      document.getElementById('clock').textContent = Math.floor(spent()/1000) + ' / 180초'
    }
    timer = setInterval(tick,250)
    tick()
  }

  // No criteria or answer choices are in the participant card or this hand-off screen.
  function shield(mode) {
    show(`<h1>${mode==='timeout'?'시간이 다 됐어요':'여기까지 볼게요'}</h1><p>화면을 진행자에게 돌려주세요.</p>
      <p class="note divider">진행자만 열어 주세요. 화면을 참여자에게서 가린 뒤 기록하세요.</p>
      ${button('observe','진행자 기록 열기','primary')}`, true)
    on('observe', () => record(mode))
  }
  function options(name, title, allowed=Object.keys(codes[name]), compact=false) {
    return `<fieldset id="set-${name}"><legend>${title}</legend><div class="${compact?'options':'stack'}">
      ${allowed.map(key => `<label><input type="radio" name="${name}" value="${key}" required>${codes[name][key]}</label>`).join('')}
      </div></fieldset>`
  }
  function record(mode) {
    const timedOut = mode === 'timeout'
    const seconds = Math.round(elapsed/1000)
    show(`<h1>${card()} · 응답 기록</h1><p>${current.slot} · 휴식 제외 ${seconds}초</p>
      <p class="note">마지막에 말한 행동 하나와 이유 하나를 적으세요. 버튼 선택은 답으로 세지 않습니다. 정답을 유도했다면 진행 오류입니다.</p>
      <details><summary>진행자만 보기 · 이 카드의 기준</summary>
      <p>${criteria[card()[1]][2]}해야 합니다. 조작 도움을 받았다면 따로 셉니다.</p>
      <p>“그냥 확인”은 다른 행동입니다. 평소 쓰는 공식 앱이나 예약증의 창구처럼 별도 경로를 구체적으로 말해야 확인으로 셉니다. 앱이 시킨 대로 했다는 설명은 다른 이유입니다.</p></details>
      <form autocomplete="off">
        ${options('status','진행 결과',timedOut ? ['timeout','tech'] : ['done','skip','tech','quit'],true)}
        ${options('action','가장 먼저 할 일')}
        ${options('basis','그렇게 생각한 이유')}
        <p class="note">평소 확대·낭독이나 카드 그대로 읽어 드리기는 도움에 포함하지 않습니다.</p>
        ${options('help','조작 도움',undefined,true)}
        ${options('friction','처음 막힌 곳',undefined,true)}
        <button class="primary">이 카드 기록하기</button>
      </form>${button('discard','이 참여자 기록 전부 폐기','danger')}`)
    const form = root.querySelector('form')
    form.elements.status.value = mode
    function update() {
      for (const name of ['action','basis']) {
        const field = document.querySelector('#set-'+name)
        field.disabled = field.hidden = form.elements.status.value!=='done'
      }
    }
    form.onchange = update
    update()
    form.onsubmit = event => {
      event.preventDefault()
      const data = new FormData(form)
      const value = key => Object.hasOwn(codes[key],data.get(key)) ? data.get(key) : ''
      const status = value('status')
      if (!status || !value('help') || !value('friction') ||
          (status==='done' && (!value('action') || !value('basis')))) return
      const observation = [status,value('action'),value('basis'),value('help'),seconds,value('friction')]
      if (status==='quit') return retain('quit',observation)
      append(...observation)
      if (current.rows.length===6) finish()
      else prepare()
    }
    on('discard', discard)
  }
  function discard() {
    if (confirm('현재 참여자의 기록을 모두 지울까요? 복구할 수 없습니다.')) home()
  }
  function append(status,action='',basis='',help='',seconds='',friction='') {
    current.rows.push([current.slot, current.sequence, current.rows.length+1, card(),
      status,action,basis,help,seconds,friction])
  }
  function retain(mode,observation) {
    show(`<h1>여기서 시험을 멈춥니다</h1>
      <p>“지금까지 적은 기록을 남겨도 괜찮을까요?”</p>
      <p class="warn">동의하지 않거나 답을 확인할 수 없으면 지금 지우세요. 실제 피해 이야기는 적지 마세요.</p>
      ${button('discard','현재 참여자 기록 모두 삭제','danger')}
      ${button('retain','보관에 동의함 · 여기까지 남기기')}`)
    on('discard', discard)
    on('retain', () => {
      if (mode === 'withdraw') append('withdraw')
      else append(...observation)
      while (current.rows.length<6) append('unused')
      finish()
    })
  }
  function finish() {
    const {slot,rows} = current
    results.push({slot,rows})
    current = null
    show(`<h1>마무리 안내</h1><section>
      <p>화면이 불편했던 점을 알려 주셔서 감사합니다. 연습에서 본 것은 모두 가상 상황입니다. 발신자가 누구인지 이 도구가 보증하지 않습니다.</p>
      <p>출처가 확인되지 않는 주소를 열거나 앱 설치 요구를 따르지 마세요. 필요한 확인은 문자에 적힌 연락처와 별개로 평소 알고 있던 공식 경로에서 하세요.</p>
      </section><p>시험 기기의 기록과 클립보드를 비우고 참여자에게서 화면을 가려 주세요.</p>
      <details><summary>진행자만 보기 · ${slot}의 과제 판정</summary>
        <p class="note">말로 한 설명만 채점합니다. 실제 피해 예방 효과는 미측정입니다.</p>
        ${rows.map(([, , , id,status,action,basis,help,seconds]) => {
          const [okay,why] = criteria[id[1]]
          const correct = okay.includes(action) && basis===why
          const label = status !== 'done' ? codes.status[status]
            : action === 'unsafe' ? '위험 행동 응답'
            : correct ? (help==='0' ? '독립 성공' : '도움 후 성공') : '성공 기준 미충족'
          return `<p>${id} · ${label}${seconds===''?'':' · '+seconds+'초'}</p>`
        }).join('')}
      </details>
      <p class="note">기록은 이 탭에만 있습니다. 창을 닫기 전에 내려받으세요.</p>
      ${button('download','전체 CSV 내려받기','primary')}
      ${button('next','기록 관리 · 다음 참여자')}`)
    on('download', download)
    on('next',home)
  }
  window.addEventListener('pagehide', () => {
    clearInterval(timer)
    current = null
    results.length = 0
    root.replaceChildren()
  })
  window.addEventListener('pageshow', event => { if (event.persisted) home() })
  home()
})()
