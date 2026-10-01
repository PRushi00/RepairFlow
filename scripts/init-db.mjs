import pg from 'pg';
const { Client } = pg;

async function main() {
  const c = new Client({
    connectionString: 'postgresql://postgres@127.0.0.1:5432/postgres'
  });

  try {
    await c.connect();
    const res = await c.query("SELECT 1 FROM pg_database WHERE datname='repairflow'");
    if (res.rowCount === 0) {
      await c.query('CREATE DATABASE repairflow');
      console.log('[DB] Database "repairflow" created successfully!');
    } else {
      console.log('[DB] Database "repairflow" already exists.');
    }
  } catch (err) {
    console.error('[DB] Error checking/creating database:', err);
    process.exit(1);
  } finally {
    await c.end();
  }
}

main();
