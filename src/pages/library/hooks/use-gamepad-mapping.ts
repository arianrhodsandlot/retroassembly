import { useMemo } from 'react'
import type { ResolvedPreference } from '#@/constants/preference.ts'
import { usePrimaryGamepad } from './use-player-gamepads.ts'
import { usePreference } from './use-preference.ts'

export type GamepadMapping = ResolvedPreference['input']['gamepadMappings'][string]

const defaultGamepadMapping = {
  $fast_forward: 'Select + R2',
  $pause: 'L1 + R1',
  $rewind: 'Select + L2',
  input_player1_a_btn: '1',
  input_player1_b_btn: '0',
  input_player1_down_btn: '13',
  input_player1_l1_btn: '4',
  input_player1_l2_btn: '6',
  input_player1_l3_btn: '10',
  input_player1_left_btn: '14',
  input_player1_r1_btn: '5',
  input_player1_r2_btn: '7',
  input_player1_r3_btn: '11',
  input_player1_right_btn: '15',
  input_player1_select_btn: '8',
  input_player1_start_btn: '9',
  input_player1_up_btn: '12',
  input_player1_x_btn: '3',
  input_player1_y_btn: '2',
}

export function useGamepadMapping(gamepadId?: string) {
  const { preference } = usePreference()
  const primaryGamepad = usePrimaryGamepad()
  const id = gamepadId ?? primaryGamepad?.id
  const userGamepadMapping = id ? preference.input.gamepadMappings[id] : null
  const gamepadMapping = useMemo(() => {
    const mapping = userGamepadMapping || defaultGamepadMapping
    const buttonNameMap = {
      L1: mapping.input_player1_l1_btn,
      L2: mapping.input_player1_l2_btn,
      L3: mapping.input_player1_l3_btn,
      R1: mapping.input_player1_r1_btn,
      R2: mapping.input_player1_r2_btn,
      R3: mapping.input_player1_r3_btn,
      Select: mapping.input_player1_select_btn,
      Start: mapping.input_player1_start_btn,
    }
    const [fastForwardKey, fastForwardPrefix] = mapping.$fast_forward.split(/\s+\+\s/u).toReversed()
    const [rewindKey] = mapping.$rewind.split(/\s+\+\s/u).toReversed()
    return {
      ...mapping,
      input_enable_hotkey_btn: buttonNameMap[fastForwardPrefix] || 'nul',
      input_hold_fast_forward_btn: buttonNameMap[fastForwardKey],
      input_rewind_btn: buttonNameMap[rewindKey],
    }
  }, [userGamepadMapping])
  return gamepadMapping
}
