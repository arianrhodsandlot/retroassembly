import { useLoaderData, useRevalidator } from 'react-router'
import { achievementHostPath } from '#@/constants/retroachievements.ts'
import type { getLibraryLoaderData } from '#@/utils/server/loader-data.ts'

export function useAchievementAccount() {
  const { achievementAccount, currentUser, env } = useLoaderData<typeof getLibraryLoaderData>()
  const { revalidate } = useRevalidator()
  async function update(body: URLSearchParams) {
    body.set('owner', currentUser.id)
    const response = await fetch(`${achievementHostPath}/account`, { body, method: 'POST' })
    if (response.ok || response.status === 409) {
      await revalidate()
    }
    return response
  }
  return {
    account: achievementAccount,
    canLink: env.canLinkAchievements,
    connect(username: string, password: string) {
      return update(new URLSearchParams({ action: 'connect', password, username }))
    },
    disconnect() {
      return update(new URLSearchParams({ action: 'disconnect' }))
    },
  }
}
