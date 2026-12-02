import { delay } from 'es-toolkit'
import { AnimatePresence, motion, type TargetAndTransition } from 'motion/react'
import { useEffect, useEffectEvent } from 'react'
import { RadixThemePortal } from '#@/pages/components/radix-theme-portal.tsx'
import { useEmulatorLaunched, useSpatialNavigationPaused } from '#@/pages/library/atoms.ts'
import { useInputMapping } from '#@/pages/library/hooks/use-input-mapping.ts'
import { useIsApple } from '#@/pages/library/hooks/use-is-apple.ts'
import { focus } from '#@/pages/library/utils/spatial-navigation.ts'
import { Gamepad } from '#@/utils/client/gamepad.ts'
import { useShowSearchModal } from '../atoms.ts'
import { useSelectedResult } from './atoms.ts'
import { SearchBar } from './search-bar.tsx'

async function handleAnimationComplete({ opacity }: TargetAndTransition) {
  if (opacity) {
    const input = document.querySelector<HTMLInputElement>('input[name="query"]')
    if (input) {
      input.select()
      await delay(100)
      focus(input)
    }
  }
}

export function SearchModal() {
  const [showSearchModal, setShowSearchModal] = useShowSearchModal()
  const [, setSpatialNavigationPaused] = useSpatialNavigationPaused()
  const [, setSelectedResult] = useSelectedResult()
  const { gamepad, cancelButton, gamepadIndex } = useInputMapping()
  const isApple = useIsApple()
  const [launched] = useEmulatorLaunched()

  function handleClose() {
    setSpatialNavigationPaused(false)
    setShowSearchModal(false)
  }

  const handleToggle = useEffectEvent(() => {
    if (launched) {
      return
    }

    if (!showSearchModal) {
      setSelectedResult(null)
    }
    setSpatialNavigationPaused((paused) => !paused)
    setShowSearchModal(!showSearchModal)
  })

  const handleKeydown = useEffectEvent((event: KeyboardEvent) => {
    if (showSearchModal && event.key === 'Escape') {
      event.preventDefault()
      handleClose()
    }
    const modifierKey = isApple ? event.metaKey : event.ctrlKey
    if (modifierKey && event.key.toLowerCase() === 'k') {
      event.preventDefault()
      handleToggle()
    }
  })

  const handleGamepadPress = useEffectEvent(({ button }: { button: number }) => {
    if (`${button}` === gamepad.input_player1_select_btn) {
      handleToggle()
    } else if (`${button}` === cancelButton) {
      handleClose()
    }
  })

  useEffect(() => {
    const abortController = new AbortController()

    document.body.addEventListener('keydown', handleKeydown, { signal: abortController.signal })

    const offPress = Gamepad.onPress(handleGamepadPress, { gamepadIndex })

    return () => {
      abortController.abort()
      offPress()
    }
  }, [gamepadIndex])

  return (
    <RadixThemePortal>
      <AnimatePresence>
        {showSearchModal ? (
          <motion.div
            animate={{ opacity: 1 }}
            aria-hidden
            className='absolute inset-0 z-1 cursor-default! bg-(--color-overlay)'
            exit={{ opacity: 0 }}
            initial={{ opacity: 0 }}
            onClick={handleClose}
          />
        ) : null}
      </AnimatePresence>

      <div className='pointer-events-none absolute inset-0 z-1 *:pointer-events-auto'>
        <AnimatePresence>
          {showSearchModal ? (
            <motion.dialog
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.95 }}
              initial={{ opacity: 0, scale: 0.95 }}
              onAnimationComplete={handleAnimationComplete}
              open={showSearchModal}
              transition={{ bounce: 0, duration: 0.1 }}
            >
              <SearchBar />
            </motion.dialog>
          ) : null}
        </AnimatePresence>
      </div>
    </RadixThemePortal>
  )
}
