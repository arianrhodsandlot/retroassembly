import { defineConfig } from '@playwright/test'
import { attempt, once } from 'es-toolkit'
import fs from 'fs-extra'
import { temporaryDirectory } from 'tempy'

const achievementSmoke = process.env.ACHIEVEMENT_SMOKE === '1'
const envPort = process.env.RETROASSEMBLY_RUN_TIME_PORT || process.env.PORT
const port = envPort ? Math.trunc(Number(envPort)) || 8000 : 8000
const tmp = temporaryDirectory({ prefix: 'retroassembly-test-' })

const cleanup = once(() => {
  attempt(() => fs.removeSync(tmp))
})

process.on('SIGINT', (e) => {
  cleanup()
  throw new Error(e)
})

process.on('exit', cleanup)

export default defineConfig({
  expect: { toHaveScreenshot: { maxDiffPixelRatio: 0.05 } },
  fullyParallel: true,
  reporter: 'html',
  retries: 3,
  snapshotPathTemplate: '{testDir}/snapshots/{testFilePath}/{testName}/{arg}{ext}',
  use: {
    baseURL: `http://localhost:${port}/`,
    channel: achievementSmoke ? undefined : 'chrome',
  },
  webServer: {
    command: achievementSmoke
      ? 'node --run=build && node --import ./tests/e2e/fixtures/achievement-upstream.ts dist/server/serve.js'
      : 'node --run=build && node --run=start',
    env: {
      RETROASSEMBLY_RUN_TIME_DATA_DIRECTORY: tmp,
      RETROASSEMBLY_RUN_TIME_SKIP_HOME: 'true',
      ...process.env,
      ...(achievementSmoke && {
        RETROASSEMBLY_RUN_TIME_DATA_DIRECTORY: tmp,
        RETROASSEMBLY_RUN_TIME_STORAGE_DIRECTORY: `${tmp}/storage`,
        RETROASSEMBLY_RUN_TIME_STORAGE_HOST: '',
      }),
    },
    ...(achievementSmoke ? { cwd: process.cwd(), timeout: 120_000, wait: { stdout: /is running at/u } } : { port }),
    reuseExistingServer: !achievementSmoke,
  },
})
