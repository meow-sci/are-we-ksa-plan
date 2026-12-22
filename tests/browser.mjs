// Serve only the built output through Playwright. No listening port, network or user profile.
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { chromium } from 'playwright-core'
const browser = await chromium.launch({ channel: process.env.BROWSER_CHANNEL ?? 'chrome' })
const page = await browser.newPage({ viewport: { width: 1280, height: 900 } })
page.setDefaultTimeout(6000)
const errors = []
page.on('pageerror', (e) => errors.push(e.message))
page.on('console', (m) => {
  if (m.type() === 'error') errors.push(m.text())
})
const origin = 'http://localhost:4321'
const base = new URL(process.env.PAGES_URL ?? origin).pathname.replace(/\/$/, '')
await page.route('**/*', (route) => {
  const url = new URL(route.request().url())
  if (url.origin !== origin || !url.pathname.startsWith(base + '/')) return route.abort()
  const path = url.pathname.slice(base.length)
  if (!(path === '/' || /^\/_astro\/[\w.-]+$/.test(path))) return route.abort()
  return route.fulfill({ path: 'dist' + (path === '/' ? '/index.html' : path) })
})
const click = async (text) => page.getByText(text, { exact: true }).first().click()
const status = () => page.locator('.badge').innerText()
const choose = async (label, value) => {
  await page.getByRole('button', { name: new RegExp(label + '$') }).click()
  await page.getByRole('option', { name: value, exact: true }).click()
}
const noOverflow = async () =>
  assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth))
const edit = async (text) => {
  await page.locator('.view-lines').first().click()
  await page.keyboard.press('Control+a')
  await page.keyboard.insertText(text)
}
try {
  await page.goto(origin + base + '/', { waitUntil: 'networkidle' })
  assert.equal(await status(), 'Feasible')
  await click('Research levels')
  await page.getByLabel('Mobility tier 0').click()
  await click('Done')
  assert.equal(await status(), 'Locked')
  await choose('Scenario', 'Lunar program')
  await page.locator('.summary').filter({ hasText: 'Payload & equipment' }).click()
  await page.getByLabel('Additional kg', { exact: true }).fill('1000')
  await page.keyboard.press('Tab')
  assert.equal(await status(), 'Shortfall')
  await click('Reset')
  await page.locator('.summary').filter({ hasText: 'Strap-on boosters' }).click()
  await page.getByLabel('Increase Booster count', { exact: true }).click()
  assert.equal(await page.getByLabel('Booster count', { exact: true }).inputValue(), '3')
  await click('Add stage')
  assert.equal(await page.locator('.stage').count(), 4)
  await click('Reset')
  await page.locator('.finish button').click()
  assert.match(await page.locator('.balance').innerText(), /150/)
  await click('Part tree')
  await click('Research · 110 SP')
  assert.match(await page.locator('.balance').innerText(), /40/)
  await click('Features')
  await choose('Scenario', 'All research')
  await page.getByText('Preview implementation').click()
  await page.locator('nav button').first().click()
  await page.locator('.list button').filter({ hasText: 'Red Frontier' }).click()
  assert.equal(await status(), 'Shortfall')
  await choose('Solar system', 'Compact Sol')
  assert.equal(await status(), 'Feasible')
  await click('Systems')
  await page.locator('.map svg').waitFor()
  await click('Search one synodic period')
  await page.locator('.timeinputs input').first().fill('12')
  await page.keyboard.press('Tab')
  assert.ok((await page.locator('.stats').first().innerText()).includes('2025-12-12'))
  const exported = await page.getByText('Export scenario JSON').getAttribute('href')
  const input = JSON.parse(decodeURIComponent(exported.split(',')[1]))
  assert.equal(input.scenario.systemId, 'Compact')
  assert.equal(input.scenario.startDay, 12)
  await click('Data editor')
  await edit('- id: sample')
  await page.locator('[class*=squiggly]').first().waitFor()
  assert.ok(await page.getByText('Apply & regenerate').isDisabled())
  await page.keyboard.press('End')
  await page.keyboard.insertText('\n  ')
  await page.keyboard.press('Control+Space')
  await page.locator('.suggest-widget.visible').getByText('targetId', { exact: true }).first().waitFor()
  await page.keyboard.press('Escape')
  await edit(readFileSync('data/missions.yaml', 'utf8').replace('Red Frontier', 'Dust Survey'))
  await click('Apply & regenerate')
  await page.locator('.hero h2').filter({ hasText: 'Dust Survey' }).waitFor()
  await page.reload({ waitUntil: 'networkidle' })
  await page.locator('.list button').filter({ hasText: 'Dust Survey' }).waitFor()
  for (const width of [1440, 1024, 820, 390, 360]) {
    await page.setViewportSize({ width, height: 850 })
    await noOverflow()
  }
  assert.deepEqual(errors, [])
  console.log(
    'Browser checks passed for scenarios, rocket edits, science, Monaco validation, completion, regeneration, local storage and viewport widths.',
  )
} finally {
  await browser.close()
}
