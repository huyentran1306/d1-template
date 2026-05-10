-- ============================================================
-- Add HSK level to vocabulary for Chinese word filtering
-- HSK 1 = beginner, HSK 2 = elementary, HSK 3 = intermediate, HSK 4+ = advanced
-- ============================================================

ALTER TABLE vocabulary ADD COLUMN hsk_level INTEGER;

-- Map existing Chinese vocabulary difficulty → HSK level
UPDATE vocabulary SET hsk_level = 1 WHERE language = 'zh' AND difficulty = 'beginner';
UPDATE vocabulary SET hsk_level = 2 WHERE language = 'zh' AND difficulty = 'elementary';
UPDATE vocabulary SET hsk_level = 3 WHERE language = 'zh' AND difficulty = 'intermediate';
UPDATE vocabulary SET hsk_level = 4 WHERE language = 'zh' AND difficulty = 'advanced';

-- Add hsk_level to users table to store their selected HSK level preference
ALTER TABLE users ADD COLUMN hsk_level INTEGER DEFAULT 1;
