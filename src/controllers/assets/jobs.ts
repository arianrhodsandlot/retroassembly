export type AssetsJobStatus = 'done' | 'downloading' | 'error' | 'extracting'

export interface AssetsJob {
  finishedAt?: string
  id: string
  message?: string
  startedAt: string
  status: AssetsJobStatus
}

const jobs = new Map<string, AssetsJob>()
const jobLifetime = 10 * 60 * 1000

function sweep() {
  const threshold = Date.now() - jobLifetime
  for (const job of jobs.values()) {
    if (job.finishedAt && Date.parse(job.finishedAt) < threshold) {
      jobs.delete(job.id)
    }
  }
}

export function createJob() {
  const job: AssetsJob = {
    id: crypto.randomUUID(),
    startedAt: new Date().toISOString(),
    status: 'downloading',
  }
  jobs.set(job.id, job)
  return job
}

export function getJob(id: string) {
  sweep()
  return jobs.get(id)
}

export function getRunningJob() {
  sweep()
  for (const job of jobs.values()) {
    if (job.status === 'downloading' || job.status === 'extracting') {
      return job
    }
  }
}
