import { createContext, type ReactNode, useContext, useMemo, useState } from 'react'
import { useEmulatorLaunched } from '#@/pages/library/atoms.ts'
import { useGamepadMapping, type GamepadMapping } from '#@/pages/library/hooks/use-gamepad-mapping.ts'
import { usePlayerJoypadIndexConfig } from '#@/pages/library/hooks/use-player-gamepads.ts'
import type { JoypadIndexConfig } from '#@/pages/library/utils/gamepad.ts'

interface EmulatorGamepadConfig {
  gamepadMapping: GamepadMapping
  joypadIndexConfig: JoypadIndexConfig
}

const EmulatorGamepadConfigContext = createContext<EmulatorGamepadConfig | null>(null)

export function EmulatorSessionProvider({ children }: Readonly<{ children: ReactNode }>) {
  const gamepadMapping = useGamepadMapping()
  const joypadIndexConfig = usePlayerJoypadIndexConfig()
  const [launched] = useEmulatorLaunched()
  const liveConfig = useMemo(() => ({ gamepadMapping, joypadIndexConfig }), [gamepadMapping, joypadIndexConfig])

  // Freeze only while the emulator is running. Before launch the gamepad list may still be
  // empty (SSR hydration or the browser not exposing gamepads yet), and `prepare` must be able
  // to re-key when controllers are detected or reassigned.
  const [frozenState, setFrozenState] = useState(() => ({
    config: launched ? liveConfig : null,
    launched,
  }))
  if (frozenState.launched !== launched) {
    setFrozenState({ config: launched ? liveConfig : null, launched })
  }

  const config = frozenState.config ?? liveConfig

  return <EmulatorGamepadConfigContext.Provider value={config}>{children}</EmulatorGamepadConfigContext.Provider>
}

export function useEmulatorGamepadMapping() {
  const config = useContext(EmulatorGamepadConfigContext)
  if (!config) {
    throw new Error('useEmulatorGamepadMapping must be used within EmulatorSessionProvider')
  }

  return config.gamepadMapping
}

export function useEmulatorJoypadIndexConfig() {
  const config = useContext(EmulatorGamepadConfigContext)
  if (!config) {
    throw new Error('useEmulatorJoypadIndexConfig must be used within EmulatorSessionProvider')
  }

  return config.joypadIndexConfig
}
