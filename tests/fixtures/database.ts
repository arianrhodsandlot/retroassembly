import path from 'node:path'
import type { TestContext } from 'node:test'
import { drizzle } from 'drizzle-orm/better-sqlite3'
import { migrate } from 'drizzle-orm/better-sqlite3/migrator'
import fs from 'fs-extra'
import { temporaryDirectory } from 'tempy'
import * as schema from '../../src/databases/schema.ts'

export function createTestDatabase(t: TestContext) {
  const directory = temporaryDirectory({ prefix: 'retroassembly-test-' })
  const library = drizzle(path.join(directory, 'library.sqlite'), { casing: 'snake_case', schema })
  t.after(async () => {
    library.$client.close()
    await fs.remove(directory)
  })
  migrate(library, { migrationsFolder: 'src/databases/migrations' })
  return { library }
}
