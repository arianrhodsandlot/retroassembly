import { Button, Card, TextField } from '@radix-ui/themes'
import { type SubmitEvent, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { coreDisplayNameMap } from '#@/constants/core.ts'
import { achievementPlatforms } from '#@/constants/retroachievements.ts'
import { useAchievementAccount } from '#@/pages/library/hooks/use-achievement-account.ts'

export function AchievementSettings() {
  const { t } = useTranslation()
  const { account, connect, disconnect } = useAchievementAccount()
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  async function update(action: () => Promise<Response>) {
    setBusy(true)
    setError('')
    try {
      const response = await action()
      if (response.ok) {
        return
      }
      if (response.status === 429) {
        const seconds = Number(response.headers.get('Retry-After'))
        setError(seconds > 0 ? t('settings.achievementRetryAfter', { seconds }) : t('settings.achievementThrottled'))
      } else if (response.status === 401) {
        const body = await response.json()
        const invalid = body && typeof body === 'object' && 'reason' in body && body.reason === 'invalidCredentials'
        setError(invalid ? t('settings.achievementInvalidLogin') : t('common.failed'))
      } else if (response.status === 409) {
        setError(t('settings.achievementLinkChanged'))
      } else {
        setError(response.status >= 500 ? t('settings.achievementUnavailable') : t('common.failed'))
      }
    } catch {
      setError(t('settings.achievementUnavailable'))
    } finally {
      setBusy(false)
    }
  }

  async function login(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault()
    const form = event.currentTarget
    const data = new FormData(form)
    form.reset()
    await update(() => connect(String(data.get('username')), String(data.get('password'))))
  }

  return (
    <Card>
      <h3>RetroAchievements · Softcore</h3>
      <p>
        {Object.keys(achievementPlatforms)
          .map((core) => coreDisplayNameMap[core])
          .join(' · ')}
      </p>
      {account ? (
        <Button disabled={busy} onClick={() => update(disconnect)}>
          {t('auth.logout')} ({account.username})
        </Button>
      ) : (
        <form className='flex flex-col gap-2' onSubmit={login}>
          <p>{t('settings.achievementLogin')}</p>
          <TextField.Root
            aria-label={t('auth.username')}
            autoComplete='off'
            name='username'
            placeholder={t('auth.username')}
            required
          />
          <TextField.Root
            aria-label={t('auth.password')}
            autoComplete='off'
            name='password'
            placeholder={t('auth.password')}
            required
            type='password'
          />
          <Button disabled={busy} type='submit'>
            {t('auth.login')}
          </Button>
        </form>
      )}
      {error && <span role='alert'>{error}</span>}
    </Card>
  )
}
