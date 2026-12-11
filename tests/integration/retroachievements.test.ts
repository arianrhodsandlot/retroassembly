// Run from the repo root with Playwright Chromium installed and the companion cores built:
// ACHIEVEMENT_CORE_DIR=../retroassembly-custom-cores/dist/cores node --test tests/integration/retroachievements.test.ts
import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { once } from 'node:events'
import { readFile } from 'node:fs/promises'
import path from 'node:path'
import { it } from 'node:test'
import { serve } from '@hono/node-server'
import { chromium, expect } from '@playwright/test'
import { build } from 'esbuild'
import { Hono } from 'hono'
import type { Nostalgist as Emulator } from 'nostalgist'
import { achievementRoutes } from '../../src/api/routes/retroachievements.ts'
import { availableAchievementCores } from '../../src/constants/retroachievements.ts'
import { achievementAccountTable } from '../../src/databases/schema.ts'
import { createTestDatabase } from '../fixtures/database.ts'
import { cartridges, makeCartridge } from './achievement-cartridges.ts'

// Loaded into the browser from the project's installed Nostalgist distribution.
declare const Nostalgist: typeof Emulator

for (const { platform, address: ramAddress, consoleId, ext } of cartridges) {
  const [core] = availableAchievementCores(platform)
  await it(
    `submits a softcore unlock from ${platform} RAM using ${core}`,
    {
      skip:
        !process.env.ACHIEVEMENT_CORE_DIR ||
        Boolean(process.env.ACHIEVEMENT_TEST_CORE && process.env.ACHIEVEMENT_TEST_CORE !== core),
      timeout: 30_000,
    },
    async (t) => {
      const directory = process.env.ACHIEVEMENT_CORE_DIR || ''
      assert.ok(core, `No registered core for ${platform}`)
      const rom = makeCartridge(ext)
      const hash = createHash('md5')
        .update(ext === 'nes' ? rom.subarray(16) : rom)
        .digest('hex')
      const seen: string[] = []
      const badge = 'https://media.retroachievements.org/Badge/00000.png'
      const artwork = 'https://media.retroachievements.org/Images/00000.png'
      const achievement = {
        Author: 'test',
        BadgeLockedURL: badge,
        BadgeName: '00000',
        BadgeURL: badge,
        Created: 1,
        Description: 'RAM increased',
        Flags: 3,
        ID: 1,
        MemAddr: `M:0xH${ramAddress}>d0xH${ramAddress}.10.`,
        Modified: 1,
        Points: 1,
        Title: 'Counter',
      }
      const set = {
        Achievements: [
          achievement,
          { ...achievement, ID: 2, Title: 'Previously earned' },
          ...(platform === 'nes'
            ? [{ ...achievement, ID: 101_000_001, MemAddr: '1=1.300.', Points: 0, Title: 'Unknown emulator' }]
            : []),
        ],
        AchievementSetId: 1,
        GameId: 1,
        ImageIconUrl: artwork,
        Leaderboards: [],
        Title: 'Probe',
        Type: 'core',
      }
      t.mock.method(globalThis, 'fetch', (url, options) => {
        assert.equal(url, 'https://retroachievements.org/dorequest.php')
        const action = options.body.get('r')
        seen.push(action)
        assert.equal(options.body.get('t'), 'mock-token')
        if (action === 'awardachievement') {
          assert.equal(options.body.get('h'), '0')
        }
        let payload = {}
        if (action === 'login2') {
          payload = { Token: 'mock-token', User: 'test' }
        } else if (action === 'achievementsets') {
          assert.equal(options.body.get('m'), hash)
          payload = { ConsoleId: consoleId, GameId: 1, ImageIconUrl: artwork, Sets: [set], Title: 'Probe' }
        } else if (action === 'startsession') {
          payload = { Unlocks: [{ ID: 2, When: 1 }] }
        }
        return Promise.resolve(Response.json({ Success: true, ...payload }))
      })
      const db = createTestDatabase(t)
      await db.library
        .insert(achievementAccountTable)
        .values({ handle: 'local-handle', token: 'mock-token', userId: 'test', username: 'test' })
      const app = new Hono()
        .use(async (c, next) => {
          c.set('db', db)
          c.set('currentUser', { id: 'test', libraryMode: 0, username: 'test' })
          await next()
        })
        .route('/api/v1/retroachievements', achievementRoutes())
      app.get('/', (c) => c.html('<canvas></canvas><div id="notices"></div>'))
      const assets = {
        '/core.js': await readFile(path.join(directory, `${core}_libretro.js`)),
        '/core.wasm': await readFile(path.join(directory, `${core}_libretro.wasm`)),
        '/probe': rom,
      }
      for (const [url, bytes] of Object.entries(assets)) {
        app.get(url, () => new Response(bytes))
      }
      const server = serve({ fetch: app.fetch, hostname: '127.0.0.1', port: 0 })
      t.after(() => {
        server.close()
      })
      await once(server, 'listening')
      const address = server.address()
      assert.ok(address && typeof address !== 'string')
      const browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] })
      t.after(() => browser.close())
      const page = await browser.newPage()
      if (process.env.ACHIEVEMENT_TEST_VERBOSE) {
        page.on('console', (message) => t.diagnostic(message.text()))
      }
      await page.route('https://media.retroachievements.org/**', (route) =>
        route.fulfill({
          body: '<svg xmlns="http://www.w3.org/2000/svg" width="1" height="1"/>',
          contentType: 'image/svg+xml',
        }),
      )
      await page.goto(`http://retroassembly-long-origin-integration-test.localhost:${address.port}`)
      const ui = await build({
        bundle: true,
        define: { 'process.env.NODE_ENV': '"production"' },
        entryPoints: ['tests/integration/achievement-toast-fixture.tsx'],
        jsx: 'automatic',
        write: false,
      })
      await page.addScriptTag({ content: ui.outputFiles[0].text })
      await page.getByRole('status').waitFor({ state: 'attached' })
      await page.addScriptTag({ path: 'node_modules/nostalgist/dist/nostalgist.umd.js' })
      const award = page.waitForResponse(
        (response) => response.request().postData()?.includes('r=awardachievement') === true,
        { timeout: 8000 },
      )
      await page.evaluate(
        async ({ coreName, extension }) => {
          const cartridge = await fetch('/probe')
          const js = await fetch('/core.js')
          const wasm = await fetch('/core.wasm')
          const retroarchConfig = {
            cheevos_custom_host: `${location.origin}/api/v1/retroachievements`,
            cheevos_enable: true,
            cheevos_hardcore_mode_enable: false,
            cheevos_token: 'local-handle',
            cheevos_username: 'test',
            log_verbosity: true,
          }
          const emulator = await Nostalgist.prepare({
            core: { js: await js.blob(), name: coreName, wasm: await wasm.blob() },
            element: 'canvas',
            retroarchConfig,
            rom: { fileContent: await cartridge.blob(), fileName: `probe.${extension}` },
          })
          await emulator.start()
        },
        { coreName: core, extension: ext },
      )
      await expect(page.getByRole('status')).toContainText('1 of 2 achievements unlocked')
      await expect(page.getByRole('status').locator('img')).toHaveAttribute('src', artwork)
      await expect(page.getByRole('progressbar', { name: 'Counter' })).toBeVisible()
      const response = await award
      assert.equal(response.status(), 200)
      await expect(page.getByRole('status')).toContainText('Achievement unlocked', { timeout: 8000 })
      await expect(page.getByRole('status')).toContainText('Counter')
      await expect(page.getByRole('status').locator('img')).toHaveAttribute('src', badge)
      await expect(page.getByRole('progressbar')).toHaveCount(0)
      if (platform === 'nes') {
        await expect(page.getByRole('status')).toContainText('RetroAchievements warning', { timeout: 10_000 })
        await expect(page.getByRole('status')).toContainText('Unknown emulator')
      }
      assert.deepEqual(seen, ['login2', 'achievementsets', 'startsession', 'awardachievement'])
    },
  )
}
