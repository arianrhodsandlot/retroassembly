import type { CoreName } from './core.ts'

export const achievementHostPath = '/api/v1/retroachievements'

// A pair belongs here only after its cartridge format and memory map pass the browser test.
export const achievementPlatforms = {
  fceumm: ['nes', 'famicom'],
  genesis_plus_gx: ['genesis', 'megadrive', 'sms', 'gamegear'],
  mgba: ['gb', 'gbc', 'gba'],
  snes9x: ['snes', 'sfc'],
} satisfies Partial<Record<CoreName, string[]>>

export type AchievementCore = keyof typeof achievementPlatforms

export function availableAchievementCores(platform: string) {
  return (Object.keys(achievementPlatforms) as AchievementCore[]).filter((core) =>
    achievementPlatforms[core].includes(platform),
  )
}
