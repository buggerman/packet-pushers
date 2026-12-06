// Daily Vercel cron: one tiny read so the free Supabase project never pauses for inactivity.
const { createClient } = require('@supabase/supabase-js');
const supabase = createClient(process.env.SUPABASE_URL, process.env.SUPABASE_ANON_KEY);

module.exports = async function handler(req, res) {
  const { error } = await supabase.from('leaderboard').select('id').limit(1);
  res.status(error ? 500 : 200).json({ ok: !error, at: new Date().toISOString() });
};
