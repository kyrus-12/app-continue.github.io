const express = require('express');
const { Pool } = require('pg');
const cors = require('cors');

const app = express();
app.use(cors());
app.use(express.json());

const pool = new Pool({
  connectionString: process.env.DATABASE_URL, // 🔴 set as Environment Variable on Render
  ssl: { rejectUnauthorized: false }
});

const DEFAULT_TOPICS = ['science', 'math', 'english']; // 🔴 keep in sync with your TOPICS array's ids

async function init(){
  // enrollment status (per-topic open/closed)
  await pool.query(`CREATE TABLE IF NOT EXISTS enrollment_status (id TEXT PRIMARY KEY, open BOOLEAN NOT NULL DEFAULT true)`);
  for (const id of DEFAULT_TOPICS){
    await pool.query(`INSERT INTO enrollment_status (id, open) VALUES ($1, true) ON CONFLICT (id) DO NOTHING`, [id]);
  }

  // section unlocks (descriptor / skill, global)
  await pool.query(`CREATE TABLE IF NOT EXISTS section_unlocks (section TEXT PRIMARY KEY, unlocked BOOLEAN NOT NULL DEFAULT false)`);
  await pool.query(`INSERT INTO section_unlocks (section, unlocked) VALUES ('descriptor', false) ON CONFLICT (section) DO NOTHING`);
  await pool.query(`INSERT INTO section_unlocks (section, unlocked) VALUES ('skill', false) ON CONFLICT (section) DO NOTHING`);
}
init();

// ---- enrollment status routes ----
app.get('/api/enrollment-status', async (req, res) => {
  const result = await pool.query(`SELECT id, open FROM enrollment_status`);
  res.json(result.rows);
});

app.post('/api/enrollment-status', async (req, res) => {
  const adminKey = req.header('x-admin-key');
  if (adminKey !== process.env.ADMIN_SECRET) return res.status(401).json({ error: 'unauthorized' });

  const { id, open } = req.body;
  await pool.query(`UPDATE enrollment_status SET open = $1 WHERE id = $2`, [open, id]);
  res.json({ id, open });
});

// ---- section unlock routes ----
app.get('/api/section-unlocks', async (req, res) => {
  const result = await pool.query(`SELECT section, unlocked FROM section_unlocks`);
  res.json(result.rows);
});

app.post('/api/section-unlocks', async (req, res) => {
  const adminKey = req.header('x-admin-key');
  if (adminKey !== process.env.ADMIN_SECRET) return res.status(401).json({ error: 'unauthorized' });

  const { section, unlocked } = req.body;
  await pool.query(`UPDATE section_unlocks SET unlocked = $1 WHERE section = $2`, [unlocked, section]);
  res.json({ section, unlocked });
});

app.listen(process.env.PORT || 3000);
