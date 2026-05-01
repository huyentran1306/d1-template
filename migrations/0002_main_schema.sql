-- ============================================================
-- UNIFIED SCHEMA: study-en + personal-life-management
-- Both web and mobile apps share this schema via the same API
-- ============================================================

-- ─────────────────────────────────────────────
-- USERS (shared across all apps)
-- ─────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS users (
  id          TEXT PRIMARY KEY,          -- UUID
  username    TEXT NOT NULL UNIQUE,
  email       TEXT UNIQUE,
  avatar_url  TEXT,
  -- Study-en gamification
  xp          INTEGER NOT NULL DEFAULT 0,
  level       INTEGER NOT NULL DEFAULT 1, -- stored for perf, derived from xp
  streak      INTEGER NOT NULL DEFAULT 0,
  coins       INTEGER NOT NULL DEFAULT 0,
  -- App settings
  language    TEXT NOT NULL DEFAULT 'en', -- 'en' | 'vi'
  app_mode    TEXT NOT NULL DEFAULT 'adult', -- 'kid' | 'adult'
  -- Timestamps
  created_at  TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at  TEXT NOT NULL DEFAULT (datetime('now'))
);

-- ─────────────────────────────────────────────
-- VOCABULARY (global word bank)
-- ─────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS vocabulary (
  id          TEXT PRIMARY KEY,
  word        TEXT NOT NULL,
  meaning     TEXT NOT NULL,
  example     TEXT,
  phonetic    TEXT,
  emoji       TEXT,
  category    TEXT DEFAULT 'general',
  difficulty  INTEGER DEFAULT 1, -- 1=easy, 2=medium, 3=hard
  created_by  TEXT,              -- NULL = system word, user_id = custom word
  created_at  TEXT NOT NULL DEFAULT (datetime('now'))
);

-- ─────────────────────────────────────────────
-- USER VOCABULARY PROGRESS
-- ─────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS user_vocabulary (
  id          TEXT PRIMARY KEY,
  user_id     TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  vocab_id    TEXT NOT NULL REFERENCES vocabulary(id) ON DELETE CASCADE,
  status      TEXT NOT NULL DEFAULT 'new', -- 'new' | 'learning' | 'known' | 'unknown'
  times_seen  INTEGER NOT NULL DEFAULT 0,
  learned_at  TEXT,
  created_at  TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at  TEXT NOT NULL DEFAULT (datetime('now')),
  UNIQUE(user_id, vocab_id)
);

-- ─────────────────────────────────────────────
-- QUIZ TEMPLATES
-- ─────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS quizzes (
  id          TEXT PRIMARY KEY,
  title       TEXT NOT NULL,
  type        TEXT NOT NULL, -- 'fill-blank' | 'translate' | 'rearrange' | 'multiple-choice'
  question    TEXT NOT NULL,
  answer      TEXT NOT NULL,
  options     TEXT,          -- JSON array of strings
  hint        TEXT,
  vocab_id    TEXT REFERENCES vocabulary(id),
  difficulty  INTEGER DEFAULT 1,
  created_at  TEXT NOT NULL DEFAULT (datetime('now'))
);

-- ─────────────────────────────────────────────
-- QUIZ ATTEMPTS
-- ─────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS quiz_attempts (
  id          TEXT PRIMARY KEY,
  user_id     TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  quiz_id     TEXT REFERENCES quizzes(id),
  score       INTEGER NOT NULL DEFAULT 0,
  max_score   INTEGER NOT NULL DEFAULT 100,
  answers     TEXT,          -- JSON: {questionId: userAnswer}
  time_spent  INTEGER,       -- seconds
  completed_at TEXT NOT NULL DEFAULT (datetime('now'))
);

-- ─────────────────────────────────────────────
-- GAME STATE (pet, avatar, world — JSON blobs)
-- ─────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS game_state (
  user_id     TEXT PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
  pet         TEXT,          -- JSON: PetState
  avatar      TEXT,          -- JSON: AvatarState
  world       TEXT,          -- JSON: WorldState
  mystery_box TEXT,          -- JSON: MysteryBoxState
  updated_at  TEXT NOT NULL DEFAULT (datetime('now'))
);

-- ─────────────────────────────────────────────
-- REWARDS
-- ─────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS rewards (
  id            TEXT PRIMARY KEY,
  name          TEXT NOT NULL,
  description   TEXT,
  icon          TEXT,
  type          TEXT NOT NULL DEFAULT 'badge', -- 'badge' | 'item' | 'xp_boost' | 'coins'
  value         INTEGER DEFAULT 0,             -- coins or xp value
  required_xp   INTEGER DEFAULT 0,
  required_level INTEGER DEFAULT 1,
  is_active     BOOLEAN NOT NULL DEFAULT 1,
  created_at    TEXT NOT NULL DEFAULT (datetime('now'))
);

-- ─────────────────────────────────────────────
-- USER REWARDS
-- ─────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS user_rewards (
  id          TEXT PRIMARY KEY,
  user_id     TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  reward_id   TEXT NOT NULL REFERENCES rewards(id) ON DELETE CASCADE,
  claimed_at  TEXT NOT NULL DEFAULT (datetime('now')),
  UNIQUE(user_id, reward_id)
);

-- ─────────────────────────────────────────────
-- TASKS (personal-life-management)
-- ─────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS tasks (
  id           TEXT PRIMARY KEY,
  user_id      TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  title        TEXT NOT NULL,
  description  TEXT,
  priority     TEXT NOT NULL DEFAULT 'medium', -- 'low' | 'medium' | 'high'
  status       TEXT NOT NULL DEFAULT 'todo',   -- 'todo' | 'in-progress' | 'done'
  due_date     TEXT,
  completed_at TEXT,
  created_at   TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at   TEXT NOT NULL DEFAULT (datetime('now'))
);

-- ─────────────────────────────────────────────
-- HABITS
-- ─────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS habits (
  id          TEXT PRIMARY KEY,
  user_id     TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  name        TEXT NOT NULL,
  icon        TEXT NOT NULL DEFAULT '⭐',
  color       TEXT NOT NULL DEFAULT '#3b82f6',
  streak      INTEGER NOT NULL DEFAULT 0,
  created_at  TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at  TEXT NOT NULL DEFAULT (datetime('now'))
);

-- ─────────────────────────────────────────────
-- HABIT COMPLETIONS
-- ─────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS habit_completions (
  id          TEXT PRIMARY KEY,
  habit_id    TEXT NOT NULL REFERENCES habits(id) ON DELETE CASCADE,
  user_id     TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  date        TEXT NOT NULL, -- YYYY-MM-DD
  created_at  TEXT NOT NULL DEFAULT (datetime('now')),
  UNIQUE(habit_id, date)
);

-- ─────────────────────────────────────────────
-- MOOD ENTRIES
-- ─────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS mood_entries (
  id          TEXT PRIMARY KEY,
  user_id     TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  mood        TEXT NOT NULL, -- 'amazing' | 'good' | 'neutral' | 'bad' | 'stressed'
  note        TEXT,
  date        TEXT NOT NULL, -- YYYY-MM-DD
  created_at  TEXT NOT NULL DEFAULT (datetime('now'))
);

-- ─────────────────────────────────────────────
-- JOURNAL ENTRIES
-- ─────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS journal_entries (
  id          TEXT PRIMARY KEY,
  user_id     TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  date        TEXT NOT NULL, -- YYYY-MM-DD
  content     TEXT NOT NULL,
  summary     TEXT,
  created_at  TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at  TEXT NOT NULL DEFAULT (datetime('now'))
);

-- ─────────────────────────────────────────────
-- EXPENSES
-- ─────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS expenses (
  id          TEXT PRIMARY KEY,
  user_id     TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  amount      REAL NOT NULL,
  note        TEXT,
  category    TEXT NOT NULL DEFAULT 'other', -- 'food'|'transport'|'shopping'|'entertainment'|'health'|'bills'|'other'
  date        TEXT NOT NULL, -- YYYY-MM-DD
  created_at  TEXT NOT NULL DEFAULT (datetime('now'))
);

-- ─────────────────────────────────────────────
-- CONTACTS (CRM)
-- ─────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS contacts (
  id               TEXT PRIMARY KEY,
  user_id          TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  name             TEXT NOT NULL,
  email            TEXT,
  phone            TEXT,
  company          TEXT,
  avatar_url       TEXT,
  tags             TEXT DEFAULT '[]', -- JSON array
  last_contact_date TEXT,
  reminder_days    INTEGER DEFAULT 30,
  created_at       TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at       TEXT NOT NULL DEFAULT (datetime('now'))
);

-- ─────────────────────────────────────────────
-- CONTACT NOTES
-- ─────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS contact_notes (
  id          TEXT PRIMARY KEY,
  contact_id  TEXT NOT NULL REFERENCES contacts(id) ON DELETE CASCADE,
  user_id     TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  content     TEXT NOT NULL,
  created_at  TEXT NOT NULL DEFAULT (datetime('now'))
);

-- ─────────────────────────────────────────────
-- POMODORO SESSIONS
-- ─────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS pomodoro_sessions (
  id          TEXT PRIMARY KEY,
  user_id     TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  task_id     TEXT REFERENCES tasks(id) ON DELETE SET NULL,
  mode        TEXT NOT NULL DEFAULT 'focus', -- 'focus' | 'short-break' | 'long-break'
  duration    INTEGER NOT NULL DEFAULT 1500, -- seconds
  completed   BOOLEAN NOT NULL DEFAULT 0,
  date        TEXT NOT NULL, -- YYYY-MM-DD
  created_at  TEXT NOT NULL DEFAULT (datetime('now'))
);

-- ─────────────────────────────────────────────
-- ACTIVITY LOG (generic audit trail)
-- ─────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS activity_log (
  id          TEXT PRIMARY KEY,
  user_id     TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  type        TEXT NOT NULL, -- 'word_learned' | 'quiz_taken' | 'reward_claimed' | 'task_done' | 'habit_done' | 'mood_logged' | etc.
  ref_id      TEXT,          -- optional: vocab_id, quiz_id, reward_id, etc.
  meta        TEXT,          -- JSON: extra context
  xp_earned   INTEGER DEFAULT 0,
  created_at  TEXT NOT NULL DEFAULT (datetime('now'))
);

-- ─────────────────────────────────────────────
-- INDEXES
-- ─────────────────────────────────────────────
CREATE INDEX IF NOT EXISTS idx_user_vocab_user ON user_vocabulary(user_id);
CREATE INDEX IF NOT EXISTS idx_quiz_attempts_user ON quiz_attempts(user_id);
CREATE INDEX IF NOT EXISTS idx_tasks_user ON tasks(user_id);
CREATE INDEX IF NOT EXISTS idx_habits_user ON habits(user_id);
CREATE INDEX IF NOT EXISTS idx_habit_completions_habit ON habit_completions(habit_id);
CREATE INDEX IF NOT EXISTS idx_mood_user ON mood_entries(user_id);
CREATE INDEX IF NOT EXISTS idx_journal_user ON journal_entries(user_id);
CREATE INDEX IF NOT EXISTS idx_expenses_user ON expenses(user_id);
CREATE INDEX IF NOT EXISTS idx_contacts_user ON contacts(user_id);
CREATE INDEX IF NOT EXISTS idx_contact_notes_contact ON contact_notes(contact_id);
CREATE INDEX IF NOT EXISTS idx_pomodoro_user ON pomodoro_sessions(user_id);
CREATE INDEX IF NOT EXISTS idx_activity_user ON activity_log(user_id);
CREATE INDEX IF NOT EXISTS idx_activity_type ON activity_log(type);
