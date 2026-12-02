import { defineConfig } from 'drizzle-kit';

export default defineConfig({
  dialect: 'postgresql',
  schema: './src/db/schema.ts',
  out: './drizzle',
  dbCredentials: {
    host: process.env.SQL_HOST || 'localhost',
    port: Number(process.env.SQL_PORT || 5432),
    user: process.env.SQL_ADMIN_USER || '',
    password: process.env.SQL_ADMIN_PASSWORD || '',
    database: process.env.SQL_DB_NAME || '',
    ssl: false,
  },
});
