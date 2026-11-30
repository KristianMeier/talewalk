import { defineConfig } from 'drizzle-kit';

// Migrations use the direct (unpooled) connection. `generate` needs no database.
export default defineConfig({
  dialect: 'postgresql',
  schema: './src/db/schema.ts',
  out: './src/db/migrations',
  dbCredentials: { url: process.env['DATABASE_URL_UNPOOLED'] ?? process.env['DATABASE_URL'] ?? '' },
  strict: true,
});
