// Hands out a signed game seed; the leaderboard replays the submitted log against it.
const crypto = require('crypto');

module.exports = function handler(req, res) {
  const seed = crypto.randomBytes(4).readUInt32BE(0), t = Date.now();
  const sig = crypto.createHmac('sha256', process.env.LB_SECRET).update(seed + '.' + t).digest('hex');
  res.json({ seed, t, sig });
};
