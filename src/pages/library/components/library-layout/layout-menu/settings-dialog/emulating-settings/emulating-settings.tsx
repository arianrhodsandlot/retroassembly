import { useAchievementAccount } from '#@/pages/library/hooks/use-achievement-account.ts'
import { useIsDemo } from '#@/pages/library/hooks/use-demo.ts'
import { AchievementSettings } from './achievement-settings.tsx'
import { AutosaveSettings } from './autosave-settings.tsx'
import { CoresSettings } from './cores-settings.tsx'
import { ShaderSettings } from './shader-settings.tsx'

export function EmulatingSettings() {
  const demo = useIsDemo()
  const { canLink } = useAchievementAccount()
  return (
    <div className='flex flex-col gap-4'>
      {canLink && !demo && <AchievementSettings />}
      <AutosaveSettings />
      <ShaderSettings />
      <CoresSettings />
    </div>
  )
}
