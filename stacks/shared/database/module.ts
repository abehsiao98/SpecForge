import type { ModuleDefinition } from '../../registry.ts'
import { docker } from './docker.ts'

// PostgreSQL for development and the tests (compose.yaml), and the migration report.
export default {
  tools: [
    {
      id: 'docker',
      label: 'Docker',
      probe: 'docker info --format "{{.ServerVersion}}"',
      install: 'Docker Desktop：https://www.docker.com/products/docker-desktop/（裝好後要先啟動）',
      purpose: '測試與開發用的 PostgreSQL',
    },
  ],
  packages: [docker],
  fills: {
    CATALOG: `pg: 8.23.1
"@types/pg": 8.23.1`,
  },
  // The report (tools/migration-report.ts, and the rules new-project writes for it from each core's
  // migrations) is protected with the rest of tools/.
  protected: ['compose.yaml'],
  languages: ['typescript'],
} satisfies ModuleDefinition
