import { defineConfig } from '@hey-api/openapi-ts'

export default defineConfig({
  input: '../../specs/truth/contracts/openapi.yaml',
  output: { path: 'lib/api/', clean: true },
  plugins: ['@hey-api/client-next'],
})
