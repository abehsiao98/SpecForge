import { defineConfig } from '@hey-api/openapi-ts'

export default defineConfig({
  input: '../../specs/truth/contracts/openapi.yaml',
  // `.js` on every relative specifier: dist is plain Node ESM, which only resolves fully specified imports.
  output: { path: 'generated/', clean: true, module: { extension: '.js' } },
  plugins: [
    '@hey-api/typescript',
    '@hey-api/sdk',
    // Exported too, so each end sets the backend's address once, where the end's rules say.
    { name: '@hey-api/client-fetch', includeInEntry: true },
    // Request schemas too, not only responses: a Node core validates incoming bodies with them.
    { name: 'zod', requests: true },
  ],
})
