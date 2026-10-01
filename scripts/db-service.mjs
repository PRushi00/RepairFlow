import { spawn, spawnSync } from 'child_process';
import path from 'path';
import fs from 'fs';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const rootDir = path.resolve(__dirname, '..');

const binDir = path.resolve(rootDir, 'node_modules', '@embedded-postgres', 'windows-x64', 'native', 'bin');
const initdbExe = path.join(binDir, 'initdb.exe');
const pgCtlExe = path.join(binDir, 'pg_ctl.exe');
const postgresExe = path.join(binDir, 'postgres.exe');
const dataDir = path.resolve(rootDir, '.db_data');

export function initDatabase() {
  if (!fs.existsSync(dataDir)) {
    console.log(`[DB] Initializing PostgreSQL data cluster at ${dataDir}...`);
    fs.mkdirSync(dataDir, { recursive: true });
    const res = spawnSync(initdbExe, [
      '-D', dataDir,
      '-U', 'postgres',
      '-A', 'trust',
      '--encoding=UTF8',
      '--locale=C'
    ], { stdio: 'inherit', env: { ...process.env, PATH: `${binDir};${process.env.PATH}` } });

    if (res.status !== 0) {
      throw new Error(`initdb failed with exit code ${res.status}`);
    }
    console.log(`[DB] PostgreSQL cluster initialized.`);
  } else {
    console.log(`[DB] Data directory already exists at ${dataDir}`);
  }
}

export function startDatabase(port = 5432) {
  initDatabase();
  console.log(`[DB] Starting PostgreSQL on port ${port}...`);
  // Check if postmaster.pid exists and is alive
  const pidFile = path.join(dataDir, 'postmaster.pid');
  if (fs.existsSync(pidFile)) {
    console.log(`[DB] Found existing postmaster.pid, checking status...`);
    const statusRes = spawnSync(pgCtlExe, ['status', '-D', dataDir], {
      stdio: 'pipe',
      env: { ...process.env, PATH: `${binDir};${process.env.PATH}` }
    });
    if (statusRes.status === 0) {
      console.log(`[DB] PostgreSQL is already running.`);
      return;
    } else {
      console.log(`[DB] Stale postmaster.pid found, removing...`);
      try { fs.unlinkSync(pidFile); } catch (e) {}
    }
  }

  const logFile = path.resolve(rootDir, '.db.log');
  const out = fs.openSync(logFile, 'a');
  const err = fs.openSync(logFile, 'a');
  const subprocess = spawn(postgresExe, ['-D', dataDir, '-p', String(port)], {
    detached: true,
    stdio: ['ignore', out, err],
    env: { ...process.env, PATH: `${binDir};${process.env.PATH}` }
  });
  subprocess.unref();

  // Wait up to 5 seconds for postmaster.pid
  let ready = false;
  for (let i = 0; i < 20; i++) {
    const statusRes = spawnSync(pgCtlExe, ['status', '-D', dataDir], {
      stdio: 'pipe',
      env: { ...process.env, PATH: `${binDir};${process.env.PATH}` }
    });
    if (statusRes.status === 0) {
      ready = true;
      break;
    }
    const sleepBuffer = new Int32Array(new SharedArrayBuffer(4));
    Atomics.wait(sleepBuffer, 0, 0, 250);
  }

  if (!ready) {
    throw new Error(`PostgreSQL failed to stay running. Check .db.log`);
  }
  console.log(`[DB] PostgreSQL started successfully in detached mode on port ${port}!`);
}

export function stopDatabase() {
  console.log(`[DB] Stopping PostgreSQL...`);
  const res = spawnSync(pgCtlExe, [
    'stop',
    '-D', dataDir,
    '-m', 'fast'
  ], {
    stdio: 'inherit',
    env: { ...process.env, PATH: `${binDir};${process.env.PATH}` }
  });
  console.log(`[DB] PostgreSQL stopped with exit code: ${res.status}`);
}

export function statusDatabase() {
  const res = spawnSync(pgCtlExe, ['status', '-D', dataDir], {
    stdio: 'inherit',
    env: { ...process.env, PATH: `${binDir};${process.env.PATH}` }
  });
  return res.status;
}

const command = process.argv[2];
if (command === 'init') {
  initDatabase();
} else if (command === 'start') {
  startDatabase(process.env.DB_PORT ? parseInt(process.env.DB_PORT, 10) : 5432);
} else if (command === 'stop') {
  stopDatabase();
} else if (command === 'status') {
  statusDatabase();
}
