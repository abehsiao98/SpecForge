import { defineConfig } from '@hey-api/openapi-ts'

export default defineConfig({
  input: '../../specs/truth/contracts/openapi.yaml',
  output: { path: 'generated/', clean: true, module: { extension: '.js' } },
  plugins: [
    '@hey-api/typescript',
    '@hey-api/sdk',
    { name: '@hey-api/client-fetch', includeInEntry: true },
    { name: 'zod', requests: true },
  ],
})
