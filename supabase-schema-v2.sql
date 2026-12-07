-- Leaderboard for the Beermat 2.x rules: one board per game length (15/30/60/90 days).
-- Scores are cash + bank - debt; money is capped at $999,999,999 in the game, so BIGINT is ample.
CREATE TABLE IF NOT EXISTS leaderboard (
    id BIGSERIAL PRIMARY KEY,
    player_name VARCHAR(50) NOT NULL,
    score BIGINT NOT NULL,
    day INTEGER NOT NULL CHECK (day BETWEEN 1 AND 90),
    game_length INTEGER NOT NULL DEFAULT 30 CHECK (game_length IN (15, 30, 60, 90)),
    net_worth BIGINT NOT NULL,
    game_duration_minutes INTEGER,
    verification_hash TEXT,
    game_version TEXT,
    user_agent TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS leaderboard_length_score ON leaderboard (game_length, score DESC);
CREATE INDEX IF NOT EXISTS leaderboard_created ON leaderboard (created_at DESC);

-- The API (anon key) reads the boards and inserts validated scores; nothing else.
ALTER TABLE leaderboard ENABLE ROW LEVEL SECURITY;
DO $$
BEGIN
    IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE tablename = 'leaderboard' AND policyname = 'Leaderboard readable') THEN
        CREATE POLICY "Leaderboard readable" ON leaderboard FOR SELECT USING (true);
    END IF;
    IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE tablename = 'leaderboard' AND policyname = 'Leaderboard insertable') THEN
        CREATE POLICY "Leaderboard insertable" ON leaderboard FOR INSERT WITH CHECK (true);
    END IF;
END $$;

-- Replay-verified submissions: one row per issued game seed.
ALTER TABLE leaderboard ADD COLUMN IF NOT EXISTS seed BIGINT UNIQUE;
