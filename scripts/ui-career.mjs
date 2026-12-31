import { chromium } from 'playwright'

const base = process.env.APP_URL || 'http://127.0.0.1:4173/'

function assert(cond, msg) {
  if (!cond) throw new Error(msg)
}

const browser = await chromium.launch({
  executablePath: '/usr/local/bin/google-chrome',
  args: ['--no-sandbox'],
})
const context = await browser.newContext({
  viewport: { width: 390, height: 844 },
  isMobile: true,
  hasTouch: true,
  deviceScaleFactor: 2,
  serviceWorkers: 'block',
})
const page = await context.newPage()
const errors = []
page.on('pageerror', (err) => errors.push(String(err)))
page.on('console', (msg) => {
  if (msg.type() === 'error') errors.push(msg.text())
})

async function text() {
  return page.locator('body').innerText()
}

async function settleEvents() {
  for (let i = 0; i < 4; i += 1) {
    const body = await text()
    if (!/life around the game/i.test(body)) return
    await page.locator('[data-action="event"]').first().click({ force: true })
    await page.waitForTimeout(120)
  }
}

await page.goto(base, { waitUntil: 'networkidle' })
await page.getByRole('heading', { name: 'Kick On' }).waitFor()
await page.getByRole('button', { name: 'New' }).first().click({ force: true })
await page.locator('[data-field="first"]').fill('Alex')
await page.locator('[data-field="last"]').fill('Harwick')
await page.getByRole('button', { name: 'Start at age 14' }).click({ force: true })
await page.getByRole('button', { name: 'Play match' }).waitFor()

await page.getByRole('button', { name: 'Kicking' }).click({ force: true })
await page.getByRole('button', { name: 'Play match' }).click({ force: true })
await page.getByRole('button', { name: 'Continue' }).waitFor()
const report = await text()
assert(report.includes('Match report') || report.includes('Bye'), 'match report missing')
await page.screenshot({ path: '/tmp/kick-on-match.png', fullPage: true })
await page.getByRole('button', { name: 'Continue' }).click({ force: true })
await page.waitForTimeout(80)
await settleEvents()

await page.getByRole('button', { name: 'Stats' }).click({ force: true })
await page.getByText('Attributes').waitFor()
await page.screenshot({ path: '/tmp/kick-on-stats.png', fullPage: true })
await page.getByRole('button', { name: 'Week' }).click({ force: true })

await page.waitForTimeout(200)
await page.reload({ waitUntil: 'networkidle' })
await page.getByRole('button', { name: 'Continue last career' }).click({ force: true })
await settleEvents()
await page.getByRole('button', { name: 'Sim season' }).waitFor()

let guard = 0
let sawCoach = false
while (guard < 90) {
  guard += 1
  await settleEvents()
  const body = await text()
  if (/legacy/i.test(body) && /playing seasons/i.test(body)) break
  if (/boots can come off/i.test(body)) {
    await page.locator('[data-action="coach-offer"]').first().click({ force: true })
    await page.waitForTimeout(120)
    sawCoach = true
    continue
  }
  if (await page.locator('[data-action="draft-yes"]').count()) {
    await page.locator('[data-action="draft-yes"]').click({ force: true })
    await page.waitForTimeout(120)
    continue
  }
  if (/season done/i.test(body) || /coach offseason/i.test(body)) {
    const ageMatch = body.match(/age (\d+)/i)
    const age = ageMatch ? Number(ageMatch[1]) : 0
    if (body.includes('Season done') && age >= 34 && (await page.locator('[data-action="retire-player"]').count())) {
      await page.locator('[data-action="retire-player"]').click({ force: true })
      await page.waitForTimeout(120)
      continue
    }
    if (await page.locator('[data-action="promote"]').count()) {
      await page.locator('[data-action="promote"]').click({ force: true })
      await page.waitForTimeout(120)
      continue
    }
    if (await page.locator('[data-action="next-season"]').count()) {
      await page.locator('[data-action="next-season"]').click({ force: true })
      await page.waitForTimeout(120)
      continue
    }
    if (await page.locator('[data-action="offer"]').count()) {
      await page.locator('[data-action="offer"]').first().click({ force: true })
      await page.waitForTimeout(120)
      continue
    }
    if (await page.locator('[data-action="retire-coach"]').count()) {
      await page.locator('[data-action="retire-coach"]').click({ force: true })
      await page.waitForTimeout(120)
      continue
    }
    if (await page.locator('[data-action="retire-player"]').count()) {
      await page.locator('[data-action="retire-player"]').click({ force: true })
      await page.waitForTimeout(120)
      continue
    }
  }
  if (body.includes('Coach match') || (sawCoach && body.includes('Sim season'))) {
    if (guard > 55 && (await page.getByRole('button', { name: 'More' }).count())) {
      await page.getByRole('button', { name: 'More' }).click({ force: true })
      if (await page.getByRole('button', { name: 'Retire from coaching' }).count()) {
        await page.getByRole('button', { name: 'Retire from coaching' }).click({ force: true })
        await page.waitForTimeout(120)
        continue
      }
    }
  }
  if (await page.getByRole('button', { name: 'Sim season' }).count()) {
    await page.getByRole('button', { name: 'Sim season' }).click({ force: true })
    await page.waitForTimeout(120)
    continue
  }
  if (await page.getByRole('button', { name: 'Continue' }).count()) {
    await page.getByRole('button', { name: 'Continue' }).click({ force: true })
    continue
  }
  throw new Error(`Stuck on screen:\n${body.slice(0, 700)}`)
}

const end = await text()
assert(sawCoach, 'never entered coaching')
assert(/legacy/i.test(end), `did not reach legacy:\n${end.slice(0, 500)}`)
assert(/coaching seasons/i.test(end) || /coaching record/i.test(end), 'legacy missing coaching')
assert(/state league/i.test(end) || /national oval/i.test(end), 'career never left local football')
assert(errors.length === 0, `page errors: ${errors.join(' | ')}`)

const manifest = await page.request.get(new URL('manifest.webmanifest', base).href)
assert(manifest.ok(), 'manifest missing')
const man = await manifest.json()
assert(man.name === 'Kick On', 'manifest name')
assert(man.display === 'standalone', 'manifest display')
const sw = await page.request.get(new URL('sw.js', base).href)
assert(sw.ok(), 'service worker missing')
const apple = await page.request.get(new URL('apple-touch-icon.png', base).href)
assert(apple.ok(), 'apple icon missing')

await page.screenshot({ path: '/tmp/kick-on-legacy.png', fullPage: true })
console.log('UI career completed in', guard, 'steps')
console.log(end.split('\n').slice(0, 16).join('\n'))
await browser.close()
