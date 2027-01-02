// Run from the repository root with Node.js 20 or later.
// npm install --no-save --package-lock=false playwright@1.56.1
// npx playwright install chromium
// node --test tests/regression.cjs
const { test } = require('node:test')
const { chromium } = require('playwright')
const assert = require('node:assert/strict')
const { readFileSync } = require('node:fs')
const { join } = require('node:path')
test('모바일 수량 입력, 복원, 인수인계 날짜와 버전 표시', async (t) => {
  const b = await chromium.launch({
    executablePath: process.env.CHROMIUM_PATH || undefined,
  })
  t.after(() => b.close())

  const p = await b.newPage({
    isMobile: true,
    hasTouch: true,
    viewport: { width: 360, height: 640 },
    serviceWorkers: 'block',
    reducedMotion: 'reduce',
    timezoneId: 'Asia/Seoul',
  })
  p.setDefaultTimeout(10000)
  await p.clock.setFixedTime(new Date('2027-01-03T12:00:00+09:00'))
  const tap = (s) => p.tap(s)
  const errors = []
  p.on('pageerror', (e) => errors.push(e))
  // Serve only this checkout's HTML in an isolated browser context.
  const origin = 'http://localhost/'
  const html = readFileSync(join(__dirname, '..', 'index.html'), 'utf8')
  await p.route('**/*', (route) => {
    const url = new URL(route.request().url())
    if (
      url.origin === 'http://localhost' &&
      ['/', '/index.html'].includes(url.pathname)
    )
      return route.fulfill({
        contentType: 'text/html; charset=utf-8',
        body: html,
      })
    return route.abort()
  })
  await p.goto(origin)
  async function add(i, day, n) {
    await tap('[data-id=i' + i + ']')
    if (day) {
      await tap('#dateChoice')
      const btn = await p.locator('#bAddV').boundingBox()
      assert(btn.y + btn.height <= p.viewportSize().height)
      if (day.startsWith('2026')) await tap('#calPrev')
      await tap('[data-day="' + day + '"]')
    }
    await tap('[data-d="' + n + '"]')
    await tap('#bAddV')
  }
  // Undo removes the amount, so only the January date should count.
  await add(0, '2026-12-29', 2)
  await tap('#tUndo')
  await add(1, '2027-01-02', 3)
  await tap('#bTot')
  await tap('#bFold')
  const date = () => p.locator('#tot td.d').nth(0).textContent()
  assert.equal(await date(), '1/2')
  assert.equal(await p.locator('#tot td.q').first().textContent(), '3')
  assert.equal(await p.locator('#tot td.d').count(), 6)
  await tap('#vTot .back')
  await add(0, null, 0.5)
  await p.reload()
  await tap('#bTot')
  await tap('#bFold')
  assert.equal(await date(), '12/29')
  assert.equal(await p.locator('#tot td.q').first().textContent(), '3.5')
  await tap('#vTot .back')
  for (let i of [0, 1]) {
    await tap('[data-id=i' + i + ']')
    await tap('#history summary')
    await tap('[data-x="0"]')
    await tap('#vIn .back')
  }
  await tap('#bTot')
  await tap('#bFold')
  assert.equal(await date(), '')
  await tap('#vTot .back')
  await tap('#switchMode')
  await add(1, null, 1)
  await tap('#bReset')
  await tap('#rsYes')
  assert.equal(await p.locator('.it.on').count(), 0)
  await tap('#tUndo')
  assert.equal(await p.locator('.it.on').count(), 1)
  await tap('#menu')
  await tap('#bEdit')
  const version = await p
    .locator('meta[name="backlog-version"]')
    .getAttribute('content')
  assert.equal(await p.innerText('#appVersion'), '백로그 v' + version)
  assert.deepEqual(errors, [])
})
