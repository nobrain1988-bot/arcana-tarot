// 영상 한 편의 대본 — 자막과 조작을 여기 적는다. (tools/make-video.mjs 가 읽어 쓴다)
//
// 채널 규격(D:\project\APP\_brand\채널_영상_올리기.md · 개발자채널_정체성.md):
//   · 한 편에 앱의 재미 **하나**. 여러 개를 한 편에 넣으면 아무것도 안 남는다.
//   · 첫 1초에 가장 재밌는 장면(결과)을 먼저 보여 준다.
//   · 끝 3초는 채널 끝 화면 — 검정·민트·노랑.
//   · 자막은 아래 350px·오른쪽 150px 밖에 둔다. 유튜브 버튼이 덮는 자리다.
//   · 영어가 기본(타로 앱은 영어를 지원한다). 한국어판도 같이 뽑아 둔다.

export const LANGS = ['en', 'ko']

const wait = (ms) => new Promise((r) => setTimeout(r, ms))

// ── 공통 조작 조각 ─────────────────────────────────────────
const enterApp = async (page) => {
  await page.click('.intro')
  await page.waitForFunction(() => document.querySelectorAll('button.topic').length > 5, { timeout: 20000 })
}
const openTopic = async (page, idx) => {
  await page.evaluate(() => window.scrollTo(0, 0))
  await wait(300)
  await page.evaluate((k) => document.querySelectorAll('button.topic')[k].click(), idx)
  await page.waitForSelector('.pick-grid', { timeout: 25000 })
}
const pickCards = async (page, n, gapMs = 620) => {
  for (let i = 0; i < n; i++) {
    await page.evaluate((k) => {
      const g = document.querySelectorAll('.pick-card')
      g[Math.min(k * 5 + 2, g.length - 1)].click()
    }, i)
    await wait(gapMs)
  }
}
const untilReading = (page) =>
  page.waitForFunction(
    () => [...document.querySelectorAll('.panel')].some((e) => e.innerText.trim().length > 120),
    { timeout: 30000 }
  )
const scroll = async (page, steps, px = 22, ms = 55) => {
  for (let i = 0; i < steps; i++) { await page.evaluate((d) => window.scrollBy(0, d), px); await wait(ms) }
}

// 결과 화면에서 질문 목록으로 돌아가는 「새로 뽑기」 단추
const drawAgain = async (page) => {
  await page.evaluate(() => {
    const b = [...document.querySelectorAll('button.link')].find((x) => x.className.includes('row'))
    if (b) b.click()
  })
  await page.waitForFunction(() => document.querySelectorAll('button.topic').length > 5, { timeout: 20000 })
}

// ── 1편: 카드를 직접 뽑는다 ────────────────────────────────
// prelude 로 녹화 전에 결과까지 미리 만들어 둔다 —
// 채널 규칙이 「첫 1초에 가장 재밌는 장면(결과)」 이라서, 인트로부터 보여 주면 안 된다.
const ep1 = {
  id: 'pick',
  title: { en: 'You pick the cards yourself | Tarot #shorts', ko: '카드는 직접 뽑아요 | 타로 #shorts' },
  prelude: async (page) => {
    await page.waitForSelector('.intro')
    await enterApp(page)
    await openTopic(page, 5)          // 「내가 놓치고 있는 건?」 — hidden 스프레드
    await pickCards(page, 3, 260)
    await untilReading(page)
    await wait(1200)
  },
  scenes: [
    { // 결과를 먼저 보여 주고 시작한다
      cap: { en: 'Three cards. One answer.', ko: '세 장이 하나의 답으로' },
      pos: 'top', hold: 2.2,
      act: async () => { await wait(1800) },
    },
    {
      cap: { en: 'But <b>you</b> dealt them.', ko: '그런데 그 카드, <b>직접</b> 뽑은 거예요' },
      pos: 'top', hold: 2.8,
      act: async (page) => { await drawAgain(page); await wait(900) },
    },
    {
      cap: { en: 'Pick a question.', ko: '질문을 하나 고르면' },
      pos: 'top', hold: 2.6,
      act: async (page) => { await openTopic(page, 5); await wait(600) },
    },
    {
      cap: { en: 'The deck shuffles,<br>then waits.', ko: '카드가 섞이고<br>기다려요' },
      pos: 'top', hold: 2.4,
      act: async () => { await wait(1800) },
    },
    {
      cap: { en: 'You choose.', sub: 'Nothing is decided until your finger lands', ko: '고르는 건 당신이에요', koSub: '손가락이 닿기 전까지 아무것도 정해지지 않아요' },
      pos: 'top', hold: 3.6,
      act: async (page) => { await pickCards(page, 3); await wait(500) },
    },
    {
      cap: { en: 'Then it reads what you drew.', ko: '뽑은 그대로 읽어 줘요' },
      pos: 'top', hold: 3.8,
      act: async (page) => { await untilReading(page); await wait(2200) },
    },
    {
      cap: { en: 'All 78 cards. Free, no account.', ko: '78장 전부. 무료, 계정 없이.' },
      pos: 'top', hold: 3.0,
      act: async (page) => { await scroll(page, 18); await wait(800) },
    },
  ],
}

// ── 2편: 스프레드가 아니라 질문으로 고른다 ─────────────────
const ep2 = {
  id: 'question',
  title: { en: 'Ask a question, not a spread | Tarot #shorts', ko: '스프레드 말고 질문으로 물어요 | 타로 #shorts' },
  topic: 28,         // lifeChoice — 예/아니오
  // 인트로 화면으로 시작하지 않는다. 이 편의 재미는 '질문 목록' 자체라 거기서 연다.
  prelude: async (page) => {
    await page.waitForSelector('.intro')
    await enterApp(page)
    await wait(900)
  },
  scenes: [
    {
      cap: { en: '"Past, Present, Future"<br>means nothing to beginners.', ko: '「과거·현재·미래」는<br>처음 보는 사람에겐 고를 근거가 없어요' },
      pos: 'top', hold: 3.4,
      act: async () => { await wait(2600) },
    },
    {
      cap: { en: 'So it asks what you want to know.', ko: '그래서 무엇이 알고 싶은지를 먼저 물어요' },
      pos: 'top', hold: 3.6,
      act: async (page) => { await scroll(page, 18, 26); await wait(600) },
    },
    {
      cap: { en: 'Love · Crushes · Work · Money · Health', ko: '연애 · 짝사랑 · 일 · 돈 · 건강' },
      pos: 'top', hold: 3.2,
      act: async (page) => { await scroll(page, 16, 26); await wait(600) },
    },
    {
      cap: { en: 'Pick one — it chooses the spread.', ko: '하나 고르면 배치는 앱이 정해요' },
      pos: 'top', hold: 3.0,
      act: async (page) => { await openTopic(page, 28); await wait(700) },
    },
    {
      cap: { en: 'And the positions match the question.', ko: '카드 자리도 질문에 맞춰요' },
      pos: 'top', hold: 4.2,
      act: async (page) => { await pickCards(page, 1); await untilReading(page); await wait(2600) },
    },
    {
      cap: { en: '49 questions. Free on Google Play.', ko: '질문 49개. 구글 플레이에서 무료.' },
      pos: 'top', hold: 3.2,
      act: async (page) => { await scroll(page, 16); await wait(800) },
    },
  ],
}

// ── 3편: 오늘의 카드는 하루 고정 ───────────────────────────
const ep3 = {
  id: 'daily',
  title: { en: 'One card. It stays all day. | Tarot #shorts', ko: '하루 한 장, 바뀌지 않아요 | 타로 #shorts' },
  // 뒤집힌 오늘의 카드를 먼저 보여 준다 — 첫 1초가 결과여야 한다
  // 목록 맨 위 「오늘의 카드」 줄은 .tile 이 아니라 .today-row 다 — 처음에 틀려서
  // 3편이 통째로 질문 목록만 보여 줬다.
  prelude: async (page) => {
    await page.waitForSelector('.intro')
    await enterApp(page)
    await page.waitForSelector('.today-row', { timeout: 15000 })
    await page.click('.today-row')
    // 「뒤집기」 단추가 뜰 때까지. 이미 뒤집힌 날이면 단추가 없으므로 기다리다 그냥 넘어간다.
    await page
      .waitForFunction(() => [...document.querySelectorAll('button.btn')].some((x) => !x.className.includes('ghost')), { timeout: 8000 })
      .catch(() => {})
    await wait(900)
    await page.evaluate(() => {
      const b = [...document.querySelectorAll('button.btn')].find((x) => !x.className.includes('ghost'))
      if (b) b.click()
    })
    await untilReading(page).catch(() => {})
    await wait(1800)
  },
  scenes: [
    {
      cap: { en: 'This is today’s card.', ko: '이게 오늘의 카드예요' },
      pos: 'top', hold: 2.6,
      act: async () => { await wait(2000) },
    },
    {
      cap: { en: 'Drawn once, in the morning.', ko: '아침에 한 번 뽑아요' },
      pos: 'top', hold: 3.0,
      act: async (page) => { await scroll(page, 14); await wait(900) },
    },
    {
      cap: { en: 'Come back at night —<br>it is still the same card.', ko: '밤에 다시 봐도<br>같은 카드예요' },
      pos: 'top', hold: 3.8,
      act: async (page) => { await scroll(page, 16, -22); await wait(1600) },
    },
    {
      cap: { en: 'No re-rolls.', sub: 'A day deserves one answer', ko: '다시 뽑기는 없어요', koSub: '하루에는 한 가지 답이면 충분하니까요' },
      pos: 'top', hold: 3.6,
      act: async (page) => { await scroll(page, 18); await wait(900) },
    },
    {
      cap: { en: 'Free on Google Play.', ko: '구글 플레이에서 무료예요' },
      pos: 'top', hold: 2.8,
      act: async (page) => { await scroll(page, 12); await wait(700) },
    },
  ],
}

export const EPISODES = { pick: ep1, question: ep2, daily: ep3 }

// 끝 화면 — 채널 색(검정·민트·노랑). 앱 화면이 아니라 채널 화면이다.
export const END_CARD = {
  en: { line1: 'Tarot Card Reading', line2: 'Search it on Google Play', brand: 'JWONDER STUDIO' },
  ko: { line1: 'Tarot Card Reading', line2: '구글 플레이에서 검색', brand: 'JWONDER STUDIO' },
}
