import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import {
  type GamepadAssignments,
  type GamepadIdentity,
  getConnectedGamepads,
  getJoypadIndexConfig,
  getUniqueGamepads,
  resolvePlayerGamepads,
} from '#@/pages/library/utils/gamepad.ts'

function createGamepad(index: number, connected = true): GamepadIdentity {
  return { connected, id: `gamepad-${index}`, index }
}

function getIndices(assignments: GamepadAssignments, gamepads: readonly (GamepadIdentity | null)[]) {
  const playerGamepads = resolvePlayerGamepads(gamepads, assignments)
  return Object.fromEntries([...playerGamepads].map(([player, gamepad]) => [player, gamepad.index]))
}

await describe('gamepad player assignment helpers', async () => {
  await it('strips null holes and disconnected gamepads', () => {
    const gamepads = [null, createGamepad(1), createGamepad(2, false), createGamepad(3)]
    assert.deepEqual(
      getConnectedGamepads(gamepads).map((gamepad) => gamepad.index),
      [1, 3],
    )
    assert.deepEqual(getConnectedGamepads(null), [])
    assert.deepEqual(getConnectedGamepads(undefined), [])
  })

  await it('deduplicates connected gamepads by id', () => {
    const gamepads = [
      null,
      createGamepad(1),
      createGamepad(2),
      { ...createGamepad(3), id: 'gamepad-1' },
      createGamepad(4, false),
    ]
    assert.deepEqual(
      getUniqueGamepads(gamepads).map((gamepad) => gamepad.index),
      [1, 2],
    )
    assert.deepEqual(getUniqueGamepads(null), [])
  })

  await it('emits no config when no gamepad is connected', () => {
    assert.deepEqual(getJoypadIndexConfig(resolvePlayerGamepads([], {})), {})
    assert.deepEqual(getJoypadIndexConfig(resolvePlayerGamepads([null, null], {})), {})
  })

  await it('assigns the connected gamepads by their real index when the snapshot has holes', () => {
    const gamepads = [null, createGamepad(1), null, createGamepad(3)]
    const playerGamepads = resolvePlayerGamepads(gamepads, {})
    assert.deepEqual(getJoypadIndexConfig(playerGamepads), {
      input_player1_joypad_index: 1,
      input_player2_joypad_index: 3,
    })
  })

  await it('honors explicit overrides and fills the remaining players in index order', () => {
    const gamepads = [0, 1, 2, 3].map((index) => createGamepad(index))
    assert.deepEqual(getIndices({}, gamepads), { 1: 0, 2: 1, 3: 2, 4: 3 })
    assert.deepEqual(getIndices({ 2: 3 }, gamepads), { 1: 0, 2: 3, 3: 1, 4: 2 })
    assert.deepEqual(getIndices({ 1: 2 }, gamepads), { 1: 2, 2: 0, 3: 1, 4: 3 })
  })

  await it('resolves duplicate overrides first-wins', () => {
    const gamepads = [0, 1, 2, 3].map((index) => createGamepad(index))
    assert.deepEqual(getIndices({ 1: 1, 2: 1 }, gamepads), { 1: 1, 2: 0, 3: 2, 4: 3 })
  })

  await it('drops stale overrides', () => {
    const gamepads = [null, createGamepad(1)]
    assert.deepEqual(getIndices({ 1: 0 }, gamepads), { 1: 1 })
    assert.deepEqual(
      getIndices(
        { 3: 0 },
        [0, 1, 2].map((index) => createGamepad(index)),
      ),
      { 1: 1, 2: 2, 3: 0 },
    )
  })

  await it('never emits config for players outside the connected range', () => {
    const gamepads = [0, 1, 2].map((index) => createGamepad(index))
    assert.deepEqual(getIndices({ 0: 2, 4: 2 }, gamepads), { 1: 0, 2: 1, 3: 2 })
    assert.deepEqual(Object.keys(getJoypadIndexConfig(resolvePlayerGamepads(gamepads, { 0: 0 }))).toSorted(), [
      'input_player1_joypad_index',
      'input_player2_joypad_index',
      'input_player3_joypad_index',
    ])
  })

  await it('scales the player count to the connected gamepads', () => {
    const gamepads = [0, 1, 2, 3, 4, 5].map((index) => createGamepad(index))
    const config = getJoypadIndexConfig(resolvePlayerGamepads(gamepads, {}))
    assert.equal(Object.keys(config).length, 6)
    assert.deepEqual(config, {
      input_player1_joypad_index: 0,
      input_player2_joypad_index: 1,
      input_player3_joypad_index: 2,
      input_player4_joypad_index: 3,
      input_player5_joypad_index: 4,
      input_player6_joypad_index: 5,
    })
  })

  await it('always gives every player a distinct gamepad', () => {
    const gamepads = [0, 1, 2].map((index) => createGamepad(index))
    const playerGamepads = resolvePlayerGamepads(gamepads, { 1: 2, 2: 2, 3: 2 })
    const indices = [...playerGamepads.values()].map((gamepad) => gamepad.index)
    assert.equal(new Set(indices).size, indices.length)
    assert.deepEqual(getIndices({ 1: 2, 2: 2, 3: 2 }, gamepads), { 1: 2, 2: 0, 3: 1 })
  })
})
