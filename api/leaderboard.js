// Packet Pushers Global Leaderboard API
// Vercel serverless function for managing global scores

const { createClient } = require('@supabase/supabase-js');

// Initialize Supabase client
const supabaseUrl = process.env.SUPABASE_URL;
const supabaseKey = process.env.SUPABASE_ANON_KEY;
const supabase = createClient(supabaseUrl, supabaseKey);

const crypto = require('crypto');
const PP = require('../rules.js');

module.exports = async function handler(req, res) {
  // Handle CORS preflight
  if (req.method === 'OPTIONS') {
    res.status(200).end();
    return;
  }

  try {
    switch (req.method) {
      case 'GET':
        return await getLeaderboard(req, res);
      case 'POST':
        return await submitScore(req, res);
      default:
        res.status(405).json({ error: 'Method not allowed' });
    }
  } catch (error) {
    console.error('API Error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
}

async function getLeaderboard(req, res) {
  const { limit = 100, timeframe = 'all', length = '30' } = req.query;
  
  let query = supabase
    .from('leaderboard')
    .select('player_name, score, day, game_length, created_at')
    .eq('game_length', [15, 30, 60, 90].includes(+length) ? +length : 30)
    .order('score', { ascending: false })
    .limit(Math.min(parseInt(limit) || 100, 100));
  
  // Add timeframe filtering
  if (timeframe === 'daily') {
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    query = query.gte('created_at', today.toISOString());
  } else if (timeframe === 'weekly') {
    const weekAgo = new Date();
    weekAgo.setDate(weekAgo.getDate() - 7);
    query = query.gte('created_at', weekAgo.toISOString());
  }
  
  const { data, error } = await query;
  
  if (error) {
    console.error('Database error:', error);
    return res.status(500).json({ error: 'Failed to fetch leaderboard' });
  }
  
  res.json({
    success: true,
    leaderboard: data,
    timestamp: new Date().toISOString()
  });
}

async function submitScore(req, res) {
  const { playerName, token, game, log, version } = req.body || {};
  if (typeof playerName !== 'string' || playerName.length < 1 || playerName.length > 50) {
    return res.status(400).json({ error: 'Player name must be between 1 and 50 characters' });
  }
  // The seed must be one we issued (signed, not stale) and the log must replay to a finished game.
  if (!token || !Number.isInteger(token.seed) || token.seed < 0 || token.seed > 0xFFFFFFFF || !Number.isInteger(token.t) || !game || !Array.isArray(log) || log.length > 20000 || JSON.stringify(req.body).length > 500000) {
    return res.status(400).json({ error: 'Invalid game' });
  }
  const want = crypto.createHmac('sha256', process.env.LB_SECRET).update(token.seed + '.' + token.t).digest();
  const got = Buffer.from(String(token.sig), 'hex');
  if (got.length !== want.length || !crypto.timingSafeEqual(got, want) || !(Date.now() - token.t < 7 * 24 * 3600 * 1000)) {
    return res.status(400).json({ error: 'Invalid game' });
  }
  let g;
  try { g = PP.replay({ seed: token.seed, name: game.name, days: game.days, city: game.city }, log); } catch (e) { g = null; }
  if (!g || !g.over) return res.status(400).json({ error: 'Invalid game' });
  const net = g.cash + g.bank - g.debt();

  const recentSubmission = await supabase
    .from('leaderboard')
    .select('created_at')
    .eq('player_name', playerName)
    .gte('created_at', new Date(Date.now() - 5 * 60 * 1000).toISOString()) // 5 minutes ago
    .limit(1);
  
  if (recentSubmission.data && recentSubmission.data.length) {
    return res.status(429).json({ 
      error: 'Rate limit exceeded',
      reason: 'Please wait 5 minutes between submissions'
    });
  }
  
  const scoreData = {
    player_name: playerName,
    score: net,
    day: g.day,
    game_length: g.maxDays,
    net_worth: net,
    game_duration_minutes: Math.round((Date.now() - token.t) / 60000),
    verification_hash: token.sig.substring(0, 16),
    seed: token.seed,
    game_version: String(version || '2.5.1').substring(0, 20),
    user_agent: req.headers['user-agent']?.substring(0, 200) || 'Unknown'
  };
  
  const { error } = await supabase.from('leaderboard').insert([scoreData]);
  
  if (error) {
    if (error.code === '23505') return res.status(409).json({ error: 'Score already submitted' });
    console.error('Database insert error:', error);
    return res.status(500).json({ error: 'Failed to save score' });
  }
  
  const { count } = await supabase
    .from('leaderboard')
    .select('*', { count: 'exact' })
    .eq('game_length', g.maxDays)
    .gt('score', net);
  
  res.json({
    success: true,
    message: 'Score submitted successfully!',
    ranking: (count || 0) + 1,
    score: net,
    player: playerName,
    timestamp: new Date().toISOString()
  });
}
