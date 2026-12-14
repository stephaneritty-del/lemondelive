// Shared quiz results for "Le monde en direct".
// Stores only counters in Upstash Redis (no personal data).
const KEY = 'quiz:v1';
const NQ = 12;
const OK = [2, 1, 0, 2, 0, 0, 1, 0, 2, 2, 2, 2]; // index of the correct option per question
const MAX_PER_IP_PER_DAY = 5;

const URL_ = process.env.KV_REST_API_URL || process.env.UPSTASH_REDIS_REST_URL;
const TOKEN = process.env.KV_REST_API_TOKEN || process.env.UPSTASH_REDIS_REST_TOKEN;

async function redis(commands) {
  const r = await fetch(URL_ + '/pipeline', {
    method: 'POST',
    headers: { Authorization: 'Bearer ' + TOKEN, 'Content-Type': 'application/json' },
    body: JSON.stringify(commands),
  });
  if (!r.ok) throw new Error('redis ' + r.status);
  return r.json();
}

async function readAgg() {
  const [res] = await redis([['HGETALL', KEY]]);
  const flat = res.result || [];
  const h = {};
  for (let i = 0; i < flat.length; i += 2) h[flat[i]] = Number(flat[i + 1]) || 0;
  const c = [];
  for (let q = 0; q < NQ; q++) c.push([0, 1, 2].map(j => h[`q${q}_${j}`] || 0));
  return { n: h.n || 0, sum: h.sum || 0, beat: h.beat || 0, c };
}

function readBody(req) {
  if (req.body && typeof req.body === 'object') return Promise.resolve(req.body);
  return new Promise((resolve, reject) => {
    let s = '';
    req.on('data', d => { s += d; if (s.length > 2000) reject(new Error('too big')); });
    req.on('end', () => { try { resolve(JSON.parse(s || '{}')); } catch (e) { reject(e); } });
    req.on('error', reject);
  });
}

module.exports = async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');
  if (!URL_ || !TOKEN) return res.status(503).json({ error: 'storage_not_configured' });
  try {
    if (req.method === 'GET') return res.status(200).json(await readAgg());
    if (req.method !== 'POST') return res.status(405).json({ error: 'method_not_allowed' });

    let body;
    try { body = typeof req.body === 'string' ? JSON.parse(req.body) : await readBody(req); }
    catch (e) { return res.status(400).json({ error: 'bad_json' }); }
    const a = body && body.a;
    if (!Array.isArray(a) || a.length !== NQ || !a.every(v => Number.isInteger(v) && v >= 0 && v <= 2))
      return res.status(400).json({ error: 'bad_answers' });

    const ip = String(req.headers['x-forwarded-for'] || '').split(',')[0].trim() || 'unknown';
    const day = new Date().toISOString().slice(0, 10);
    const rl = `rl:${day}:${ip}`;
    const [count] = await redis([['INCR', rl], ['EXPIRE', rl, '90000']]);
    if ((count.result || 0) > MAX_PER_IP_PER_DAY) return res.status(429).json({ error: 'too_many' });

    const score = a.reduce((s, v, i) => s + (v === OK[i] ? 1 : 0), 0);
    const cmds = [['HINCRBY', KEY, 'n', '1'], ['HINCRBY', KEY, 'sum', String(score)]];
    if (score > 4) cmds.push(['HINCRBY', KEY, 'beat', '1']);
    a.forEach((v, i) => cmds.push(['HINCRBY', KEY, `q${i}_${v}`, '1']));
    await redis(cmds);
    return res.status(200).json(await readAgg());
  } catch (e) {
    return res.status(500).json({ error: 'server_error' });
  }
};
