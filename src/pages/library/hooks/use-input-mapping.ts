import { useMemo } from 'react'
import { useGamepadMapping } from './use-gamepad-mapping.ts'
import { useKeyboardMapping } from './use-keyboard-mapping.ts'
import { usePrimaryGamepad } from './use-player-gamepads.ts'
import { usePreference } from './use-preference.ts'

export function useInputMapping() {
  const { preference } = usePreference()
  const gamepadMapping = useGamepadMapping()
  const gamepadIndex = usePrimaryGamepad()?.index
  const keyboardMapping = useKeyboardMapping()
  const { confirmButtonStyle } = preference.input

  const confirmKey = {
    nintendo: keyboardMapping.input_player1_a,
    xbox: keyboardMapping.input_player1_b,
  }[confirmButtonStyle]

  const cancelKey = {
    nintendo: keyboardMapping.input_player1_b,
    xbox: keyboardMapping.input_player1_a,
  }[confirmButtonStyle]

  const confirmButton = {
    nintendo: gamepadMapping.input_player1_a_btn,
    xbox: gamepadMapping.input_player1_b_btn,
  }[confirmButtonStyle]

  const cancelButton = {
    nintendo: gamepadMapping.input_player1_b_btn,
    xbox: gamepadMapping.input_player1_a_btn,
  }[confirmButtonStyle]

  const mapping = useMemo(
    () => ({
      cancelButton,
      cancelKey,
      confirmButton,
      confirmKey,
      gamepad: gamepadMapping,
      gamepadIndex,
      keyboard: keyboardMapping,
    }),
    [gamepadMapping, keyboardMapping, cancelButton, cancelKey, confirmButton, confirmKey, gamepadIndex],
  )
  return mapping
}
