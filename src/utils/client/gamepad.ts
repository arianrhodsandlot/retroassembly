import { pull } from 'es-toolkit'
import { GamepadListener } from 'gamepad.js'

export interface GamepadButtonEvent {
  button: number
  gamepad: Gamepad
  index: number
  pressed: boolean
  value: number
}

interface GamepadCallbackOptions {
  gamepadId?: string
  gamepadIndex?: number
}

interface GamepadCallbackRegistration {
  callback: (event: GamepadButtonEvent) => void
  gamepadId?: string
  gamepadIndex?: number
}

type Timer = ReturnType<typeof setTimeout>

export const Gamepad = {
  callbacksMap: {} as Record<string, GamepadCallbackRegistration[]>,
  initialized: false,
  timers: {} as Record<string, Timer>,

  handleButton(event: { detail: GamepadButtonEvent }) {
    const { button, pressed } = event.detail

    if (pressed) {
      Gamepad.trigger('press', event.detail)
      Gamepad.trigger('down', event.detail)
      Gamepad.startRepeat(button, event.detail)
    } else {
      Gamepad.stopRepeat(event.detail.gamepad.index, button)
      Gamepad.trigger('up', event.detail)
    }
  },

  trigger(eventName: string, detail: GamepadButtonEvent) {
    const callbacks = Gamepad.callbacksMap[eventName]
    if (callbacks) {
      for (const { callback, gamepadId, gamepadIndex } of callbacks) {
        if (gamepadIndex !== undefined && gamepadIndex !== detail.gamepad.index) {
          continue
        }
        if (gamepadId !== undefined && gamepadId !== detail.gamepad.id) {
          continue
        }
        callback(detail)
      }
    }
  },

  initialize() {
    if (typeof globalThis.navigator?.getGamepads !== 'function') {
      return
    }
    if (Gamepad.initialized) {
      return
    }
    const listener = new GamepadListener({ button: { analog: false } })
    listener.start()
    Gamepad.initialized = true
    listener.on('gamepad:button', Gamepad.handleButton.bind(Gamepad))
  },

  onButtonDown(callback: (event: GamepadButtonEvent) => void, options: GamepadCallbackOptions = {}) {
    const eventName = 'down'
    Gamepad.callbacksMap[eventName] ??= []
    const registration = { callback, gamepadId: options.gamepadId, gamepadIndex: options.gamepadIndex }
    Gamepad.callbacksMap[eventName].push(registration)
    const callbacks = Gamepad.callbacksMap[eventName]
    this.initialize()
    return () => {
      pull(callbacks, [registration])
    }
  },

  onButtonUp(callback: (event: GamepadButtonEvent) => void, options: GamepadCallbackOptions = {}) {
    const eventName = 'up'
    Gamepad.callbacksMap[eventName] ??= []
    const registration = { callback, gamepadId: options.gamepadId, gamepadIndex: options.gamepadIndex }
    Gamepad.callbacksMap[eventName].push(registration)
    const callbacks = Gamepad.callbacksMap[eventName]
    this.initialize()
    return () => {
      pull(callbacks, [registration])
    }
  },

  onPress(callback: (event: GamepadButtonEvent) => void, options: GamepadCallbackOptions = {}) {
    const eventName = 'press'
    Gamepad.callbacksMap[eventName] ??= []
    const registration = { callback, gamepadId: options.gamepadId, gamepadIndex: options.gamepadIndex }
    Gamepad.callbacksMap[eventName].push(registration)
    const callbacks = Gamepad.callbacksMap[eventName]
    this.initialize()
    return () => {
      pull(callbacks, [registration])
    }
  },

  startRepeat(button: number, detail: GamepadButtonEvent) {
    const key = `${detail.gamepad.index}:${button}`
    Gamepad.stopRepeat(detail.gamepad.index, button)
    Gamepad.timers[key] = setTimeout(() => {
      Gamepad.timers[key] = setInterval(() => {
        Gamepad.trigger('down', detail)
      }, 100)
    }, 500)
  },

  stopRepeat(gamepadIndex: number, button: number) {
    const key = `${gamepadIndex}:${button}`
    if (Gamepad.timers[key]) {
      clearTimeout(Gamepad.timers[key])
      clearInterval(Gamepad.timers[key])
      delete Gamepad.timers[key]
    }
  },
}
