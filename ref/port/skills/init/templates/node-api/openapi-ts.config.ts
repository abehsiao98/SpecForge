import { defineConfig } from '@hey-api/openapi-ts'

export default defineConfig({
  input: '../../specs/truth/contracts/openapi.yaml',
  output: { path: 'src/generated/', clean: true },
  plugins: ['zod'],
})
