// Node preload for the isolated achievement smoke-test server only. Never use real credentials.
const originalFetch = globalThis.fetch
// eslint-disable-next-line require-await
globalThis.fetch = async (input, init) => {
  const url = input instanceof Request ? input.url : String(input)
  if (new URL(url).hostname !== 'retroachievements.org') {
    return originalFetch(input, init)
  }
  const form = init?.body
  if (!(form instanceof URLSearchParams)) {
    return Response.json({ Success: false })
  }
  if (form.get('u') === 'Throttled') {
    return new Response(null, { headers: { 'Retry-After': '37' }, status: 429 })
  }
  if (form.get('u') === 'Outage') {
    return Response.json({ Success: false }, { status: 503 })
  }
  if (form.get('u') !== 'SmokePlayer') {
    return Response.json({ Code: 'invalid_credentials', Success: false })
  }
  const action = form.get('r')
  if (form.get('t') !== 'test-token' && !(action === 'login2' && form.get('p') === 'test-password')) {
    return Response.json({ Success: false })
  }
  if (action === 'login2') {
    return Response.json({ Success: true, Token: 'test-token', User: 'SmokePlayer' })
  }
  if (action === 'achievementsets') {
    const achievement = {
      Author: 'test',
      BadgeName: '00000',
      Created: 1,
      Description: 'Counter changed',
      Flags: 3,
      ID: 1,
      MemAddr: 'M:0xH0000>d0xH0000.10.',
      Modified: 1,
      Points: 1,
      Title: 'Test award',
    }
    return Response.json({
      ConsoleId: 7,
      GameId: 1,
      ImageIconUrl: '/badge.png',
      Sets: [
        {
          Achievements: [achievement],
          AchievementSetId: 1,
          GameId: 1,
          ImageIconUrl: '/badge.png',
          Leaderboards: [],
          Title: 'Smoke cartridge',
          Type: 'core',
        },
      ],
      Success: true,
      Title: 'Smoke cartridge',
    })
  }
  return Response.json({ Success: true })
}
