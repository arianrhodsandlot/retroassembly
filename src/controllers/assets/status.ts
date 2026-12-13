import fs from 'node:fs/promises'
import path from 'node:path'
import { getDirectories } from '#@/constants/env.ts'
import { assetsVersion } from '#@/utils/isomorphic/cdn.ts'

export const assetsMarkerName = '.retroassembly-assets.json'

export interface AssetsMarker {
  directories: string[]
  sha: string
}

export async function getAssetsMarker(): Promise<AssetsMarker | undefined> {
  try {
    const content = await fs.readFile(path.join(getDirectories().assetsDirectory, assetsMarkerName), 'utf8')
    return JSON.parse(content) as AssetsMarker
  } catch {}
}

export async function getAssetsStatus() {
  const marker = await getAssetsMarker()
  return {
    installed: Boolean(marker),
    outdated: Boolean(marker && marker.sha !== assetsVersion),
  }
}
