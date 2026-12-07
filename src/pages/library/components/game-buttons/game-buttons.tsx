import { Button, HoverCard } from '@radix-ui/themes'
import { clsx } from 'clsx'
import type { MouseEvent } from 'react'
import { useTranslation } from 'react-i18next'
import { useLoaderData } from 'react-router'
import { coreDisplayNameMap } from '#@/constants/core.ts'
import { platformMap } from '#@/constants/platform.ts'
import { useLaunchButton } from '#@/pages/library/atoms.ts'
import { useEmulator } from '#@/pages/library/components/emulator-portal/hooks/use-emulator.ts'
import { useFocusIndicator } from '#@/pages/library/hooks/use-focus-indicator.ts'
import { usePreference } from '#@/pages/library/hooks/use-preference.ts'
import { getFileUrl } from '#@/pages/library/utils/file.ts'
import { LaunchButton } from '../../platform/rom/components/launch-button.tsx'
import { EmulatorPortal } from '../emulator-portal/emulator-portal.tsx'
import { EmulatorSessionProvider } from '../emulator-portal/emulator-session-provider.tsx'
import { BioseMissingMessage } from './biose-missing-message.tsx'

const isAppleMobile = /iphone|ipad|ipod/iu.test(navigator.userAgent)
const isChromeLike = /chrome/iu.test(navigator.userAgent)
const isMacLike = /macintosh/iu.test(navigator.userAgent)
const isAppleMobileDesktopMode =
  !isChromeLike && isMacLike && /safari/iu.test(navigator.userAgent) && screen.height <= 1366
const mayNeedsUserInteraction = isAppleMobile || isAppleMobileDesktopMode

export function GameButtons() {
  const { rom } = useLoaderData()
  const { t } = useTranslation()

  const platformName = t(platformMap[rom.platform].displayNameI18nKey)

  return (
    <EmulatorSessionProvider key={rom.id ?? rom.fileName}>
      <div>
        <GameButtonsContent />
        {['psx', 'n64'].includes(rom.platform) ? (
          <div className='mt-1 text-sm opacity-60'>
            {t('platform.emulationExperimental', { platform: platformName })}
          </div>
        ) : null}
      </div>
    </EmulatorSessionProvider>
  )
}

function GameButtonsContent() {
  const { rom, state } = useLoaderData()
  const { t } = useTranslation()
  const { error, isPreparing, launch, prepare, prepareWithoutAchievements, unavailableAchievements } = useEmulator()
  const [, setLaunchButton] = useLaunchButton()
  const { syncStyle } = useFocusIndicator()
  const { preference } = usePreference()

  const { bioses } = preference.emulator.platform[rom.platform]

  const expectedBioses = platformMap[rom.platform].bioses
  const missingBioses = expectedBioses?.filter(
    (bios) => bios.required && !bioses?.some((b) => b.fileName === bios.name),
  )

  function handleClickCommon(event: MouseEvent<HTMLButtonElement>) {
    const button = event.currentTarget
    if (button) {
      setLaunchButton(button)
      button.blur()
      syncStyle()
    }
  }

  async function handleClickContinue(event: MouseEvent<HTMLButtonElement>) {
    if (isPreparing || (mayNeedsUserInteraction && !event?.clientX && !event?.clientY)) {
      event.preventDefault()
      event.stopPropagation()
      return
    }

    handleClickCommon(event)
    await launch({ withState: true })
  }

  async function handleClickStart(event: MouseEvent<HTMLButtonElement>) {
    if (isPreparing || (mayNeedsUserInteraction && !event?.clientX && !event?.clientY)) {
      event.preventDefault()
      event.stopPropagation()
      return
    }
    handleClickCommon(event)
    await launch()
  }

  async function handleClickRetry() {
    if (!isPreparing) {
      await prepare()
    }
  }

  if (missingBioses?.length) {
    return <BioseMissingMessage bioses={missingBioses} />
  }

  if (!isPreparing && error) {
    return (
      <div className='flex h-16 w-full items-center justify-center gap-2 rounded bg-(--accent-3) lg:w-80'>
        <span className='icon-[mdi--warning-decagram]' />
        <span className='text-sm opacity-60'>{t('error.failedToLoadEmulator')}</span>
        <Button onClick={handleClickRetry} size='1' type='button'>
          <span className='icon-[mdi--reload]' />
          {t('common.retry')}
        </Button>
        {prepareWithoutAchievements && (
          <Button onClick={prepareWithoutAchievements} size='1'>
            {t('emulator.withoutAchievements')}
          </Button>
        )}
      </div>
    )
  }

  return (
    <div className='flex w-full flex-col gap-4 xl:flex-row'>
      {state ? (
        <LaunchButton disabled={isPreparing} onClick={handleClickContinue}>
          <span
            className={clsx(
              'absolute left-10',
              isPreparing
                ? 'icon-[svg-spinners--180-ring]'
                : [
                    'size-6',
                    mayNeedsUserInteraction ? 'icon-[mdi--gesture-touch]' : 'icon-[mdi--arrow-u-right-top-bold]',
                  ],
            )}
          />
          <span className='flex-1 text-2xl font-semibold'>{t('common.continue')}</span>
          <HoverCard.Root>
            <HoverCard.Trigger>
              <img
                alt={t('common.state')}
                className='absolute right-3 size-10 rounded-sm border-2 border-white bg-neutral-200 object-cover shadow'
                src={getFileUrl(state.thumbnailFileId)}
              />
            </HoverCard.Trigger>
            <HoverCard.Content align='center' hideWhenDetached side='top' size='1'>
              <img
                alt={t('common.state')}
                className='size-48 cursor-pointer rounded-sm border-2 border-white bg-neutral-200 object-cover shadow'
                src={getFileUrl(state.thumbnailFileId)}
              />
            </HoverCard.Content>
          </HoverCard.Root>
        </LaunchButton>
      ) : null}

      <LaunchButton disabled={isPreparing} onClick={handleClickStart} variant={state ? 'outline' : 'solid'}>
        <span
          className={clsx(
            'absolute left-10',
            isPreparing
              ? 'icon-[svg-spinners--180-ring]'
              : ['size-6', mayNeedsUserInteraction ? 'icon-[mdi--gesture-touch]' : 'icon-[mdi--play]'],
          )}
        />
        <span className='flex-1 text-2xl font-semibold'>{t('emulator.start')}</span>
      </LaunchButton>

      {unavailableAchievements && (
        <p className='text-sm'>
          RetroAchievements: {t('common.disabled')}
          {unavailableAchievements.length > 0 && (
            <>
              {' '}
              · {t('common.select')} {unavailableAchievements.map((name) => coreDisplayNameMap[name]).join(' / ')}
            </>
          )}
        </p>
      )}
      <EmulatorPortal />
    </div>
  )
}
