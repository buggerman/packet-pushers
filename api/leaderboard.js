// Packet Pushers Global Leaderboard API
// Vercel serverless function for managing global scores

const { createClient } = require('@supabase/supabase-js');

// Initialize Supabase client
const supabaseUrl = process.env.SUPABASE_URL;
const supabaseKey = process.env.SUPABASE_ANON_KEY;
const supabase = createClient(supabaseUrl, supabaseKey);

// Anti-cheat validation functions
function validateScore(gameData) {
  const { score, day, gameLength, startTime, endTime, playerStats } = gameData || {};
  // Beermat 2.x rules (packet-pushers rules.js): lengths 15/30/60/90, score = cash + bank - debt, money capped at $999,999,999.
  if (![15, 30, 60, 90].includes(gameLength)) return { valid: false, reason: 'Invalid game length' };
  if (!Number.isInteger(day) || day < 1 || day > gameLength + 1) return { valid: false, reason: 'Invalid day' };
  const seconds = (endTime - startTime) / 1000;
  if (!(seconds >= gameLength * 4)) return { valid: false, reason: 'Game completed too quickly' };
  const { cash, bank, debt } = playerStats || {};
  if (![cash, bank, debt, score].every(Number.isFinite)) return { valid: false, reason: 'Missing stats' };
  if (cash < 0 || bank < 0 || debt < 0 || cash > 999999999 || bank > 999999999 || debt > 1000000000) return { valid: false, reason: 'Stats outside game limits' };
  if (Math.abs(cash + bank - debt - score) > 1) return { valid: false, reason: "Score doesn't match cash + bank - debt" };
  return { valid: true };
}

function calculateScoreHash(gameData) {
  // Create a hash of critical game data for verification
  const crypto = require('crypto');
  const criticalData = {
    score: gameData.score,
    day: gameData.day,
    startTime: gameData.startTime,
    endTime: gameData.endTime,
    playerStats: gameData.playerStats
  };
  
  return crypto.createHash('sha256')
    .update(JSON.stringify(criticalData))
    .digest('hex')
    .substring(0, 16); // Use first 16 chars for brevity
}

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
  const { playerName, gameData } = req.body || {};
  if (!playerName || !gameData) {
    return res.status(400).json({ error: 'Missing required fields: playerName, gameData' });
  }
  
  // Validate player name
  if (playerName.length > 50 || playerName.length < 1) {
    return res.status(400).json({ 
      error: 'Player name must be between 1 and 50 characters' 
    });
  }
  
  // Run anti-cheat validation
  const validation = validateScore(gameData);
  if (!validation.valid) {
    return res.status(400).json({ 
      error: 'Score validation failed',
      reason: validation.reason
    });
  }
  
  // Verify hash matches
  const serverHash = calculateScoreHash(gameData);   // stored for auditing; a client-sent hash proves nothing, so none is required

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
  
  // Insert score into database
  const scoreData = {
    player_name: playerName,
    score: gameData.score,
    day: gameData.day,
    game_length: gameData.gameLength,
    net_worth: gameData.playerStats.cash + gameData.playerStats.bank - gameData.playerStats.debt,
    game_duration_minutes: Math.round((gameData.endTime - gameData.startTime) / (1000 * 60)),
    verification_hash: serverHash,
    game_version: gameData.version || '2.5.1',
    user_agent: req.headers['user-agent']?.substring(0, 200) || 'Unknown'
  };
  
  const { data, error } = await supabase
    .from('leaderboard')
    .insert([scoreData])
    .select()
    .single();
  
  if (error) {
    console.error('Database insert error:', error);
    return res.status(500).json({ error: 'Failed to save score' });
  }
  
  // Return success with ranking info
  const { count } = await supabase
    .from('leaderboard')
    .select('*', { count: 'exact' })
    .gt('score', gameData.score);
  
  const ranking = (count || 0) + 1;
  
  res.json({
    success: true,
    message: 'Score submitted successfully!',
    ranking: ranking,
    score: gameData.score,
    player: playerName,
    timestamp: new Date().toISOString()
  });
}