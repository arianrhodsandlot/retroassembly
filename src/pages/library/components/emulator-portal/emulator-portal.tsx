import { useLayoutEffect } from 'react'
import { useNavigation } from 'react-router'
import { RadixThemePortal } from '#@/pages/components/radix-theme-portal.tsx'
import { AchievementToasts } from './achievement-toasts.tsx'
import { GameAnimatePresence } from './game-animate-presence.tsx'
import { GameOverlay } from './game-overlay/game-overlay.tsx'
import { useEmulator } from './hooks/use-emulator.ts'

export function EmulatorPortal() {
  const navigation = useNavigation()
  const { emulator, exit, launched } = useEmulator()

  useLayoutEffect(() => {
    if (navigation.state === 'loading') {
      ;(async () => {
        await exit()
      })()
    }
    document.body.style.removeProperty('overflow')
  }, [exit, navigation.state])

  return (
    <RadixThemePortal>
      <GameOverlay />
      <GameAnimatePresence />
      {launched && emulator && <AchievementToasts canvas={emulator.getCanvas()} />}
    </RadixThemePortal>
  )
}
