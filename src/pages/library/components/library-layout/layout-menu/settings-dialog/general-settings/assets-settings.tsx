import { AlertDialog, Button, Callout, Card } from '@radix-ui/themes'
import { useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useRevalidator } from 'react-router'
import useSWR from 'swr'
import { client, parseResponse } from '#@/api/client.ts'
import { useGlobalLoaderData } from '#@/pages/hooks/use-global-loader-data.ts'
import { assetsUrlPath, getAssetsBase, setAssetsBase } from '#@/utils/isomorphic/cdn.ts'
import { SettingsTitle } from '../settings-title.tsx'

function getErrorMessage(error: unknown) {
  if (error instanceof Error) {
    return error.message
  }
  if (error && typeof error === 'object' && 'message' in error && typeof error.message === 'string') {
    return error.message
  }
  return String(error)
}

export function AssetsSettings() {
  const { t } = useTranslation()
  const { currentUser, runtimeKey } = useGlobalLoaderData()
  const revalidator = useRevalidator()
  const [jobId, setJobId] = useState<string>()
  const [error, setError] = useState<string>()

  const { data: users } = useSWR({ endpoint: 'users', method: 'get' }, () => parseResponse(client.users.$get()))
  const isSuperUser = Boolean(currentUser?.id && users?.[0]?.id === currentUser.id)
  const enabled = runtimeKey === 'node' && isSuperUser

  const {
    data: status,
    isLoading: isLoadingStatus,
    mutate: mutateStatus,
  } = useSWR(enabled ? { endpoint: 'assets' } : null, () => parseResponse(client.assets.$get()))

  const activeJobId = jobId ?? status?.runningJob?.id
  const { data: job } = useSWR(
    activeJobId ? { endpoint: 'assets', jobId: activeJobId, method: 'install' } : null,
    () => parseResponse(client.assets.install[':id'].$get({ param: { id: `${activeJobId}` } })),
    {
      refreshInterval: (latestJob) =>
        latestJob?.status === 'downloading' || latestJob?.status === 'extracting' ? 1000 : 0,
    },
  )

  const isRunning = job?.status === 'downloading' || job?.status === 'extracting'
  const isFinished = job?.status === 'done' || job?.status === 'error'

  useEffect(() => {
    if (!isFinished) {
      return
    }
    ;(async () => {
      await mutateStatus()
    })()
  }, [isFinished, mutateStatus])

  useEffect(() => {
    if (!status) {
      return
    }
    const useLocalAssets = status.installed
    if (useLocalAssets === Boolean(getAssetsBase())) {
      return
    }
    setAssetsBase(useLocalAssets ? assetsUrlPath : '')
    ;(async () => {
      await revalidator.revalidate()
    })()
  }, [revalidator, status])

  if (!enabled) {
    return null
  }

  async function handleInstall() {
    setError(undefined)
    try {
      const result = await parseResponse(client.assets.install.$post())
      setJobId(result.id)
    } catch (error_) {
      setError(getErrorMessage(error_))
    }
  }

  async function handleDelete() {
    setError(undefined)
    try {
      await parseResponse(client.assets.$delete())
      setJobId(undefined)
      await mutateStatus()
    } catch (error_) {
      setError(getErrorMessage(error_))
    }
  }

  let action = (
    <Button disabled={isLoadingStatus} onClick={handleInstall}>
      <span className='icon-[mdi--download]' />
      {t(status?.installed ? 'settings.reDownloadAssets' : 'settings.downloadAssets')}
    </Button>
  )
  if (isRunning) {
    action = (
      <Button loading>
        {t(job.status === 'extracting' ? 'settings.assetsExtracting' : 'settings.assetsDownloading')}
      </Button>
    )
  }

  return (
    <div>
      <SettingsTitle>
        <span className='icon-[mdi--image-multiple-outline]' />
        {t('settings.assets')}
      </SettingsTitle>
      <Card>
        <div className='flex flex-col gap-3 py-2'>
          {status?.outdated ? (
            <Callout.Root color='amber'>
              <Callout.Icon>
                <span className='icon-[mdi--alert-outline]' />
              </Callout.Icon>
              <Callout.Text>{t('settings.assetsOutdated')}</Callout.Text>
            </Callout.Root>
          ) : null}

          {error || job?.status === 'error' ? (
            <Callout.Root color='red'>
              <Callout.Icon>
                <span className='icon-[mdi--information]' />
              </Callout.Icon>
              <Callout.Text>{error || job?.message}</Callout.Text>
            </Callout.Root>
          ) : null}

          <div className='flex flex-wrap items-center gap-2'>
            {action}

            {status?.installed && !isRunning ? (
              <AlertDialog.Root>
                <AlertDialog.Trigger>
                  <Button color='red' variant='soft'>
                    <span className='icon-[mdi--delete]' />
                    {t('settings.deleteAssets')}
                  </Button>
                </AlertDialog.Trigger>
                <AlertDialog.Content maxWidth='450px'>
                  <AlertDialog.Title className='flex items-center gap-2'>
                    <span className='icon-[mdi--delete]' />
                    {t('settings.deleteAssets')}
                  </AlertDialog.Title>
                  <AlertDialog.Description size='2'>{t('settings.deleteAssetsDescription')}</AlertDialog.Description>
                  <div className='mt-4 flex justify-end gap-4'>
                    <AlertDialog.Cancel>
                      <Button variant='soft'>
                        <span className='icon-[mdi--close]' />
                        {t('common.cancel')}
                      </Button>
                    </AlertDialog.Cancel>
                    <AlertDialog.Action>
                      <Button color='red' onClick={handleDelete}>
                        <span className='icon-[mdi--delete]' />
                        {t('common.delete')}
                      </Button>
                    </AlertDialog.Action>
                  </div>
                </AlertDialog.Content>
              </AlertDialog.Root>
            ) : null}
          </div>

          <div className='text-xs opacity-50'>
            {t(status?.installed ? 'settings.assetsDescriptionInstalled' : 'settings.assetsDescription')}
          </div>
        </div>
      </Card>
    </div>
  )
}
