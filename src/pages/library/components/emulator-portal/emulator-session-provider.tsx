import { createContext, type ReactNode, useContext, useMemo, useReducer, useState } from 'react'
import { useGamepadMapping, type GamepadMapping } from '#@/pages/library/hooks/use-gamepad-mapping.ts'

const EmulatorContext = createContext<{
  emulatorGamepadMapping: GamepadMapping
  skipAchievements: boolean
  setSkipAchievements: (value: boolean) => void
} | null>(null)

export function EmulatorSessionProvider({ children }: Readonly<{ children: ReactNode }>) {
  const gamepadMapping = useGamepadMapping()
  const [emulatorGamepadMapping] = useReducer((mapping: GamepadMapping) => mapping, gamepadMapping)

  const [skipAchievements, setSkipAchievements] = useState(false)
  const session = useMemo(
    () => ({ emulatorGamepadMapping, setSkipAchievements, skipAchievements }),
    [emulatorGamepadMapping, skipAchievements],
  )
  return <EmulatorContext.Provider value={session}>{children}</EmulatorContext.Provider>
}

export function useEmulatorSession() {
  const session = useContext(EmulatorContext)
  if (!session) {
    throw new Error('Missing EmulatorSessionProvider')
  }
  return session
}
