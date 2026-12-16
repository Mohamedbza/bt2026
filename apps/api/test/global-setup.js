const { execSync } = require('node:child_process');
const path = require('node:path');

module.exports = async () => {
  require('./env.js');
  const url = new URL(process.env.DATABASE_URL);
  const db = url.pathname.slice(1);
  const admin = new URL(url); admin.pathname = '/postgres';
  const { Client } = require(require.resolve('pg', { paths: [__dirname] }));
  const c = new Client({ connectionString: admin.toString() });
  await c.connect();
  await c.query(`DROP DATABASE IF EXISTS "${db}" WITH (FORCE)`);
  await c.query(`CREATE DATABASE "${db}"`);
  await c.end();
  execSync('npx prisma migrate deploy', { cwd: path.join(__dirname, '..'), env: process.env, stdio: 'ignore' });
};
