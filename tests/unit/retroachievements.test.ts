import assert from 'node:assert/strict'
import { it } from 'node:test'
import { Hono } from 'hono'
import { achievementRoutes } from '../../src/api/routes/retroachievements.ts'
import { availableAchievementCores } from '../../src/constants/retroachievements.ts'
import { achievementAccountTable } from '../../src/databases/schema.ts'
import { createTestDatabase } from '../fixtures/database.ts'

await it('offers tested platform/core pairs without server configuration', () => {
  assert.deepEqual(availableAchievementCores('gba'), ['mgba'])
  assert.deepEqual(availableAchievementCores('nes'), ['fceumm'])
  assert.deepEqual(availableAchievementCores('fds'), [])
  assert.deepEqual(availableAchievementCores('sfc'), ['snes9x'])
})

async function expectStatus(request: Response | Promise<Response>, status: number) {
  const response = await request
  assert.equal(response.status, status)
}

await it('a superseded login cannot restore or replace a newer account', async (t) => {
  const db = createTestDatabase(t)
  const app = new Hono()
    .use(async (c, next) => {
      c.set('currentUser', { id: 'owner', libraryMode: 0, username: 'owner' })
      c.set('db', db)
      await next()
    })
    .route('/ra', achievementRoutes())
  function manage(action: string, username: string) {
    return app.request('http://localhost/ra/account', {
      body: new URLSearchParams({ action, owner: 'owner', password: 'test', username }),
      headers: { Origin: 'http://localhost' },
      method: 'POST',
    })
  }
  const entered = [Promise.withResolvers<undefined>(), Promise.withResolvers<undefined>()]
  const release = [Promise.withResolvers<undefined>(), Promise.withResolvers<undefined>()]
  t.mock.method(globalThis, 'fetch', async (_url, options) => {
    const user = options.body.get('u')
    const idx = ['slow1', 'slow2'].indexOf(user)
    if (idx !== -1) {
      entered[idx].resolve(undefined)
      await release[idx].promise
    }
    return Response.json({ Success: true, Token: 'test-token', User: user })
  })
  const first = manage('connect', 'slow1')
  await entered[0].promise
  await expectStatus(manage('disconnect', ''), 204)
  release[0].resolve(undefined)
  await expectStatus(first, 409)
  assert.deepEqual(await db.library.select().from(achievementAccountTable), [])
  const second = manage('connect', 'slow2')
  await entered[1].promise
  await expectStatus(manage('connect', 'latest'), 204)
  release[1].resolve(undefined)
  await expectStatus(second, 409)
  const [account] = await db.library.select().from(achievementAccountTable)
  assert.equal(account.username, 'latest')
})

await it('restricts the softcore relay and forwards no browser headers or cookies', async (t) => {
  const now = t.mock.method(Date, 'now', () => 1_800_000)
  const upstream = t.mock.method(globalThis, 'fetch', (url, options) => {
    assert.equal(url, 'https://retroachievements.org/dorequest.php')
    assert.equal(options.redirect, 'error')
    assert.equal(new Headers(options.headers).has('Cookie'), false)
    if (options.body.get('r') === 'login2') {
      return Promise.resolve(Response.json({ Success: true, Token: 'private-token', User: 'RA' }))
    }
    assert.equal(options.body.get('t'), 'private-token')
    assert.equal(options.body.get('r'), 'awardachievement')
    return Promise.resolve(Response.json({ Success: true }))
  })
  const db = createTestDatabase(t)
  const app = new Hono()
    .use(async (c, next) => {
      c.set('db', db)
      const owner = c.req.header('Cookie')
      if (owner) {
        c.set('currentUser', { id: owner, libraryMode: 1, username: 'test' })
        c.set('effectiveLibraryUserId', 'shared-library')
      }
      await next()
    })
    .route('/ra', achievementRoutes())
  const url = 'http://localhost/ra/dorequest.php'
  function post(body: string, origin = 'http://localhost', cookie = 'session=test') {
    return app.request(url, {
      body: new TextEncoder().encode(body),
      headers: { Cookie: cookie, Origin: origin },
      method: 'POST',
    })
  }
  await expectStatus(post('r=login2', 'http://localhost', ''), 401)
  await expectStatus(post('r=login2', 'https://other.example'), 403)
  for (const body of [
    'r=submitlbentry',
    'r=awardachievement&h=1',
    'r=awardachievement',
    'r=login2&r=other',
    'r[]=login2',
  ]) {
    await expectStatus(post(body), 400)
  }
  await expectStatus(post(`r=login2&p=${'a'.repeat(8192)}`), 413)
  const owner = 'session=test'
  function manage(action: string, cookie = owner) {
    return app.request('http://localhost/ra/account', {
      body: new URLSearchParams({ action, owner, password: 'test-only', username: 'RA' }),
      headers: { Cookie: cookie, Origin: 'http://localhost' },
      method: 'POST',
    })
  }
  await expectStatus(manage('connect'), 204)
  const [link] = await db.library.select().from(achievementAccountTable)
  assert.equal(link.userId, owner)
  const credentials = `u=RA&t=${link.handle}`
  const award = `r=awardachievement&h=0&${credentials}`
  await expectStatus(post(award, 'http://localhost', 'other-user'), 401)
  await expectStatus(manage('disconnect', 'other-user'), 403)
  const login = await post(`r=login2&${credentials}`)
  assert.deepEqual(await login.json(), {
    Success: true,
    Token: link.handle,
    User: 'RA',
  })
  const response = await post(award)
  assert.equal(response.status, 200)
  assert.equal(response.headers.get('Cache-Control'), 'no-store')
  assert.deepEqual(await response.json(), { Success: true })
  await expectStatus(manage('disconnect'), 204)
  await expectStatus(post(award), 401)
  for (let attempt = 1; attempt < 5; attempt += 1) {
    await expectStatus(manage('connect'), 204)
  }
  const limited = await manage('connect')
  assert.equal(limited.status, 429)
  assert.ok(Number(limited.headers.get('Retry-After')) > 0)
  await expectStatus(manage('disconnect'), 204)
  await expectStatus(manage('connect'), 429)
  assert.equal(upstream.mock.callCount(), 7)
  now.mock.mockImplementation(() => 2_700_000)
  await expectStatus(manage('connect'), 204)
})
