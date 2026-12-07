import { and, eq, lt, ne, or, sql } from 'drizzle-orm'
import { Hono } from 'hono'
import { bodyLimit } from 'hono/body-limit'
import { z } from 'zod'
import { achievementAccountTable as accounts, achievementLoginLimitTable as limits } from '#@/databases/schema.ts'
import { resolveRequestUrl } from '#@/utils/server/request-url.ts'

const actions = new Set(['login2', 'achievementsets', 'startsession', 'awardachievement', 'ping'])
const loginSchema = z.object({
  AvatarUrl: z.string().nullish(),
  Messages: z.number().optional(),
  Score: z.number().optional(),
  SoftcoreScore: z.number().optional(),
  Success: z.literal(true),
  Token: z.string().min(1),
  User: z.string().min(1),
})

async function upstream(form: URLSearchParams) {
  const response = await fetch('https://retroachievements.org/dorequest.php', {
    body: form,
    headers: { 'User-Agent': 'RetroAssembly/1 (RetroArch WebAssembly; softcore)' },
    method: 'POST',
    redirect: 'error',
    signal: AbortSignal.timeout(15_000),
  })
  if (
    (response.ok || form.get('r') !== 'login2') &&
    !response.headers.get('Content-Type')?.includes('application/json')
  ) {
    throw new Error('Invalid upstream response')
  }
  return response
}

function throttled(seconds?: number) {
  const headers = new Headers({ 'Cache-Control': 'no-store' })
  if (seconds !== undefined && Number.isFinite(seconds)) {
    headers.set('Retry-After', String(Math.max(1, Math.ceil(seconds))))
  }
  return Response.json({ Success: false }, { headers, status: 429 })
}

function invalidCredentials() {
  return Response.json(
    { reason: 'invalidCredentials', Success: false },
    { headers: { 'Cache-Control': 'no-store' }, status: 401 },
  )
}

// Only expose errors the player can act on, never upstream messages or login bodies.
async function loginUpstream(form: URLSearchParams) {
  const response = await upstream(form)
  if (response.status === 429) {
    const value = response.headers.get('Retry-After')
    const seconds = value && /^\d+$/u.test(value) ? Number(value) : (Date.parse(value ?? '') - Date.now()) / 1000
    return throttled(seconds)
  }
  if (response.status === 401) {
    return invalidCredentials()
  }
  if (!response.ok && response.status !== 400 && response.status !== 403) {
    throw new Error('Login service unavailable')
  }
  const body = await response.json()
  if (z.object({ Code: z.literal('invalid_credentials'), Success: z.literal(false) }).safeParse(body).success) {
    return invalidCredentials()
  }
  if (!response.ok) {
    throw new Error('Login service unavailable')
  }
  return loginSchema.parse(body)
}

export function achievementRoutes() {
  return new Hono()
    .use('*', bodyLimit({ maxSize: 8192 }), async (c, next) => {
      c.header('Cache-Control', 'no-store')
      if (!c.var.currentUser) {
        return c.json({ Success: false }, 401)
      }
      const { origin } = resolveRequestUrl({
        forwardedHost: c.req.header('X-Forwarded-Host'),
        forwardedProtocol: c.req.header('X-Forwarded-Proto'),
        requestUrl: c.req.url,
      })
      if (c.var.impersonating || c.req.header('Origin') !== origin) {
        return c.json({ Success: false }, 403)
      }
      // Emscripten omits Content-Type for its form-encoded bytes.
      const type = c.req.header('Content-Type')?.split(';')[0]
      if (type && type !== 'application/x-www-form-urlencoded') {
        return c.json({ Success: false }, 415)
      }
      await next()
    })
    .post('/account', async (c) => {
      const form = new URLSearchParams(await c.req.text())
      const userId = c.var.currentUser.id
      if (form.get('owner') !== userId) {
        return c.json({ Success: false }, 403)
      }
      const db = c.var.db.library
      if (form.get('action') === 'disconnect') {
        await db.delete(accounts).where(eq(accounts.userId, userId))
        return c.body(null, 204)
      }
      const username = form.get('username')
      const password = form.get('password')
      if (form.get('action') !== 'connect' || !username || !password) {
        return c.json({ Success: false }, 400)
      }
      // One atomic reservation across Node processes and Worker instances. Only password attempts count.
      const period = 15 * 60_000
      const now = Date.now()
      const windowId = Math.floor(now / period)
      const [reservation] = await db
        .insert(limits)
        .values({ attempts: 1, userId, window: windowId })
        .onConflictDoUpdate({
          set: {
            attempts: sql`case when ${limits.window} = ${windowId} then ${limits.attempts} + 1 else 1 end`,
            window: windowId,
          },
          setWhere: or(ne(limits.window, windowId), lt(limits.attempts, 5)),
          target: limits.userId,
        })
        .returning({ attempts: limits.attempts })
      if (!reservation) {
        return throttled((period - (now % period)) / 1000)
      }
      // Reserve before going upstream. Delete (disconnect) or a newer reservation invalidates this login.
      const pendingLogin = crypto.randomUUID()
      await db
        .insert(accounts)
        .values({ pendingLogin, userId })
        .onConflictDoUpdate({ set: { pendingLogin }, target: accounts.userId })
      try {
        const login = await loginUpstream(new URLSearchParams({ p: password, r: 'login2', u: username }))
        if (login instanceof Response) {
          return login
        }
        // RetroArch has a 32-byte buffer including the NUL terminator.
        const handle = crypto.randomUUID().replaceAll('-', '').slice(0, 31)
        const [linked] = await db
          .update(accounts)
          .set({ handle, pendingLogin: null, token: login.Token, username: login.User })
          .where(and(eq(accounts.userId, userId), eq(accounts.pendingLogin, pendingLogin)))
          .returning({ handle: accounts.handle })
        if (!linked) {
          return c.json({ Success: false }, 409)
        }
        return c.body(null, 204)
      } catch {
        return c.json({ Success: false }, 502)
      }
    })
    .post('/dorequest.php', async (c) => {
      const form = new URLSearchParams(await c.req.text())
      const action = form.get('r') || ''
      if (
        !actions.has(action) ||
        form.has('p') ||
        [...form.keys()].some((key) => !/^[a-z]+$/u.test(key) || form.getAll(key).length !== 1)
      ) {
        return c.json({ Success: false }, 400)
      }
      if ((action === 'awardachievement' || form.has('h')) && form.get('h') !== '0') {
        return c.json({ Success: false }, 400)
      }
      const db = c.var.db.library
      const link = and(eq(accounts.userId, c.var.currentUser.id), eq(accounts.handle, form.get('t') || ''))
      const [account] = await db.select().from(accounts).where(link).limit(1)
      if (!account?.token || !account.handle || account.username !== form.get('u')) {
        return c.json({ Success: false }, 401)
      }
      form.set('t', account.token)
      try {
        if (action === 'login2') {
          const login = await loginUpstream(form)
          if (login instanceof Response) {
            return login
          }
          if (login.Token !== account.token) {
            await db.update(accounts).set({ token: login.Token }).where(link)
          }
          return c.json({ ...login, Token: account.handle })
        }
        const response = await upstream(form)
        return new Response(response.body, {
          headers: {
            'Cache-Control': 'no-store',
            'Content-Type': 'application/json',
            'X-Content-Type-Options': 'nosniff',
          },
          status: response.status,
        })
      } catch {
        return c.json({ Success: false }, 502)
      }
    })
}
