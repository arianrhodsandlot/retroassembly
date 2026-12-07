import { useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { z } from 'zod'

const noticeSchema = z.object({
  completed: z.number(),
  id: z.number(),
  image: z.string(),
  kind: z.enum(['game', 'progress', 'unlock', 'warning']),
  percent: z.number(),
  text: z.string(),
  title: z.string(),
  total: z.number(),
})
type Notice = z.infer<typeof noticeSchema>

function AchievementCard({ notice }: { notice: Notice }) {
  const { t } = useTranslation()
  const [failedImage, setFailedImage] = useState('')
  const { completed, image, kind, percent, text, title, total } = notice
  const labels = {
    game: 'emulator.achievementGame',
    progress: 'emulator.achievementProgress',
    unlock: 'emulator.achievementUnlock',
    warning: 'emulator.achievementWarning',
  } as const
  return (
    <div className='flex w-80 max-w-full items-center gap-3 rounded-xl border border-white/20 bg-neutral-950/95 p-3 text-white shadow-lg'>
      {image.startsWith('https://media.retroachievements.org/') && failedImage !== image ? (
        <img
          alt=''
          className='size-12 shrink-0 rounded object-contain'
          onError={() => setFailedImage(image)}
          referrerPolicy='no-referrer'
          src={image}
        />
      ) : (
        <span aria-hidden='true' className='icon-[mdi--trophy] size-12 shrink-0 text-amber-400' />
      )}
      <div className='min-w-0 flex-1'>
        <div className='text-xs font-semibold text-amber-300'>{t(labels[kind])}</div>
        <div className='line-clamp-2 font-semibold'>{title}</div>
        <div className='line-clamp-3 text-sm text-neutral-200'>
          {kind === 'game' ? t('emulator.achievementCount', { completed, total }) : text}
        </div>
        {kind === 'progress' && (
          <progress
            aria-label={title}
            className='block h-1.5 w-full accent-amber-400'
            max={100}
            value={Math.max(0, Math.min(percent, 100))}
          />
        )}
      </div>
    </div>
  )
}

export function AchievementToasts({ canvas }: { canvas: HTMLCanvasElement }) {
  const [queue, setQueue] = useState<Notice[]>([])
  const [progress, setProgress] = useState<Notice | null>(null)
  const current = queue[0]

  useEffect(() => {
    const unlocked = new Set<number>()
    const controller = new AbortController()
    canvas.addEventListener(
      'retroassembly:achievement',
      (event) => {
        if (!(event instanceof CustomEvent)) {
          return
        }
        const result = noticeSchema.safeParse(event.detail)
        if (!result.success) {
          return
        }
        event.preventDefault() // Replace the native popup, not the emulator's award or sound.
        const notice = result.data
        if (notice.kind === 'progress') {
          if (!unlocked.has(notice.id)) {
            setProgress(notice)
          }
          return
        }
        if (notice.kind === 'unlock') {
          if (unlocked.has(notice.id)) {
            return
          }
          unlocked.add(notice.id)
          setProgress((previous) => (previous?.id === notice.id ? null : previous))
        }
        setQueue((items) => [...items, notice])
      },
      { signal: controller.signal },
    )
    return () => controller.abort()
  }, [canvas])

  useEffect(() => {
    if (!current) {
      return
    }
    const timer = setTimeout(() => setQueue((items) => items.slice(1)), 5000)
    return () => clearTimeout(timer)
  }, [current])

  useEffect(() => {
    if (!progress) {
      return
    }
    const timer = setTimeout(() => setProgress(null), 3000)
    return () => clearTimeout(timer)
  }, [progress])

  return (
    <div className='pointer-events-none fixed top-[max(1rem,env(safe-area-inset-top))] right-[max(1rem,env(safe-area-inset-right))] z-50 flex max-w-[calc(100vw-2rem)] flex-col items-end gap-2'>
      <output>{current && <AchievementCard notice={current} />}</output>
      {progress && <AchievementCard notice={progress} />}
    </div>
  )
}
