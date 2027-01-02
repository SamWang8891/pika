import { cloudflareTest, readD1Migrations } from '@cloudflare/vitest-plugin'
import { defineConfig } from 'vitest/config'

// Runs the tests inside the Workers runtime, against a local D1 with the real migrations.
export default defineConfig(async () => ({
  plugins: [
    cloudflareTest({
      wrangler: { configPath: './wrangler.jsonc' },
      miniflare: {
        // Set here rather than in .dev.vars, so the tests run the same on every machine.
        bindings: {
          SECRET_KEY: 'test-secret-key',
          BEARER_TOKEN: 'test-bearer-token',
          TEST_MIGRATIONS: await readD1Migrations('migrations'),
        },
        compatibilityFlags: ['enable_nodejs_inspector_module'], // for Vitest itself
        // The built web app isn't there in tests; short links only need to fall through to it.
        serviceBindings: { ASSETS: () => new Response('the web app') },
      },
    }),
  ],
  test: {
    include: ['test/**/*.test.ts'],
    setupFiles: ['test/setup.ts'],
  },
}))
