export type PlayerNumber = number
export type GamepadAssignments = Partial<Record<PlayerNumber, number>>
export type GamepadIdentity = Pick<Gamepad, 'connected' | 'id' | 'index'>
export type JoypadIndexConfig = Partial<Record<`input_player${number}_joypad_index`, number>>

export function getConnectedGamepads<T extends GamepadIdentity>(
  gamepads: readonly (T | null)[] | null | undefined,
): T[] {
  return gamepads?.filter((gamepad): gamepad is T => Boolean(gamepad?.connected)) ?? []
}

export function getUniqueGamepads<T extends GamepadIdentity>(gamepads: readonly (T | null)[] | null | undefined): T[] {
  const ids = new Set<string>()
  return getConnectedGamepads(gamepads).filter((gamepad) => {
    if (ids.has(gamepad.id)) {
      return false
    }
    ids.add(gamepad.id)
    return true
  })
}

export function resolvePlayerGamepads<T extends GamepadIdentity>(
  gamepads: readonly (T | null)[] | null | undefined,
  assignments: GamepadAssignments,
): Map<PlayerNumber, T> {
  const connected = getConnectedGamepads(gamepads)
  const playerCount = connected.length
  const playerGamepads = new Map<PlayerNumber, T>()
  const usedIndices = new Set<number>()

  for (const [player, gamepadIndex] of Object.entries(assignments)) {
    const playerNumber = Number(player)
    if (
      gamepadIndex === undefined ||
      !Number.isInteger(playerNumber) ||
      playerNumber < 1 ||
      playerNumber > playerCount ||
      usedIndices.has(gamepadIndex)
    ) {
      continue
    }
    const gamepad = connected.find((gamepad) => gamepad.index === gamepadIndex)
    if (!gamepad) {
      continue
    }
    playerGamepads.set(playerNumber, gamepad)
    usedIndices.add(gamepad.index)
  }

  for (let player = 1; player <= playerCount; player += 1) {
    if (playerGamepads.has(player)) {
      continue
    }
    const gamepad = connected.find((gamepad) => !usedIndices.has(gamepad.index))
    if (!gamepad) {
      break
    }
    playerGamepads.set(player, gamepad)
    usedIndices.add(gamepad.index)
  }

  return playerGamepads
}

export function getJoypadIndexConfig<T extends GamepadIdentity>(
  playerGamepads: Map<PlayerNumber, T>,
): JoypadIndexConfig {
  const config: JoypadIndexConfig = {}
  for (const [player, gamepad] of playerGamepads) {
    config[`input_player${player}_joypad_index`] = gamepad.index
  }
  return config
}
