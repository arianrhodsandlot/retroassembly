import { Button, Card, Select } from '@radix-ui/themes'
import { useTranslation } from 'react-i18next'
import { usePlayerGamepads } from '#@/pages/library/hooks/use-player-gamepads.ts'
import { getConnectedGamepads } from '#@/pages/library/utils/gamepad.ts'
import { SettingsTitle } from '../settings-title.tsx'
import { GamepadTitle } from './gamepad-title.tsx'

export function PlayerGamepads() {
  const { t } = useTranslation()
  const { gamepads, playerGamepads, resetPlayerGamepads, setPlayerGamepad } = usePlayerGamepads()
  const connected = getConnectedGamepads(gamepads)
  const players = Array.from({ length: connected.length }, (_, index) => index + 1)

  return (
    <Card>
      <SettingsTitle>
        <span className='icon-[mdi--account-multiple]' />
        {t('common.players')}
      </SettingsTitle>

      {connected.length ? (
        <div className='flex flex-col gap-3 p-4'>
          {players.map((player) => {
            const gamepad = playerGamepads.get(player)
            return (
              <label className='flex items-center gap-2' key={player}>
                <span className='w-24 text-xs font-semibold text-(--color-text)/70'>
                  {t('gamepad.player', { number: player })}
                </span>
                <Select.Root
                  onValueChange={(value) => setPlayerGamepad(player, Number(value))}
                  value={gamepad ? String(gamepad.index) : undefined}
                >
                  <Select.Trigger placeholder={t('common.unknown')} />
                  <Select.Content>
                    {connected.map((gamepad) => (
                      <Select.Item key={gamepad.index} value={String(gamepad.index)}>
                        <span className='flex items-center gap-2'>
                          <GamepadTitle id={gamepad.id} />
                          <span className='opacity-50'>#{gamepad.index}</span>
                        </span>
                      </Select.Item>
                    ))}
                  </Select.Content>
                </Select.Root>
              </label>
            )
          })}

          <div className='flex justify-end'>
            <Button onClick={resetPlayerGamepads} size='1' variant='soft'>
              <span className='icon-[mdi--undo]' />
              {t('gamepad.resetAssignments')}
            </Button>
          </div>
        </div>
      ) : (
        <div className='flex items-center justify-center gap-2 py-10 text-center opacity-50'>
          <span className='icon-[mdi--gamepad-outline]' />
          <span>{t('gamepad.connectAGamepad')}</span>
        </div>
      )}
    </Card>
  )
}
