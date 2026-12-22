// JWONDER STUDIO 쇼츠 만들기  (npm run video -- <편> <언어>)
//
//   npm run video -- pick en        1편 영어
//   npm run video -- question ko    2편 한국어
//   npm run video                   전편 × 전언어
//
// 대본(자막·조작)은 tools/video-scenes.mjs 에 있다. 이 파일은 녹화와 묶기만 한다.
//
// 채널 규격 — D:\project\APP\_brand\채널_영상_올리기.md 에서 온 것:
//   · 1080×1920 세로, 60초 안쪽
//   · **아래 350px·오른쪽 150px 는 유튜브 버튼이 덮는다.** 자막은 그 밖에 둔다
//   · 올리는 파일은 10MB 미만(내장 브라우저 올리기 한도)
//   · ffmpeg 는 -threads 2 (사장님 PC 가 꺼진 적 있다)
//   · 첫 1초에 결과, 끝 3초에 채널 끝 화면
//
// 자막은 **브라우저 안에서** 그린다. ffmpeg drawtext 나 SVG 로 한글을 얹으면 글꼴이 깨진다.

import puppeteer from 'puppeteer-core'
import { mkdir, rm, writeFile } from 'node:fs/promises'
import { existsSync, statSync } from 'node:fs'
import { execFileSync } from 'node:child_process'
import { join } from 'node:path'
import { EPISODES, LANGS, END_CARD } from './video-scenes.mjs'

const URL = process.env.SHOTS_URL || 'http://localhost:5174/'
const W = 360, H = 640, DSF = 3        // → 1080 × 1920
const FPS = 15
const OUT = 'video'

// 유튜브가 덮는 자리. 1920 중 아래 350px = 18.2% → 360×640 기준 117px.
// 오른쪽 150px = 13.9% → 50px. 자막은 이 밖에 둔다.
const SAFE_BOTTOM = 117
const SAFE_RIGHT = 50

const CHROME = [
  'C:/Program Files/Google/Chrome/Application/chrome.exe',
  'C:/Program Files (x86)/Google/Chrome/Application/chrome.exe',
  `${process.env.LOCALAPPDATA}/Google/Chrome/Application/chrome.exe`,
].find((p) => p && existsSync(p))
if (!CHROME) { console.error('크롬을 못 찾았습니다.'); process.exit(1) }

const wait = (ms) => new Promise((r) => setTimeout(r, ms))

// ── 자막 + 끝 화면 ─────────────────────────────────────────
// 채널 색: 검정 #0C0E13 · 민트 #2BF0C0 · 노랑 #FFD84D (정체성 9-00장)
const OVERLAY_CSS = `
#vcap {
  position: fixed; left: 0; right: ${SAFE_RIGHT}px; z-index: 99999;
  padding: 0 16px; text-align: center; pointer-events: none;
  font-family: -apple-system, 'Segoe UI', 'Malgun Gothic', sans-serif;
  opacity: 0; transition: opacity .3s ease;
}
#vcap.on { opacity: 1; }
#vcap .box {
  display: inline-block; background: #0C0E13;
  border: 1.5px solid #2BF0C0; border-radius: 12px;
  padding: 10px 15px; color: #fff; font-size: 16px; font-weight: 700;
  line-height: 1.45; letter-spacing: -.01em; word-break: keep-all;
  box-shadow: 0 10px 34px rgba(0,0,0,.9), 0 0 0 7px rgba(12,14,19,.6);
}
#vcap .box b { color: #FFD84D; }
#vcap .sub { display: block; margin-top: 4px; font-size: 12px; font-weight: 500; color: #2BF0C0; }
#vend {
  position: fixed; inset: 0; z-index: 100000; display: none;
  background: #0C0E13; color: #fff; text-align: center;
  flex-direction: column; align-items: center; justify-content: center;
  font-family: -apple-system, 'Segoe UI', 'Malgun Gothic', sans-serif;
}
#vend.on { display: flex; }
#vend .star { font-size: 54px; color: #FFD84D; line-height: 1; margin-bottom: 20px; }
#vend .l1 { font-size: 27px; font-weight: 800; color: #2BF0C0; letter-spacing: -.01em; }
#vend .l2 { font-size: 15px; margin-top: 10px; color: #cfd6dd; }
#vend .brand { margin-top: 34px; font-size: 13px; letter-spacing: .22em; color: #FFD84D; font-weight: 700; }
`

const setCaption = (page, html, pos, sub) =>
  page.evaluate((t, p, s, safe) => {
    const el = document.getElementById('vcap')
    if (!el) return
    el.style.top = p === 'top' ? '14px' : ''
    el.style.bottom = p === 'top' ? '' : `${safe + 10}px`
    el.innerHTML = t ? `<span class="box">${t}${s ? `<span class="sub">${s}</span>` : ''}</span>` : ''
    el.classList.toggle('on', !!t)
  }, html, pos, sub || null, SAFE_BOTTOM)

const showEnd = (page, card) =>
  page.evaluate((c) => {
    const el = document.getElementById('vend')
    el.innerHTML = `<div class="star">★</div><div class="l1">${c.line1}</div>` +
      `<div class="l2">${c.line2}</div><div class="brand">${c.brand}</div>`
    el.classList.add('on')
  }, card)

// ── 한 편 만들기 ───────────────────────────────────────────
async function makeOne(browser, ep, lang) {
  const frames = join(OUT, `_f-${ep.id}-${lang}`)
  await rm(frames, { recursive: true, force: true })
  await mkdir(frames, { recursive: true })

  const page = await browser.newPage()
  await page.setViewport({ width: W, height: H, deviceScaleFactor: DSF, isMobile: true, hasTouch: true })
  // 역방향은 진짜 기능이지만 홍보 영상에서 카드가 거꾸로 서 있으면 고장으로 보인다.
  // 역방향 자체가 주제인 편은 ep.settings 로 되켠다.
  const settings = { lang, reversals: false, sound: false, soundFix: 2, ...(ep.settings || {}) }
  await page.evaluateOnNewDocument((s) => {
    try { localStorage.setItem('arcana.settings', JSON.stringify(s)) } catch {}
  }, settings)
  await page.goto(URL, { waitUntil: 'networkidle0' })
  await page.addStyleTag({ content: OVERLAY_CSS })
  await page.evaluate(() => {
    for (const id of ['vcap', 'vend']) {
      const d = document.createElement('div'); d.id = id; document.body.appendChild(d)
    }
  })

  // 녹화 전 준비 — 결과 화면까지 미리 만들어 둔다.
  // 채널 규칙이 「첫 1초에 가장 재밌는 장면」 이라, 인트로부터 찍으면 규격에 어긋난다.
  if (ep.prelude) await ep.prelude(page)

  let n = 0
  const stamps = []
  const pending = []
  const client = await page.createCDPSession()
  client.on('Page.screencastFrame', async (f) => {
    const name = `f${String(n++).padStart(5, '0')}.jpg`
    // 중계는 '바뀔 때마다' 보낸다 — 간격이 제각각이라 받은 시각을 같이 적어 둔다
    stamps.push({ name, t: (f.metadata && f.metadata.timestamp) || Date.now() / 1000 })
    pending.push(writeFile(join(frames, name), Buffer.from(f.data, 'base64')))
    try { await client.send('Page.screencastFrameAck', { sessionId: f.sessionId }) } catch {}
  })
  await client.send('Page.startScreencast', { format: 'jpeg', quality: 86, maxWidth: 1080, maxHeight: 1920, everyNthFrame: 1 })

  for (const sc of ep.scenes) {
    const cap = lang === 'ko' ? sc.cap.ko : sc.cap.en
    const sub = lang === 'ko' ? sc.cap.koSub : sc.cap.sub
    await setCaption(page, cap, sc.pos || 'top', sub)
    await Promise.all([sc.act(page, lang), wait(sc.hold * 1000)])
  }

  // 끝 화면 — 앱이 아니라 채널 화면
  await setCaption(page, '', 'top')
  await showEnd(page, END_CARD[lang] || END_CARD.en)
  await wait(2800)

  try { await client.send('Page.stopScreencast') } catch {}
  await Promise.all(pending)
  await page.close()

  // ── 묶기 ──────────────────────────────────────────────
  // 프레임마다 머문 시간이 다르므로 concat 목록에 duration 을 하나씩 적는다.
  // 고정 fps 로 묶으면 움직임이 많던 구간이 그만큼 늘어진다.
  stamps.sort((a, b) => a.t - b.t)
  const lines = []
  for (let i = 0; i < stamps.length; i++) {
    // 마지막 장은 끝 화면이다. 다음 프레임이 없어 간격을 못 재므로 2.8초를 따로 준다.
    const dur = i + 1 < stamps.length ? Math.min(Math.max(stamps[i + 1].t - stamps[i].t, 1 / 60), 4) : 2.8
    lines.push(`file '${stamps[i].name}'`, `duration ${dur.toFixed(4)}`)
  }
  lines.push(`file '${stamps[stamps.length - 1].name}'`)
  const listPath = join(frames, 'list.txt')
  await writeFile(listPath, lines.join('\n'))

  const out = join(OUT, `tarot-${ep.id}-${lang}.mp4`)
  execFileSync('ffmpeg', [
    '-y', '-hide_banner', '-loglevel', 'error', '-threads', '2',
    '-f', 'concat', '-safe', '0', '-i', listPath,
    '-vf', `fps=${FPS},scale=1080:1920:flags=lanczos,format=yuv420p`,
    '-c:v', 'libx264', '-preset', 'medium', '-crf', '23',
    '-movflags', '+faststart',
    out,
  ], { stdio: 'inherit' })

  await rm(frames, { recursive: true, force: true })
  const secs = stamps[stamps.length - 1].t - stamps[0].t + 2.8
  return { out, secs, frames: n }
}

// ── 실행 ───────────────────────────────────────────────────
const argEp = process.argv[2]
const argLang = process.argv[3]
const eps = argEp && EPISODES[argEp] ? [EPISODES[argEp]] : Object.values(EPISODES)
const langs = argLang ? [argLang] : LANGS

await mkdir(OUT, { recursive: true })   // 폴더를 통째로 지우지 않는다 — 먼저 만든 판이 날아간다
const browser = await puppeteer.launch({
  executablePath: CHROME,
  headless: 'new',
  args: [`--window-size=${W},${H}`, '--hide-scrollbars', '--autoplay-policy=no-user-gesture-required'],
})

const made = []
try {
  for (const ep of eps) {
    for (const lang of langs) {
      const r = await makeOne(browser, ep, lang)
      made.push({ ep: ep.id, lang, ...r })
      console.log(`  ✓ ${ep.id}/${lang}  ${r.secs.toFixed(1)}초  ${r.frames}프레임`)
    }
  }
} finally {
  await browser.close()
}

console.log('\n편        언어  길이     크기      제목')
for (const m of made) {
  const mb = statSync(m.out).size / 1048576
  const warn = mb >= 10 ? ' ❌10MB초과' : ''
  console.log(`${m.ep.padEnd(10)}${m.lang.padEnd(5)} ${m.secs.toFixed(1)}초  ${mb.toFixed(1)}MB${warn}   ${EPISODES[m.ep].title[m.lang]}`)
}
console.log('\n소리는 없습니다 — 스튜디오 편집기에서 오디오 보관함 곡을 얹으세요.')
