-- Add language support to vocabulary table
ALTER TABLE vocabulary ADD COLUMN language TEXT NOT NULL DEFAULT 'en';

-- Add target_languages to users table (comma-separated: 'en', 'zh', 'en,zh')
ALTER TABLE users ADD COLUMN target_languages TEXT NOT NULL DEFAULT 'en';
