import { drizzle } from 'drizzle-orm/node-postgres';
import { Pool } from 'pg';
import * as schema from './schema.ts';

const globalForPg = globalThis as unknown as {
  _postgresPool?: Pool;
};

function createPool(): Pool {
  return new Pool({
    host: process.env.SQL_HOST || '127.0.0.1',
    port: Number(process.env.SQL_PORT || 5432),
    user: process.env.SQL_USER,
    password: process.env.SQL_PASSWORD,
    database: process.env.SQL_DB_NAME,
    max: 10,
    idleTimeoutMillis: 30000,
    connectionTimeoutMillis: 10000,
  });
}

export const pool = globalForPg._postgresPool ?? createPool();

if (process.env.NODE_ENV !== 'production') {
  globalForPg._postgresPool = pool;
}

export const db = drizzle(pool, { schema });
