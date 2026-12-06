import { BeforeAll, Before, setDefaultTimeout } from '@cucumber/cucumber'
import { execSync } from 'node:child_process'

setDefaultTimeout(120_000)

const needsDb = process.env['SKIP_DB'] !== 'true'

BeforeAll({ timeout: 120_000 }, async () => {
  if (!needsDb) return

  const { MSSQLServerContainer } = await import('@testcontainers/mssqlserver')
  const { Wait } = await import('testcontainers')

  const container = await new MSSQLServerContainer('mcr.microsoft.com/mssql/server:2022-latest')
    .withReuse()
    .withWaitStrategy(Wait.forListeningPorts())
    .start()

  const host = container.getHost()
  const port = container.getPort()
  const password = container.getPassword()
  const databaseUrl = `sqlserver://${host}:${port};database={{PROJECT_DB_NAME}};user=sa;password=${password};encrypt=false;trustServerCertificate=true`

  process.env['DATABASE_URL'] = databaseUrl
  execSync('npx prisma db push --skip-generate', {
    stdio: 'inherit',
    env: { ...process.env, DATABASE_URL: databaseUrl },
  })
})

Before(async () => {
  if (!needsDb) return

  try {
    const { db } = await import('../../src/shared/db/prisma.js')
    const tables = await db.$queryRawUnsafe<readonly { name: string }[]>(
      "SELECT name FROM sys.tables WHERE name != '__EFMigrationsHistory'",
    )
    for (const table of tables) {
      await db.$executeRawUnsafe(`DELETE FROM [${table.name}]`)
    }
  } catch {
    // No models defined yet — skip truncation
  }
})
