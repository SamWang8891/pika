import { applyD1Migrations } from 'cloudflare:test'
import { env } from 'cloudflare:workers'

// Creates the tables and fills the dictionary. Each test file gets its own database.
await applyD1Migrations(env.DB, env.TEST_MIGRATIONS)
