import path from 'node:path'
import { getDirectories } from '#@/constants/env.ts'
import { setAssetsBase } from '#@/utils/isomorphic/cdn.ts'
import { assetsMarkerName, getAssetsMarker, getAssetsStatus } from './status.ts'

export async function deleteAssets() {
  const { default: fs } = await import('fs-extra')
  const { assetsDirectory } = getDirectories()
  const marker = await getAssetsMarker()
  for (const directory of marker?.directories ?? []) {
    if (!/^[a-z0-9][\w.-]*$/iu.test(directory)) {
      continue
    }
    await fs.remove(path.join(assetsDirectory, directory))
  }
  await fs.remove(path.join(assetsDirectory, assetsMarkerName))
  setAssetsBase('')
  return getAssetsStatus()
}
