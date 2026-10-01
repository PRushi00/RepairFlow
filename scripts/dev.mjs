import { spawn, spawnSync } from 'child_process';
import path from 'path';
import fs from 'fs';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const rootDir = path.resolve(__dirname, '..');

const binDir = path.resolve(rootDir, 'node_modules', '@embedded-postgres', 'windows-x64', 'native', 'bin');
const postgresExe = path.join(binDir, 'postgres.exe');
const pgCtlExe = path.join(binDir, 'pg_ctl.exe');
const dataDir = path.resolve(rootDir, '.db_data');

console.log('[DEV] Checking PostgreSQL status...');
const statusRes = spawnSync(pgCtlExe, ['status', '-D', dataDir], {
  stdio: 'pipe',
  env: { ...process.env, PATH: `${binDir};${process.env.PATH}` }
});

if (statusRes.status !== 0) {
  console.log('[DEV] Starting PostgreSQL daemon on port 5432...');
  spawn(postgresExe, ['-D', dataDir, '-p', '5432'], {
    detached: true,
    stdio: 'ignore',
    env: { ...process.env, PATH: `${binDir};${process.env.PATH}` }
  }).unref();

  // Wait a moment for server to listen
  const sleepBuffer = new Int32Array(new SharedArrayBuffer(4));
  Atomics.wait(sleepBuffer, 0, 0, 1500);
} else {
  console.log('[DEV] PostgreSQL daemon is already running.');
}

console.log('[DEV] Launching Next.js development server...');
const nextBin = path.resolve(rootDir, 'node_modules', 'next', 'dist', 'bin', 'next');
const child = spawn(process.execPath, [nextBin, 'dev'], {
  stdio: 'inherit',
  cwd: rootDir,
  env: process.env,
});

child.on('exit', (code) => {
  process.exit(code ?? 0);
});
