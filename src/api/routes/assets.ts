import { Hono } from 'hono'
import { getRuntimeKey } from 'hono/adapter'
import { HTTPException } from 'hono/http-exception'
import { assertSuperUser } from '#@/controllers/assets/assert-super-user.ts'
import { deleteAssets } from '#@/controllers/assets/delete-assets.ts'
import { installAssets } from '#@/controllers/assets/install-assets.ts'
import { getJob, getRunningJob } from '#@/controllers/assets/jobs.ts'
import { getAssetsStatus } from '#@/controllers/assets/status.ts'

function assertNodeRuntime() {
  if (getRuntimeKey() !== 'node') {
    throw new HTTPException(404, { message: 'Not found' })
  }
}

export const app = new Hono()

  .get('', async (c) => {
    assertNodeRuntime()
    await assertSuperUser()
    return c.json({ ...(await getAssetsStatus()), runningJob: getRunningJob() })
  })

  .post('install', async (c) => {
    assertNodeRuntime()
    await assertSuperUser()
    return c.json(installAssets())
  })

  .get('install/:id', async (c) => {
    assertNodeRuntime()
    await assertSuperUser()
    const job = getJob(c.req.param('id'))
    if (!job) {
      throw new HTTPException(404, { message: 'Not found' })
    }
    return c.json(job)
  })

  .delete('', async (c) => {
    assertNodeRuntime()
    await assertSuperUser()
    if (getRunningJob()) {
      throw new HTTPException(409, { message: 'Assets are being downloaded' })
    }
    return c.json(await deleteAssets())
  })
