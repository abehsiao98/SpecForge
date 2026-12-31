import { defineConfig } from '@hey-api/openapi-ts'

export default defineConfig({
  // The contract bundled into one file (package.json's generate): read split, every type's name
  // would start with its file's.
  input: './dist/openapi.json',
  output: { path: 'generated/', clean: true, module: { extension: '.js' } },
  plugins: [
    '@hey-api/typescript',
    '@hey-api/sdk',
    { name: '@hey-api/client-fetch', includeInEntry: true },
    '@tanstack/react-query',
    {
      name: 'zod',
      requests: true,
      // An int64 is a plain integer, as its TypeScript type is: the contract keeps it within 2^53-1,
      // and the default BigInt cannot go through JSON.
      $resolvers: {
        number: (ctx) => {
          ctx.utils.shouldCoerceToBigInt = () => false
          ctx.utils.maybeBigInt = (value) => ctx.$.fromValue(value)
        },
      },
    },
  ],
})
