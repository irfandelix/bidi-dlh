const { Client } = require('pg');
const client = new Client({
  host: 'aws-1-ap-southeast-1.pooler.supabase.com',
  port: 6543,
  database: 'postgres',
  user: 'postgres.zorjwjatbfxzmalpemqa',
  password: 'Delix@DBDLH1',
  ssl: { rejectUnauthorized: false }
});
async function run() {
  await client.connect();
  try {
    const res = await client.query("SELECT * FROM public.pengawasan_lapangans ORDER BY id DESC LIMIT 5");
    console.log(res.rows);
  } catch (err) {
    console.error('Error:', err);
  }
  await client.end();
}
run();
