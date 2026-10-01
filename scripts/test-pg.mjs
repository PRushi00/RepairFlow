import { EmbeddedPostgres } from 'embedded-postgres';
import path from 'path';

async function test() {
  const dataDir = path.resolve(process.cwd(), '.db_test');
  console.log('Testing EmbeddedPostgres at:', dataDir);
  const pg = new EmbeddedPostgres({
    port: 5433,
    user: 'postgres',
    password: 'password',
    database: 'repairflow_test',
    dataDir: dataDir,
    persistent: true,
  });

  try {
    console.log('Initializing/starting pg...');
    await pg.start();
    console.log('Postgres started successfully on port 5433!');
    await pg.stop();
    console.log('Postgres stopped successfully!');
  } catch (err) {
    console.error('Error with embedded postgres:', err);
    process.exit(1);
  }
}

test();
