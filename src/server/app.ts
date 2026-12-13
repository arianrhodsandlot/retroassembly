import { existsSync } from 'node:fs'
import path from 'node:path'
import { serveStatic } from '@hono/node-server/serve-static'
import { Hono } from 'hono'
import { contextStorage } from 'hono/context-storage'
import { app as api } from '#@/api/app.ts'
import { getDirectories, getRunTimeEnv } from '#@/constants/env.ts'
import { assetsMarkerName } from '#@/controllers/assets/status.ts'
import { auth } from '#@/middlewares/auth.ts'
import { globals } from '#@/middlewares/globals.ts'
import { logger } from '#@/middlewares/logger.ts'
import { vendors } from '#@/middlewares/vendors.ts'
import {
  assetsRepository,
  assetsUrlPath,
  getAssetsBase,
  getCDNUrl,
  getCoreCDNUrl,
  setAssetsBase,
} from '#@/utils/isomorphic/cdn.ts'

const { assetsDirectory } = getDirectories()
if (existsSync(path.join(assetsDirectory, assetsMarkerName))) {
  setAssetsBase(assetsUrlPath)
}

function getFallbackAssetUrl(requestPath: string) {
  if (!getAssetsBase()) {
    return
  }
  const relativePath = requestPath.replace(/^\/assets\//u, '')
  const [directory, ...segments] = relativePath.split('/')
  if (!['cores', 'home', 'platforms', 'screenshots'].includes(directory ?? '')) {
    return
  }
  if (existsSync(path.join('dist', 'client', requestPath)) || existsSync(path.join('public', requestPath))) {
    return
  }
  if (directory === 'cores') {
    const core = segments[0]?.replace(/_libretro\.zip$/u, '')
    return core ? getCoreCDNUrl(core) : undefined
  }
  return getCDNUrl(assetsRepository, relativePath)
}

const app = new Hono()
app.use(contextStorage())
app.use(async (c, next) => {
  c.set('assetsBase', getAssetsBase())
  await next()
})
app.use(vendors(), globals(), auth(), logger())
app.route('', api)
app.use(
  'assets/*',
  serveStatic({
    onFound: (_filePath, c) => {
      c.header('Cache-Control', c.req.query('v') ? 'public, max-age=31536000, immutable' : 'no-cache')
    },
    rewriteRequestPath(requestPath) {
      return requestPath.replace(/^\/assets\//u, '')
    },
    root: assetsDirectory,
  }),
)
app.get('assets/*', async (c, next) => {
  const fallbackUrl = getFallbackAssetUrl(c.req.path)
  if (!fallbackUrl) {
    await next()
    return
  }
  return c.redirect(fallbackUrl, 302)
})
app.get('/robots.txt', (c) => {
  const allowCrawler = getRunTimeEnv().RETROASSEMBLY_RUN_TIME_ALLOW_CRAWLER === 'true'
  const allow = ['User-agent: *', 'Allow: /'].join('\n')
  const disallow = ['User-agent: *', 'Disallow: /'].join('\n')
  const content = allowCrawler ? allow : disallow
  return c.text(content)
})

export default app
