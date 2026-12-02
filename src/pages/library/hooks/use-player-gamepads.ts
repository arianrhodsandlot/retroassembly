import { useAtom } from 'jotai'
import { useMemo } from 'react'
import { playerGamepadAssignmentsAtom } from '../atoms.ts'
import { getJoypadIndexConfig, type PlayerNumber, resolvePlayerGamepads } from '../utils/gamepad.ts'
import { useGamepads } from './use-gamepads.ts'

export function usePlayerGamepads() {
  const { gamepads } = useGamepads()
  const [assignments, setAssignments] = useAtom(playerGamepadAssignmentsAtom)
  const playerGamepads = useMemo(() => resolvePlayerGamepads(gamepads, assignments), [gamepads, assignments])

  function setPlayerGamepad(player: PlayerNumber, gamepadIndex: number) {
    setAssignments((previous) => {
      const next = { ...previous }
      for (const [otherPlayer, otherIndex] of Object.entries(next)) {
        if (otherIndex === gamepadIndex) {
          delete next[Number(otherPlayer)]
        }
      }
      next[player] = gamepadIndex
      return next
    })
  }

  function resetPlayerGamepads() {
    setAssignments({})
  }

  return { assignments, gamepads, playerGamepads, resetPlayerGamepads, setPlayerGamepad }
}

export function usePrimaryGamepad() {
  return usePlayerGamepads().playerGamepads.get(1)
}

export function usePlayerJoypadIndexConfig() {
  const { playerGamepads } = usePlayerGamepads()
  return useMemo(() => getJoypadIndexConfig(playerGamepads), [playerGamepads])
}
