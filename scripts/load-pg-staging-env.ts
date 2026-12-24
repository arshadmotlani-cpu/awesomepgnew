import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { parse } from 'dotenv';

/** Load gitignored `.env.staging.local` without printing secrets. */
export function loadPgStagingEnv(cwd = process.cwd()): void {
  const path = join(cwd, '.env.staging.local');
  if (!existsSync(path)) {
    throw new Error('Missing .env.staging.local. Staging credentials stay uncommitted.');
  }
  const parsed = parse(readFileSync(path, 'utf8'));
  for (const [key, value] of Object.entries(parsed)) {
    const trimmed = value.trim();
    if (!trimmed) continue;
    if (!process.env[key]?.trim()) process.env[key] = trimmed;
  }
}
