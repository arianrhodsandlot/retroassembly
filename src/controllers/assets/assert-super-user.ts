import { asc, eq } from 'drizzle-orm'
import { getContext } from 'hono/context-storage'
import { HTTPException } from 'hono/http-exception'
import { statusEnum, userTable } from '#@/databases/schema.ts'

export async function assertSuperUser() {
  const { currentUser, db } = getContext().var
  const [superUser] = await db.library
    .select({ id: userTable.id })
    .from(userTable)
    .where(eq(userTable.status, statusEnum.normal))
    .orderBy(asc(userTable.createdAt))
    .limit(1)
  if (!superUser || superUser.id !== currentUser?.id) {
    throw new HTTPException(403, { message: 'Forbidden' })
  }
}
