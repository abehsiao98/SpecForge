import { defineConfig } from '@hey-api/openapi-ts'

export default defineConfig({
  input: '../../specs/truth/contracts/openapi.yaml',
  output: { path: 'generated/', clean: true },
  plugins: ['@hey-api/client-fetch'],
})
