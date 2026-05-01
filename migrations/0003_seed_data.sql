-- ============================================================
-- SEED DATA
-- ============================================================

-- ─────────────────────────────────────────────
-- SAMPLE USERS
-- ─────────────────────────────────────────────
INSERT OR IGNORE INTO users (id, username, email, xp, level, streak, coins, language) VALUES
  ('u1', 'demo_user', 'demo@studyen.app', 450, 3, 7, 230, 'en'),
  ('u2', 'learner_vi', 'vi@studyen.app',  120, 1, 2, 50, 'vi');

-- Game state for demo_user
INSERT OR IGNORE INTO game_state (user_id, pet, avatar, world, mystery_box) VALUES
(
  'u1',
  '{"type":"cat","name":"Mochi","level":2,"xp":80,"mood":"happy","hunger":75,"energy":90,"lastFed":"2026-01-01T08:00:00Z","accessories":[]}',
  '{"skinColor":"#FDBCB4","hairStyle":"short","outfit":"casual","unlockedOutfits":["casual","sporty"],"unlockedAccessories":[]}',
  '{"currentWorld":"forest","unlockedWorlds":["forest","beach"],"worldProgress":{"forest":60,"beach":10,"space":0}}',
  '{"lastOpened":"2026-01-01","stickers":["🌟","🎉","🦋"],"totalOpened":3}'
);

-- ─────────────────────────────────────────────
-- VOCABULARY (25 words)
-- ─────────────────────────────────────────────
INSERT OR IGNORE INTO vocabulary (id, word, meaning, example, phonetic, emoji, category, difficulty) VALUES
  ('v01', 'Eloquent',       'Fluent and persuasive in speech',               'She gave an eloquent speech at the conference.',          '/ˈɛlə.kwənt/',    '🎤', 'communication', 2),
  ('v02', 'Perseverance',   'Continued effort despite difficulty',           'His perseverance paid off after years of hard work.',     '/ˌpɜːsɪˈvɪərəns/', '💪', 'character',     2),
  ('v03', 'Ubiquitous',     'Present everywhere at the same time',           'Smartphones have become ubiquitous in modern life.',      '/juːˈbɪkwɪtəs/',   '📱', 'general',       3),
  ('v04', 'Pragmatic',      'Dealing with things sensibly and practically',  'She took a pragmatic approach to solve the problem.',     '/præɡˈmætɪk/',     '🔧', 'character',     2),
  ('v05', 'Ambiguous',      'Having more than one possible meaning',         'The instructions were ambiguous and hard to follow.',     '/æmˈbɪɡjuəs/',     '❓', 'communication', 2),
  ('v06', 'Resilient',      'Able to recover quickly from difficulties',     'Children are remarkably resilient after setbacks.',       '/rɪˈzɪliənt/',     '🌱', 'character',     2),
  ('v07', 'Inevitable',     'Certain to happen; unavoidable',                'Change is inevitable in a growing organization.',         '/ɪnˈɛvɪtəbl/',     '⚡', 'general',       2),
  ('v08', 'Comprehensive',  'Complete, including all elements',              'The report provides a comprehensive overview.',           '/ˌkɒmprɪˈhɛnsɪv/', '📋', 'academic',      3),
  ('v09', 'Enthusiasm',     'Intense enjoyment or interest',                 'She approached every task with great enthusiasm.',        '/ɪnˈθjuːziæzəm/',  '🔥', 'emotion',       1),
  ('v10', 'Gratitude',      'Feeling thankful; appreciation',                'He expressed his gratitude for their support.',           '/ˈɡrætɪtjuːd/',    '🙏', 'emotion',       1),
  ('v11', 'Meticulous',     'Careful and precise, giving great attention',   'She was meticulous in checking every detail.',            '/mɪˈtɪkjʊləs/',    '🔍', 'character',     3),
  ('v12', 'Versatile',      'Able to adapt to many different functions',     'He is a versatile musician who plays many instruments.', '/ˈvɜːsətaɪl/',     '🎸', 'character',     2),
  ('v13', 'Diligent',       'Having or showing care in one''s work',         'The diligent student reviewed her notes every day.',      '/ˈdɪlɪdʒənt/',     '📚', 'character',     1),
  ('v14', 'Collaborate',    'Work jointly on an activity',                   'The two teams collaborated to complete the project.',     '/kəˈlæbəreɪt/',    '🤝', 'work',          1),
  ('v15', 'Innovative',     'Introducing new ideas or methods',              'The startup is known for its innovative solutions.',      '/ˈɪnəveɪtɪv/',     '💡', 'work',          2),
  ('v16', 'Empathy',        'Understanding another person''s feelings',      'Good leaders show empathy toward their team.',            '/ˈɛmpəθi/',        '❤️', 'emotion',       1),
  ('v17', 'Articulate',     'Having or showing the ability to speak clearly','He was very articulate when explaining the concept.',     '/ɑːˈtɪkjʊlət/',    '💬', 'communication', 2),
  ('v18', 'Proactive',      'Taking action by causing change, not reacting', 'Be proactive about your career development.',             '/prəʊˈæktɪv/',     '🚀', 'work',          2),
  ('v19', 'Benchmark',      'A standard or point of reference',              'This project sets a new benchmark for the industry.',     '/ˈbɛntʃmɑːk/',     '📊', 'business',      2),
  ('v20', 'Conundrum',      'A confusing and difficult problem',             'The data presented a real conundrum for scientists.',     '/kəˈnʌndrəm/',     '🧩', 'general',       3),
  ('v21', 'Leverage',       'Use something to maximum advantage',            'We need to leverage our existing relationships.',         '/ˈlɛvərɪdʒ/',      '⚖️', 'business',      2),
  ('v22', 'Tenacious',      'Holding firmly to a position; persistent',      'She was tenacious in pursuing her goals.',                '/tɪˈneɪʃəs/',      '🦁', 'character',     3),
  ('v23', 'Candid',         'Truthful and straightforward',                  'Please give me your candid opinion.',                     '/ˈkændɪd/',        '🎯', 'communication', 1),
  ('v24', 'Succinct',       'Briefly and clearly expressed',                 'Keep your email succinct and to the point.',              '/səkˈsɪŋkt/',      '✂️', 'communication', 2),
  ('v25', 'Acumen',         'Ability to make good judgments quickly',        'She has great business acumen and financial sense.',      '/ˈækjʊmən/',       '🧠', 'business',      3);

-- ─────────────────────────────────────────────
-- SAMPLE QUIZZES
-- ─────────────────────────────────────────────
INSERT OR IGNORE INTO quizzes (id, title, type, question, answer, options, hint, vocab_id, difficulty) VALUES
  ('q01', 'Eloquent Fill-Blank', 'fill-blank',       'She gave an _____ speech that moved the entire audience.',     'eloquent',  NULL,                                                        'starts with E', 'v01', 1),
  ('q02', 'Ubiquitous Translate','translate',         'Translate to English: "hiện diện ở khắp mọi nơi"',            'ubiquitous', NULL,                                                       NULL,            'v03', 2),
  ('q03', 'Pragmatic Choice',    'multiple-choice',   'What does PRAGMATIC mean?',                                    'Dealing with things sensibly', '["Dealing with things sensibly","Being artistic","Feeling emotional","Acting randomly"]', NULL, 'v04', 1),
  ('q04', 'Resilient Rearrange', 'rearrange',         'Rearrange: quickly / from / Able / recover / to / difficulties','Able to recover quickly from difficulties', NULL,                    NULL,            'v06', 2),
  ('q05', 'Meticulous Choice',   'multiple-choice',   'Which word means "giving great attention to detail"?',         'meticulous', '["meticulous","tenacious","candid","leverage"]',            NULL,            'v11', 2);

-- ─────────────────────────────────────────────
-- REWARDS
-- ─────────────────────────────────────────────
INSERT OR IGNORE INTO rewards (id, name, description, icon, type, value, required_xp, required_level) VALUES
  ('r01', 'First Word',      'Learn your first vocabulary word',       '📖', 'badge',    0,    10,  1),
  ('r02', 'Word Collector',  'Learn 10 vocabulary words',              '📚', 'badge',    0,   100,  1),
  ('r03', 'Vocabulary Pro',  'Learn 50 vocabulary words',              '🏆', 'badge',    50,  500,  3),
  ('r04', 'Quiz Starter',    'Complete your first quiz',               '✏️', 'badge',    0,    20,  1),
  ('r05', 'Quiz Champion',   'Complete 10 quizzes',                    '🎯', 'badge',    0,   200,  2),
  ('r06', '7-Day Streak',    'Maintain a 7-day learning streak',       '🔥', 'badge',    100, 150,  2),
  ('r07', '30-Day Streak',   'Maintain a 30-day learning streak',      '⚡', 'badge',    500, 600,  4),
  ('r08', 'Level 5 Badge',   'Reach level 5',                          '⭐', 'badge',    0,   500,  5),
  ('r09', 'Coin Bonus',      'Starter coin pack for new learners',     '🪙', 'coins',    50,    0,  1),
  ('r10', 'XP Boost',        'Double XP for your next 5 activities',   '⚡', 'xp_boost', 0,  300,  3),
  ('r11', 'Dragon Egg',      'Unlock the Dragon pet type',             '🐉', 'item',     0,   800,  5),
  ('r12', 'Space World',     'Unlock the Space world',                 '🚀', 'item',     0,  1000,  6);

-- ─────────────────────────────────────────────
-- SAMPLE USER VOCABULARY PROGRESS
-- ─────────────────────────────────────────────
INSERT OR IGNORE INTO user_vocabulary (id, user_id, vocab_id, status, times_seen, learned_at) VALUES
  ('uv01', 'u1', 'v01', 'known',    3, datetime('now', '-5 days')),
  ('uv02', 'u1', 'v02', 'known',    2, datetime('now', '-4 days')),
  ('uv03', 'u1', 'v03', 'learning', 1, NULL),
  ('uv04', 'u1', 'v04', 'known',    4, datetime('now', '-3 days')),
  ('uv05', 'u1', 'v05', 'unknown',  1, NULL),
  ('uv06', 'u1', 'v09', 'known',    2, datetime('now', '-2 days')),
  ('uv07', 'u1', 'v10', 'known',    3, datetime('now', '-1 days'));

-- ─────────────────────────────────────────────
-- SAMPLE QUIZ ATTEMPTS
-- ─────────────────────────────────────────────
INSERT OR IGNORE INTO quiz_attempts (id, user_id, quiz_id, score, max_score, time_spent, completed_at) VALUES
  ('qa01', 'u1', 'q01', 90,  100, 45, datetime('now', '-3 days')),
  ('qa02', 'u1', 'q03', 100, 100, 20, datetime('now', '-2 days')),
  ('qa03', 'u1', 'q05', 80,  100, 35, datetime('now', '-1 days'));

-- ─────────────────────────────────────────────
-- SAMPLE USER REWARDS
-- ─────────────────────────────────────────────
INSERT OR IGNORE INTO user_rewards (id, user_id, reward_id, claimed_at) VALUES
  ('ur01', 'u1', 'r01', datetime('now', '-5 days')),
  ('ur02', 'u1', 'r04', datetime('now', '-3 days')),
  ('ur03', 'u1', 'r09', datetime('now', '-5 days'));

-- ─────────────────────────────────────────────
-- SAMPLE PLM DATA (for demo_user)
-- ─────────────────────────────────────────────
INSERT OR IGNORE INTO tasks (id, user_id, title, description, priority, status, due_date) VALUES
  ('t01', 'u1', 'Review quarterly goals',      'Go over Q2 targets and adjust',  'high',   'in-progress', date('now', '+2 days')),
  ('t02', 'u1', 'Buy groceries',               NULL,                              'low',    'todo',        date('now', '+1 day')),
  ('t03', 'u1', 'Study 10 new vocab words',    'Daily study goal',                'medium', 'todo',        date('now'));

INSERT OR IGNORE INTO habits (id, user_id, name, icon, color, streak) VALUES
  ('h01', 'u1', 'Morning Workout', '🏃', '#ef4444', 7),
  ('h02', 'u1', 'Study English',   '📖', '#3b82f6', 5),
  ('h03', 'u1', 'Read 30 mins',    '📚', '#10b981', 3),
  ('h04', 'u1', 'Drink 8 glasses', '💧', '#06b6d4', 2);

INSERT OR IGNORE INTO habit_completions (id, habit_id, user_id, date) VALUES
  ('hc01', 'h01', 'u1', date('now')),
  ('hc02', 'h01', 'u1', date('now', '-1 days')),
  ('hc03', 'h02', 'u1', date('now')),
  ('hc04', 'h02', 'u1', date('now', '-1 days')),
  ('hc05', 'h03', 'u1', date('now'));

INSERT OR IGNORE INTO mood_entries (id, user_id, mood, note, date) VALUES
  ('m01', 'u1', 'amazing', 'Great progress today!', date('now')),
  ('m02', 'u1', 'good',    'Productive morning',    date('now', '-1 days')),
  ('m03', 'u1', 'neutral', NULL,                    date('now', '-2 days')),
  ('m04', 'u1', 'good',    'Had a nice walk',       date('now', '-3 days')),
  ('m05', 'u1', 'bad',     'Stressful meeting',     date('now', '-4 days')),
  ('m06', 'u1', 'good',    NULL,                    date('now', '-5 days')),
  ('m07', 'u1', 'amazing', 'Weekend vibes!',        date('now', '-6 days'));

INSERT OR IGNORE INTO journal_entries (id, user_id, date, content, summary) VALUES
  ('j01', 'u1', date('now'), 'Today was a productive day. I studied 5 new vocabulary words and completed two quizzes. Feeling confident about my English progress!', 'Productive day with vocab study and quizzes completed.');

INSERT OR IGNORE INTO expenses (id, user_id, amount, note, category, date) VALUES
  ('e01', 'u1', 5.00,  'Morning coffee',     'food',          date('now')),
  ('e02', 'u1', 12.00, 'Uber ride to work',  'transport',     date('now')),
  ('e03', 'u1', 25.00, 'Team lunch',         'food',          date('now', '-1 days')),
  ('e04', 'u1', 15.00, 'Netflix subscription','entertainment', date('now', '-2 days')),
  ('e05', 'u1', 50.00, 'Gym membership',     'health',        date('now', '-3 days'));

INSERT OR IGNORE INTO contacts (id, user_id, name, email, phone, company, tags) VALUES
  ('c01', 'u1', 'Alex Chen',    'alex@techcorp.com',  '+1-555-0101', 'TechCorp',         '["colleague","tech"]'),
  ('c02', 'u1', 'Sarah Kim',    'sarah@design.io',    '+1-555-0102', 'Design Studio',    '["friend","designer"]'),
  ('c03', 'u1', 'Marcus Johnson','marcus@ventures.vc','+1-555-0103', 'Venture Capital',  '["investor","mentor"]');

-- ─────────────────────────────────────────────
-- SAMPLE ACTIVITY LOG
-- ─────────────────────────────────────────────
INSERT OR IGNORE INTO activity_log (id, user_id, type, ref_id, meta, xp_earned, created_at) VALUES
  ('al01', 'u1', 'word_learned',   'v01', '{"word":"Eloquent"}',       10, datetime('now', '-5 days')),
  ('al02', 'u1', 'word_learned',   'v02', '{"word":"Perseverance"}',   10, datetime('now', '-4 days')),
  ('al03', 'u1', 'quiz_taken',     'q01', '{"score":90,"max":100}',    20, datetime('now', '-3 days')),
  ('al04', 'u1', 'reward_claimed', 'r01', '{"name":"First Word"}',      0, datetime('now', '-5 days')),
  ('al05', 'u1', 'reward_claimed', 'r04', '{"name":"Quiz Starter"}',    0, datetime('now', '-3 days')),
  ('al06', 'u1', 'quiz_taken',     'q03', '{"score":100,"max":100}',   20, datetime('now', '-2 days')),
  ('al07', 'u1', 'word_learned',   'v04', '{"word":"Pragmatic"}',      10, datetime('now', '-3 days')),
  ('al08', 'u1', 'mood_logged',    'm01', '{"mood":"amazing"}',          5, datetime('now')),
  ('al09', 'u1', 'task_done',      't01', '{"title":"Review quarterly goals"}', 5, datetime('now', '-1 days')),
  ('al10', 'u1', 'habit_done',     'h01', '{"name":"Morning Workout"}',  5, datetime('now'));
