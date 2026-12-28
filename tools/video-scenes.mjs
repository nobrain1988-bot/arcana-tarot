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

// ── 설정 시트 조작 ─────────────────────────────────────────
const gear = async (page) => {
  await page.click('.gear')
  await page.waitForSelector('.sheet', { timeout: 10000 })
  await wait(520)
}
// 시트는 max-height 88vh 에 overflow-y:auto 다 — 창이 아니라 시트를 굴려야 한다.
const sheetScroll = async (page, steps, px = 18, ms = 55) => {
  for (let i = 0; i < steps; i++) {
    await page.evaluate((d) => { const s = document.querySelector('.sheet'); if (s) s.scrollBy(0, d) }, px)
    await wait(ms)
  }
}
const closeSheet = async (page) => {
  await page.evaluate(() => {
    const b = [...document.querySelectorAll('.sheet button.btn.ghost')].pop()
    if (b) b.click()
  })
  await page.waitForFunction(() => !document.querySelector('.sheet'), { timeout: 8000 }).catch(() => {})
  await wait(420)
}
// 언어 줄은 시트 안에서 유일한 button.between 이다(스위치는 role=switch 라 안 걸린다).
const LANG_ORDER = ['en', 'es', 'pt', 'ko', 'ja', 'ru', 'tr', 'fr', 'de']
const pickLang = async (page, code) => {
  await page.evaluate((i) => {
    const rows = document.querySelectorAll('.sheet button.between')
    if (rows[i]) rows[i].click()
  }, LANG_ORDER.indexOf(code))
  await wait(1200)   // 카드 팩은 그때 불러온다 — 기다리지 않으면 영어가 잠깐 남는다
}
// 시트의 첫 스위치가 역방향, 둘째가 소리다
const toggleReversals = async (page) => {
  await page.evaluate(() => {
    const sw = document.querySelectorAll('.sheet [role="switch"]')
    if (sw[0]) sw[0].click()
  })
  await wait(620)
}
const goTab = async (page, idx) => {
  await page.evaluate((k) => { const t = document.querySelectorAll('.tabbar .tab'); if (t[k]) t[k].click() }, idx)
  await wait(950)
}
// 몇 장짜리 스프레드인지 모를 때 — 고르는 판이 사라질 때까지 누른다
const pickAll = async (page, gapMs = 240) => {
  for (let i = 0; i < 4; i++) {
    if (await page.evaluate(() => !document.querySelector('.pick-grid'))) break
    await page.evaluate((k) => {
      const g = document.querySelectorAll('.pick-card')
      if (g.length) g[Math.min(k * 5 + 2, g.length - 1)].click()
    }, i)
    await wait(gapMs)
  }
}
// 역방향 카드가 한 장이라도 있나. alt/aria-label 의 ', reversed' 는 번역하지 않으므로
// 어느 언어로 찍어도 이 검사가 통한다(CardArt.jsx).
const hasReversed = (page) =>
  page.evaluate(() => !!document.querySelector('img[alt*=", reversed"], [aria-label*=", reversed"]'))
// 맨 앞 카드가 역방향인가. 자막이 '이 카드는 역방향' 이라고 말하는데 첫 장이 정방향이면
// 보는 사람은 다른 카드를 찾느라 자막을 놓친다 — 첫 장이 걸릴 때까지 다시 뽑는다.
const firstReversed = (page) =>
  page.evaluate(() => {
    const el = document.querySelector('.spread-row img, .spread-row [aria-label]')
    if (!el) return false
    const s = el.getAttribute('alt') || el.getAttribute('aria-label') || ''
    return /,\s*reversed/.test(s)
  })

// ── 4편: 카드 뜻까지 9개 국어 ──────────────────────────────
// 같은 카드가 그대로 있는데 글만 바뀌는 게 이 편의 전부다.
// App.jsx 의 interpret() 가 ui·t 를 의존성으로 들고 있어서, 언어를 바꾸면
// 이미 뽑아 둔 리딩이 그 자리에서 다시 번역된다 — 다시 뽑을 필요가 없다.
const TARGETS = { en: ['es', 'ja'], ko: ['en', 'es'] }
const ep4 = {
  id: 'lang',
  title: { en: 'Your cards, in your language | Tarot #shorts', ko: '카드 뜻까지 9개 국어로 | 타로 #shorts' },
  prelude: async (page) => {
    await page.waitForSelector('.intro')
    await enterApp(page)
    await openTopic(page, 5)
    await pickCards(page, 3, 240)
    await untilReading(page)
    await scroll(page, 10)
    await wait(1000)
  },
  scenes: [
    {
      cap: { en: 'This reading is in English.', ko: '이 리딩은 한국어로 나왔어요' },
      pos: 'top', hold: 2.4,
      act: async () => { await wait(1900) },
    },
    {
      cap: { en: 'Only because that is your phone’s language.', ko: '폰 언어가 한국어라서 그래요' },
      pos: 'top', hold: 3.2,
      act: async (page) => { await gear(page); await wait(900) },
    },
    {
      cap: { en: 'It speaks <b>9</b>.', ko: '<b>9개 국어</b>를 해요' },
      pos: 'top', hold: 3.6,
      act: async (page) => { await sheetScroll(page, 13, 16); await wait(700) },
    },
    {
      cap: { en: 'Tap one.', ko: '하나만 누르면' },
      pos: 'top', hold: 2.8,
      act: async (page, l) => { await pickLang(page, TARGETS[l][0]); await closeSheet(page) },
    },
    {
      cap: { en: 'Same three cards. Now Spanish.', ko: '같은 세 장, 이번엔 영어로' },
      pos: 'top', hold: 4.0,
      act: async (page) => { await scroll(page, 14); await wait(1400) },
    },
    {
      cap: { en: 'Not just the buttons —', ko: '버튼만 바뀌는 게 아니라 —' },
      pos: 'top', hold: 3.4,
      act: async (page, l) => { await gear(page); await pickLang(page, TARGETS[l][1]); await closeSheet(page) },
    },
    {
      cap: { en: '— the card meanings too.', ko: '— 카드 해석까지 바뀌어요' },
      pos: 'top', hold: 4.2,
      act: async (page) => { await scroll(page, 16); await wait(1600) },
    },
    {
      cap: {
        en: '9 languages, written one by one.', sub: 'Not run through a translator',
        ko: '9개 언어를 하나씩 따로 썼어요', koSub: '번역기를 돌린 게 아니에요',
      },
      pos: 'top', hold: 3.4,
      act: async (page) => { await scroll(page, 12); await wait(900) },
    },
  ],
}

// ── 5편: 역방향을 끄고 켠다 ────────────────────────────────
// 이 편만 역방향을 켜고 녹화한다. 거꾸로 선 카드를 보여 주는 게 주제라서.
const ep5 = {
  id: 'reversals',
  settings: { reversals: true },
  title: { en: 'Reversed cards: your call | Tarot #shorts', ko: '역방향, 켜고 끌 수 있어요 | 타로 #shorts' },
  prelude: async (page) => {
    await page.waitForSelector('.intro')
    await enterApp(page)
    // 역방향은 확률이라 한 장도 안 걸릴 수 있다. 걸릴 때까지 다시 뽑는다.
    for (let i = 0; i < 8; i++) {
      await openTopic(page, 5)
      await pickCards(page, 3, 220)
      await untilReading(page)
      await wait(700)
      if (await firstReversed(page)) break
      // 8번째까지 안 걸리면(확률 1/256) 역방향이 한 장이라도 있으면 그걸로 간다
      if (i === 7 && (await hasReversed(page))) break
      await drawAgain(page)
    }
    await scroll(page, 6)
    await wait(900)
  },
  scenes: [
    {
      cap: { en: 'This card came up <b>reversed</b>.', ko: '이 카드는 <b>역방향</b>으로 나왔어요' },
      pos: 'top', hold: 2.8,
      act: async () => { await wait(2200) },
    },
    {
      cap: { en: 'Upside down, it says something else.', ko: '거꾸로 서면 뜻이 달라져요' },
      pos: 'top', hold: 3.8,
      act: async (page) => { await scroll(page, 5); await wait(2200) },
    },
    {
      cap: { en: 'Some readers use it. Some never do.', ko: '쓰는 리더도 있고, 안 쓰는 리더도 있어요' },
      pos: 'top', hold: 3.2,
      act: async (page) => { await scroll(page, 8); await wait(1200) },
    },
    {
      cap: { en: 'So it is a switch.', ko: '그래서 스위치로 뒀어요' },
      pos: 'top', hold: 4.0,
      act: async (page) => { await gear(page); await sheetScroll(page, 30, 22, 36); await wait(900) },
    },
    {
      cap: { en: 'Turn it off —', ko: '끄고 나면 —' },
      pos: 'top', hold: 2.8,
      act: async (page) => { await toggleReversals(page); await wait(900) },
    },
    {
      cap: { en: '— and every card lands upright.', ko: '— 전부 정방향으로 나와요' },
      pos: 'top', hold: 5.2,
      act: async (page) => {
        await closeSheet(page)
        await drawAgain(page)
        await openTopic(page, 5)
        await pickCards(page, 3, 220)
        await untilReading(page)
        await wait(1200)
      },
    },
    {
      cap: { en: 'Your deck, your rules.', ko: '내 덱은 내 방식대로' },
      pos: 'top', hold: 3.0,
      act: async (page) => { await scroll(page, 14); await wait(900) },
    },
  ],
}

// ── 6편: 뽑은 건 알아서 쌓이고, 폰 밖으로 안 나간다 ────────
// 일기를 채우려면 기록이 있어야 한다. 가짜로 넣지 않고 녹화 전에 실제로 세 번 뽑는다.
const ep6 = {
  id: 'journal',
  title: { en: 'Every reading saves itself | Tarot #shorts', ko: '뽑은 건 알아서 쌓여요 | 타로 #shorts' },
  prelude: async (page) => {
    await page.waitForSelector('.intro')
    await enterApp(page)
    for (const idx of [5, 28, 12]) {
      await openTopic(page, idx)
      await pickAll(page, 200)
      await untilReading(page)
      await wait(500)
      await drawAgain(page)
    }
    await goTab(page, 1)
    await wait(900)
  },
  scenes: [
    {
      cap: { en: 'Every reading you drew is already here.', ko: '뽑은 리딩이 벌써 여기 다 있어요' },
      pos: 'top', hold: 3.0,
      act: async () => { await wait(2400) },
    },
    {
      cap: { en: 'You never pressed save.', ko: '저장을 누른 적도 없는데요' },
      pos: 'top', hold: 3.2,
      act: async (page) => { await scroll(page, 14); await wait(1200) },
    },
    {
      cap: { en: 'The date, the cards, what it said.', ko: '날짜, 카드, 뭐라고 했는지까지' },
      pos: 'top', hold: 3.6,
      act: async (page) => { await scroll(page, 16); await wait(1300) },
    },
    {
      cap: { en: 'And none of it leaves the phone.', ko: '그런데 폰 밖으로는 안 나가요' },
      pos: 'top', hold: 3.4,
      act: async (page) => { await scroll(page, 16); await wait(1300) },
    },
    {
      cap: { en: 'No account. Nothing uploaded.', sub: 'There is no server to send it to', ko: '계정도 없고, 어디로도 안 보내요', koSub: '보낼 서버 자체가 없어요' },
      pos: 'top', hold: 4.2,
      act: async (page) => { await gear(page); await sheetScroll(page, 40, 22); await wait(900) },
    },
    {
      cap: { en: 'Free on Google Play.', ko: '구글 플레이에서 무료예요' },
      pos: 'top', hold: 2.8,
      act: async (page) => { await closeSheet(page); await wait(800) },
    },
  ],
}

// ── 7편: 1909년 원본 그림 ──────────────────────────────────
// 예/아니오는 한 장짜리라 카드가 가장 크게 나온다(ResultView 의 single → 210px).
// 그 큰 한 장으로 열고, 세 장이 뒤집히는 연출과 일기에 쌓인 카드 그림으로 받는다.
const ep7 = {
  id: 'art',
  title: { en: 'The real 1909 cards | Tarot #shorts', ko: '1909년 그 그림 그대로예요 | 타로 #shorts' },
  prelude: async (page) => {
    await page.waitForSelector('.intro')
    await enterApp(page)
    await openTopic(page, 28)
    await pickAll(page, 240)
    await untilReading(page)
    await wait(1400)
  },
  scenes: [
    {
      cap: { en: 'This is the deck from <b>1909</b>.', ko: '<b>1909년</b>에 나온 그 덱이에요' },
      pos: 'top', hold: 2.8,
      act: async () => { await wait(2200) },
    },
    {
      cap: { en: 'Rider–Waite–Smith —<br>the one everybody pictures.', ko: '라이더-웨이트-스미스 —<br>타로 하면 떠오르는 그 그림' },
      pos: 'top', hold: 3.6,
      act: async (page) => { await scroll(page, 5); await wait(2300) },
    },
    {
      cap: { en: 'Not redrawn. The original artwork.', ko: '새로 그린 게 아니라 원본 그대로예요' },
      pos: 'top', hold: 3.4,
      act: async (page) => { await scroll(page, 4); await wait(2000) },
    },
    {
      cap: { en: 'All <b>78</b> of them.', ko: '<b>78장</b> 전부요' },
      pos: 'top', hold: 5.4,
      act: async (page) => {
        await drawAgain(page)
        await openTopic(page, 5)
        await pickCards(page, 3, 240)
        await untilReading(page)
        await wait(1500)
      },
    },
    {
      cap: { en: 'You will meet all of them eventually.', ko: '뽑다 보면 다 만나게 돼요' },
      pos: 'top', hold: 4.0,
      act: async (page) => { await goTab(page, 1); await scroll(page, 16); await wait(1200) },
    },
    {
      cap: { en: 'Free on Google Play.', ko: '구글 플레이에서 무료예요' },
      pos: 'top', hold: 2.8,
      act: async (page) => { await scroll(page, 12); await wait(800) },
    },
  ],
}

// ── 8편: 리딩을 그림 한 장으로 ─────────────────────────────
// 데스크톱 크롬에는 폰 공유 시트가 없다(navigator.share 가 없어서 클립보드로 떨어진다).
// 그래서 그 자리를 우리가 대신 받는다 — **그림은 앱 코드(share.js 의 makeShareImage)가
// 실제로 만든 진짜 파일이다.** 화면에 가짜로 그려 넣는 게 아니다.
const catchShare = (page) =>
  page.evaluate(() => {
    window.__shot = null
    navigator.canShare = () => true
    navigator.share = async (data) => {
      const f = data && data.files && data.files[0]
      if (f) window.__shot = URL.createObjectURL(f)
    }
  })
const tapShare = async (page) => {
  await page.evaluate(() => {
    const b = document.querySelector('.stack button.btn.ghost')
    if (b) { b.scrollIntoView({ block: 'center' }); b.click() }
  })
  await page.waitForFunction(() => !!window.__shot, { timeout: 20000 }).catch(() => {})
  await wait(500)
}
// 공유 그림은 1080×1350(4:5)이다. 아래 117px·위 자막 자리를 비우고 가운데에 놓는다.
const showShot = (page) =>
  page.evaluate(() => {
    let el = document.getElementById('vshot')
    if (!el) {
      el = document.createElement('div')
      el.id = 'vshot'
      el.style.cssText =
        'position:fixed;inset:0;z-index:99998;background:#0C0E13;' +
        'display:flex;align-items:center;justify-content:center;padding:84px 16px 124px;'
      document.body.appendChild(el)
    }
    el.innerHTML = window.__shot
      ? '<img src="' + window.__shot + '" style="max-width:100%;max-height:100%;border-radius:10px;' +
        'box-shadow:0 18px 60px rgba(0,0,0,.85);border:1px solid rgba(43,240,192,.3)">'
      : ''
    el.style.display = 'flex'
  })
const hideShot = (page) =>
  page.evaluate(() => { const e = document.getElementById('vshot'); if (e) e.style.display = 'none' })

const ep8 = {
  id: 'share',
  title: { en: 'Your reading, as one image | Tarot #shorts', ko: '리딩이 그림 한 장이 돼요 | 타로 #shorts' },
  prelude: async (page) => {
    await page.waitForSelector('.intro')
    await catchShare(page)
    await enterApp(page)
    await openTopic(page, 5)
    await pickCards(page, 3, 240)
    await untilReading(page)
    await wait(900)
    await tapShare(page)      // 녹화 전에 한 번 — 첫 1초가 그림이어야 한다
    await showShot(page)
    await wait(600)
  },
  scenes: [
    {
      cap: { en: 'Your reading, as one image.', ko: '리딩이 그림 한 장이 돼요' },
      pos: 'top', hold: 3.0,
      act: async () => { await wait(2400) },
    },
    {
      cap: { en: 'The cards, the meaning, your question.', ko: '카드, 뜻, 물어본 질문까지' },
      pos: 'top', hold: 3.4,
      act: async () => { await wait(2800) },
    },
    {
      cap: { en: 'One tap made it.', ko: '한 번 누르면 돼요' },
      pos: 'top', hold: 3.4,
      act: async (page) => { await hideShot(page); await wait(700); await scroll(page, 14); await wait(900) },
    },
    {
      cap: { en: 'This one.', ko: '여기요' },
      pos: 'top', hold: 3.2,
      act: async (page) => { await tapShare(page); await wait(1200) },
    },
    {
      cap: { en: 'Ready to post. Nothing to crop.', ko: '그대로 올리면 돼요. 자를 데가 없어요' },
      pos: 'top', hold: 3.6,
      act: async (page) => { await showShot(page); await wait(2600) },
    },
    {
      cap: { en: 'Free on Google Play.', ko: '구글 플레이에서 무료예요' },
      pos: 'top', hold: 2.8,
      act: async () => { await wait(2200) },
    },
  ],
}

export const EPISODES = { pick: ep1, question: ep2, daily: ep3, lang: ep4, reversals: ep5, journal: ep6, art: ep7, share: ep8 }

// 끝 화면 — 채널 색(검정·민트·노랑). 앱 화면이 아니라 채널 화면이다.
export const END_CARD = {
  en: { line1: 'Tarot Card Reading', line2: 'Search it on Google Play', brand: 'JWONDER STUDIO' },
  ko: { line1: 'Tarot Card Reading', line2: '구글 플레이에서 검색', brand: 'JWONDER STUDIO' },
}
