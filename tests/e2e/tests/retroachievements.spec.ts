import { writeFile } from 'node:fs/promises'
import path from 'node:path'
import { expect, mergeTests } from '@playwright/test'
import { makeCartridge } from '../../integration/achievement-cartridges.ts'
import { test as pagesTest } from '../fixtures/pages.ts'
import { test as userTest } from '../fixtures/user.ts'

// With Chromium and the companion FCEUmm ZIP available: ACHIEVEMENT_SMOKE=1 npm test -- retroachievements.spec
const test = mergeTests(pagesTest, userTest)

test.skip(process.env.ACHIEVEMENT_SMOKE !== '1', 'Requires the isolated mock upstream')

test('linked player survives refresh, earns an award with the built-in core and stays isolated', async ({
  page,
  pages: { library, login },
  request,
  user,
}, info) => {
  test.setTimeout(90_000)
  const dialog = page.getByRole('dialog')
  const linked = dialog.getByRole('button', { name: /SmokePlayer/u })
  await login.login(user)
  await library.gotoSettingsTab('emulating')
  for (const [username, message] of [
    ['Incorrect', 'Check your RetroAchievements username and password.'],
    ['Throttled', 'Too many login attempts. Try again in 37 s.'],
    ['Outage', 'Could not reach the account service. Try again later.'],
  ]) {
    await dialog.getByLabel('username').fill(username)
    await dialog.getByLabel('password').fill('test-password')
    await dialog.getByRole('button', { name: 'Log in' }).click()
    await expect(dialog.getByRole('alert')).toHaveText(message)
  }
  await dialog.getByLabel('username').fill('SmokePlayer')
  await dialog.getByLabel('password').fill('test-password')
  await dialog.getByRole('button', { name: 'Log in' }).click()
  await expect(linked).toBeVisible()
  await page.reload()
  await library.gotoSettingsTab('emulating')
  await expect(linked).toBeVisible()
  await library.closeSettings()

  const romPath = info.outputPath('achievement-smoke.nes')
  await writeFile(romPath, makeCartridge('nes'))
  await library.uploadROMs([{ path: romPath, platform: 'nes', platformName: 'NES' }])
  const zip = path.resolve(
    process.env.ACHIEVEMENT_CORE_DIR || '../retroassembly-custom-cores/dist/cores',
    'fceumm_libretro.zip',
  )
  let archived = 0
  let relayRequests = 0
  let stockRequests = 0
  let available = false
  await page.route('**/npm/retroassembly-custom-cores@*/dist/cores/fceumm_libretro.zip', async (route) => {
    if (available) {
      archived += 1
      await route.fulfill({ path: zip })
    } else {
      await route.fulfill({ body: '', status: 503 })
    }
  })
  // Emulate the stock CDN locally with the same selectable core. The stock path must not enable achievements.
  await page.route('**/gh/*/retroarch-emscripten-build@*/retroarch/fceumm_libretro.zip', async (route) => {
    stockRequests += 1
    await route.fulfill({ path: zip })
  })
  page.on('request', (req) => {
    if (req.url().endsWith('/retroachievements/dorequest.php')) {
      relayRequests += 1
    }
  })
  await page.getByText('achievement-smoke', { exact: true }).click()
  await page.getByRole('button', { name: 'Play without achievements' }).click()
  const start = page.getByRole('button', { exact: true, name: 'Start' })
  await start.click()
  const runningCanvas = page.locator('#canvas[style*="opacity: 1"]')
  await expect(runningCanvas).toBeVisible()
  expect(stockRequests).toBe(1)
  expect(relayRequests).toBe(0)
  available = true
  async function exitGame() {
    await expect(runningCanvas).toBeVisible()
    await page.mouse.move(30, 30)
    await page.getByRole('toolbar').getByTitle('Exit', { exact: true }).click()
    await expect(runningCanvas).toHaveCount(0)
  }
  await exitGame()
  const retry = page.getByRole('button', { name: 'Retry' })
  await expect(start.or(retry)).toBeVisible()
  if (await retry.isVisible()) {
    await retry.click()
  }
  await start.click()
  await expect(page.getByRole('status')).toContainText('Smoke cartridge')
  await exitGame()
  const award = page.waitForResponse(
    (response) => response.request().postData()?.includes('r=awardachievement') === true,
  )
  await start.click()
  const confirmation = await award
  expect(confirmation.ok()).toBe(true)
  await expect(page.getByRole('status')).toContainText('Test award', { timeout: 10_000 })
  expect(archived).toBe(1)
  await page.goto('/library')
  await library.logout()

  const other = { password: user.password, username: `${user.username}2` }
  const registered = await request.post('/api/v1/auth/register', { multipart: other })
  expect(registered.ok()).toBe(true)
  await login.login(other)
  await library.gotoSettingsTab('emulating')
  await expect(dialog.getByLabel('username')).toBeVisible()
  await expect(linked).toHaveCount(0)
  await library.closeSettings()
  await library.logout()
  await login.login(user)
  await library.gotoSettingsTab('emulating')
  await linked.click()
  await expect(dialog.getByLabel('username')).toBeVisible()
  const before = relayRequests
  const downloads = archived
  await page.reload()
  await library.gotoSettingsTab('emulating')
  await expect(dialog.getByLabel('username')).toBeVisible()
  await library.closeSettings()
  await page.getByRole('link', { exact: true, name: 'achievement-smoke' }).click()
  await start.click()
  await expect(runningCanvas).toBeVisible()
  expect(archived).toBe(downloads + 1)
  expect(stockRequests).toBe(1)
  expect(relayRequests).toBe(before)
})
