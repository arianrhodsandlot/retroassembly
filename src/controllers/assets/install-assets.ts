import path from 'node:path'
import { Uint8ArrayReader, Uint8ArrayWriter, ZipReader } from '@zip.js/zip.js'
import { noop } from 'es-toolkit'
import { HTTPException } from 'hono/http-exception'
import { getDirectories } from '#@/constants/env.ts'
import { assetsArchiveUrl, assetsUrlPath, assetsVersion, setAssetsBase } from '#@/utils/isomorphic/cdn.ts'
import { createJob, getRunningJob, type AssetsJob } from './jobs.ts'
import { assetsMarkerName, type AssetsMarker } from './status.ts'

export function getArchiveEntryPath(filename: string) {
  const index = filename.indexOf('/')
  if (index === -1) {
    return ''
  }
  const relativePath = filename.slice(index + 1)
  if (
    !relativePath.includes('/') ||
    relativePath.split('/').some((segment) => segment === '' || segment === '.' || segment === '..')
  ) {
    return ''
  }
  return relativePath
}

const maxArchiveSize = 100 * 1024 * 1024

async function downloadArchive() {
  const response = await fetch(assetsArchiveUrl, {
    headers: { 'User-Agent': 'retroassembly' },
    signal: AbortSignal.timeout(10 * 60 * 1000),
  })
  if (!response.ok || !response.body) {
    throw new Error(`Failed to download assets (HTTP ${response.status}).`)
  }
  const chunks: Uint8Array[] = []
  const reader = response.body.getReader()
  let size = 0
  for (;;) {
    const { done, value } = await reader.read()
    if (done) {
      break
    }
    chunks.push(value)
    size += value.length
    if (size > maxArchiveSize) {
      throw new Error('The downloaded assets archive is too large.')
    }
  }
  const archive = new Uint8Array(size)
  let offset = 0
  for (const chunk of chunks) {
    archive.set(chunk, offset)
    offset += chunk.length
  }
  return archive
}

async function runInstall(job: AssetsJob) {
  const { default: fs } = await import('fs-extra')
  const { assetsDirectory, dataDirectory } = getDirectories()
  const stagingDirectory = path.join(dataDirectory, '.tmp', `assets-${job.id}`)
  try {
    const archive = await downloadArchive()

    job.status = 'extracting'
    const zipReader = new ZipReader(new Uint8ArrayReader(archive))
    const entries = await zipReader.getEntries()
    const directories = new Set<string>()
    await Promise.all(
      entries.map(async (entry) => {
        if (entry.directory) {
          return
        }
        const relativePath = getArchiveEntryPath(entry.filename)
        if (!relativePath) {
          return
        }
        const data = await entry.getData?.(new Uint8ArrayWriter())
        if (!data) {
          return
        }
        const [directory] = relativePath.split('/')
        if (directory) {
          directories.add(directory)
        }
        await fs.outputFile(path.join(stagingDirectory, relativePath), data)
      }),
    )
    await zipReader.close()

    await fs.copy(stagingDirectory, assetsDirectory, { overwrite: true })
    const marker: AssetsMarker = {
      directories: [...directories],
      sha: assetsVersion,
    }
    await fs.writeFile(path.join(assetsDirectory, assetsMarkerName), JSON.stringify(marker, null, 2))
    setAssetsBase(assetsUrlPath)
    job.status = 'done'
  } catch (error) {
    job.status = 'error'
    job.message = error instanceof Error ? error.message : String(error)
  } finally {
    job.finishedAt = new Date().toISOString()
    await fs.remove(stagingDirectory).catch(noop)
  }
}

export function installAssets() {
  if (getRunningJob()) {
    throw new HTTPException(409, { message: 'Assets are already being downloaded' })
  }
  const job = createJob()
  ;(async () => {
    await runInstall(job)
  })()
  return job
}
