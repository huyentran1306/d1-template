// ============================================================
// Unified Backend Worker — study-en + personal-life-management
// Cloudflare Worker + D1 Database
// ============================================================

// ─────────────────────────────────────────────
// TYPES
// ─────────────────────────────────────────────
interface Env {
  DB: D1Database;
  GOOGLE_CLIENT_ID: string;
  GOOGLE_CLIENT_SECRET: string;
  APP_URL: string; // e.g. https://plm.trann46698.workers.dev or http://localhost:3000
}

type JsonValue = string | number | boolean | null | JsonValue[] | { [key: string]: JsonValue };

// ─────────────────────────────────────────────
// HELPERS
// ─────────────────────────────────────────────
const CORS_HEADERS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET, POST, PUT, DELETE, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type, Authorization',
};

// eslint-disable-next-line @typescript-eslint/no-explicit-any
function json(data: any, status = 200): Response {
  return new Response(JSON.stringify(data), {
    status,
    headers: { 'Content-Type': 'application/json', ...CORS_HEADERS },
  });
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
function ok(data: any = null): Response {
  return json({ success: true, data });
}

function err(message: string, status = 400): Response {
  return json({ success: false, error: message }, status);
}

function notFound(resource = 'Resource'): Response {
  return err(`${resource} not found`, 404);
}

async function parseBody(request: Request): Promise<Record<string, JsonValue>> {
  try {
    return await request.json() as Record<string, JsonValue>;
  } catch {
    return {};
  }
}

function today(): string {
  return new Date().toISOString().split('T')[0];
}

function nanoid(): string {
  const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789';
  let result = '';
  const array = new Uint8Array(21);
  crypto.getRandomValues(array);
  for (let i = 0; i < 21; i++) result += chars[array[i] % chars.length];
  return result;
}

// XP → Level formula (same as frontend)
function xpToLevel(xp: number): number {
  return Math.floor(xp / 100) + 1;
}

// ─────────────────────────────────────────────
// AUTH HELPERS (Web Crypto PBKDF2)
// ─────────────────────────────────────────────
function bufToHex(buf: ArrayBuffer): string {
  return Array.from(new Uint8Array(buf)).map(b => b.toString(16).padStart(2, '0')).join('');
}

async function hashPassword(password: string, salt: string): Promise<string> {
  const enc = new TextEncoder();
  const keyMat = await crypto.subtle.importKey('raw', enc.encode(password), 'PBKDF2', false, ['deriveBits']);
  const bits = await crypto.subtle.deriveBits(
    { name: 'PBKDF2', salt: enc.encode(salt), iterations: 100000, hash: 'SHA-256' },
    keyMat, 256
  );
  return bufToHex(bits);
}

function generateSalt(): string {
  const arr = new Uint8Array(16);
  crypto.getRandomValues(arr);
  return bufToHex(arr.buffer);
}

// ─────────────────────────────────────────────
// ACTIVITY LOG HELPER
// ─────────────────────────────────────────────
async function logActivity(
  db: D1Database,
  userId: string,
  type: string,
  refId: string | null,
  meta: Record<string, JsonValue>,
  xpEarned = 0
): Promise<void> {
  await db
    .prepare(
      `INSERT INTO activity_log (id, user_id, type, ref_id, meta, xp_earned)
       VALUES (?, ?, ?, ?, ?, ?)`
    )
    .bind(nanoid(), userId, type, refId, JSON.stringify(meta), xpEarned)
    .run();
}

// Add XP to user and recalculate level
async function addXP(db: D1Database, userId: string, xp: number): Promise<void> {
  const user = await db.prepare('SELECT xp FROM users WHERE id = ?').bind(userId).first<{ xp: number }>();
  if (!user) return;
  const newXP = user.xp + xp;
  const newLevel = xpToLevel(newXP);
  await db
    .prepare("UPDATE users SET xp = ?, level = ?, updated_at = datetime('now') WHERE id = ?")
    .bind(newXP, newLevel, userId)
    .run();
}

// ─────────────────────────────────────────────
// ROUTER
// ─────────────────────────────────────────────
export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    // CORS preflight
    if (request.method === 'OPTIONS') {
      return new Response(null, { status: 204, headers: CORS_HEADERS });
    }

    const url = new URL(request.url);
    const path = url.pathname;
    const method = request.method;
    const db = env.DB;

    // ── Parse path segments ──────────────────
    const segments = path.split('/').filter(Boolean); // ['api', 'users', 'u1', ...]
    const base = segments[1]; // e.g. 'users'
    const id = segments[2];   // e.g. 'u1'
    const sub = segments[3];  // e.g. 'complete', 'notes'

    try {
      // ── Health check ────────────────────────
      if (path === '/' || path === '/health') {
        return ok({ status: 'ok', version: '1.0.0', timestamp: new Date().toISOString() });
      }

      // ── USERS ────────────────────────────────
      if (base === 'users') {
        // POST /api/users — create or get user
        if (method === 'POST' && !id) {
          const body = await parseBody(request);
          const username = body.username as string;
          if (!username) return err('username is required');

          // Check if exists
          let user = await db
            .prepare('SELECT * FROM users WHERE username = ?')
            .bind(username)
            .first();

          if (!user) {
            const uid = nanoid();
            await db
              .prepare(
                `INSERT INTO users (id, username, email, language, app_mode, target_languages)
                 VALUES (?, ?, ?, ?, ?, ?)`
              )
              .bind(
                uid,
                username,
                (body.email as string) || null,
                (body.language as string) || 'vi',
                (body.app_mode as string) || 'adult',
                (body.target_languages as string) || 'en'
              )
              .run();
            // Initialize game state
            await db
              .prepare(
                `INSERT OR IGNORE INTO game_state (user_id, pet, avatar, world, mystery_box)
                 VALUES (?, ?, ?, ?, ?)`
              )
              .bind(
                uid,
                JSON.stringify({ type: 'cat', name: 'Mochi', level: 1, xp: 0, mood: 'happy', hunger: 80, energy: 100, lastFed: new Date().toISOString(), accessories: [] }),
                JSON.stringify({ skinColor: '#FDBCB4', hairStyle: 'short', outfit: 'casual', unlockedOutfits: ['casual'], unlockedAccessories: [] }),
                JSON.stringify({ currentWorld: 'forest', unlockedWorlds: ['forest'], worldProgress: { forest: 0, beach: 0, space: 0 } }),
                JSON.stringify({ lastOpened: null, stickers: [], totalOpened: 0 })
              )
              .run();
            await logActivity(db, uid, 'user_created', uid, { username }, 0);
            user = await db.prepare('SELECT * FROM users WHERE id = ?').bind(uid).first();
          }

          return ok(user);
        }

        // GET /api/users/:id
        if (method === 'GET' && id && !sub) {
          const user = await db.prepare('SELECT * FROM users WHERE id = ?').bind(id).first();
          if (!user) return notFound('User');
          return ok(user);
        }

        // PUT /api/users/:id
        if (method === 'PUT' && id && !sub) {
          const body = await parseBody(request);
          const fields: string[] = [];
          const values: JsonValue[] = [];

          if (body.username) { fields.push('username = ?'); values.push(body.username); }
          if (body.email !== undefined) { fields.push('email = ?'); values.push(body.email); }
          if (body.avatar_url !== undefined) { fields.push('avatar_url = ?'); values.push(body.avatar_url); }
          if (body.language) { fields.push('language = ?'); values.push(body.language); }
          if (body.app_mode) { fields.push('app_mode = ?'); values.push(body.app_mode); }
          if (body.target_languages !== undefined) { fields.push('target_languages = ?'); values.push(body.target_languages); }
          if (body.streak !== undefined) { fields.push('streak = ?'); values.push(body.streak); }
          if (body.coins !== undefined) { fields.push('coins = ?'); values.push(body.coins); }
          if (body.hsk_level !== undefined) { fields.push('hsk_level = ?'); values.push(body.hsk_level); }

          if (fields.length === 0) return err('No fields to update');
          fields.push("updated_at = datetime('now')");
          values.push(id);

          await db
            .prepare(`UPDATE users SET ${fields.join(', ')} WHERE id = ?`)
            .bind(...values)
            .run();
          const user = await db.prepare('SELECT * FROM users WHERE id = ?').bind(id).first();
          return ok(user);
        }
      }

      // ── VOCABULARY ───────────────────────────
      if (base === 'vocab') {
        // GET /api/vocab?userId=&category=&limit=&offset=&language=&hsk_level=
        if (method === 'GET' && !id) {
          const userId = url.searchParams.get('userId');
          const category = url.searchParams.get('category');
          const language = url.searchParams.get('language'); // 'en' | 'zh' | null (all)
          const hskLevel = url.searchParams.get('hsk_level'); // '1' | '2' | '3' | '4' | null
          const limit = parseInt(url.searchParams.get('limit') || '50');
          const offset = parseInt(url.searchParams.get('offset') || '0');

          if (userId) {
            // Return vocab with user progress
            let q = `
              SELECT v.*, uv.status, uv.times_seen, uv.learned_at
              FROM vocabulary v
              LEFT JOIN user_vocabulary uv ON v.id = uv.vocab_id AND uv.user_id = ?
              WHERE (v.created_by IS NULL OR v.created_by = ?)
            `;
            const params: JsonValue[] = [userId, userId];
            if (category) { q += ' AND v.category = ?'; params.push(category); }
            if (language) { q += ' AND v.language = ?'; params.push(language); }
            if (hskLevel) { q += ' AND v.hsk_level = ?'; params.push(parseInt(hskLevel)); }
            q += ' ORDER BY v.difficulty, v.word LIMIT ? OFFSET ?';
            params.push(limit, offset);
            const { results } = await db.prepare(q).bind(...params).all();
            return ok(results);
          } else {
            let q = 'SELECT * FROM vocabulary WHERE created_by IS NULL';
            const params: JsonValue[] = [];
            if (category) { q += ' AND category = ?'; params.push(category); }
            if (language) { q += ' AND language = ?'; params.push(language); }
            if (hskLevel) { q += ' AND hsk_level = ?'; params.push(parseInt(hskLevel)); }
            q += ' ORDER BY difficulty, word LIMIT ? OFFSET ?';
            params.push(limit, offset);
            const { results } = await db.prepare(q).bind(...params).all();
            return ok(results);
          }
        }

        // GET /api/vocab/:id
        if (method === 'GET' && id && !sub) {
          const vocab = await db.prepare('SELECT * FROM vocabulary WHERE id = ?').bind(id).first();
          if (!vocab) return notFound('Vocabulary');
          return ok(vocab);
        }

        // POST /api/vocab — add custom word
        if (method === 'POST' && !id) {
          const body = await parseBody(request);
          if (!body.word || !body.meaning) return err('word and meaning are required');
          const vid = nanoid();
          await db
            .prepare(
              `INSERT INTO vocabulary (id, word, meaning, example, phonetic, emoji, category, difficulty, created_by)
               VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`
            )
            .bind(vid, body.word, body.meaning, body.example || null, body.phonetic || null, body.emoji || null, body.category || 'general', body.difficulty || 1, body.created_by || null)
            .run();
          const vocab = await db.prepare('SELECT * FROM vocabulary WHERE id = ?').bind(vid).first();
          return ok(vocab);
        }

        // PUT /api/vocab/progress — update user vocab status
        if (method === 'PUT' && id === 'progress') {
          const body = await parseBody(request);
          if (!body.user_id || !body.vocab_id) return err('user_id and vocab_id are required');
          const status = (body.status as string) || 'learning';
          const learnedAt = status === 'known' ? new Date().toISOString() : null;

          await db
            .prepare(
              `INSERT INTO user_vocabulary (id, user_id, vocab_id, status, times_seen, learned_at)
               VALUES (?, ?, ?, ?, 1, ?)
               ON CONFLICT(user_id, vocab_id) DO UPDATE SET
                 status = excluded.status,
                 times_seen = times_seen + 1,
                 learned_at = CASE WHEN excluded.status = 'known' THEN excluded.learned_at ELSE learned_at END,
                 updated_at = datetime('now')`
            )
            .bind(nanoid(), body.user_id, body.vocab_id, status, learnedAt)
            .run();

          if (status === 'known') {
            await addXP(db, body.user_id as string, 10);
            await logActivity(db, body.user_id as string, 'word_learned', body.vocab_id as string, { status }, 10);
          }

          const uv = await db
            .prepare('SELECT * FROM user_vocabulary WHERE user_id = ? AND vocab_id = ?')
            .bind(body.user_id, body.vocab_id)
            .first();
          return ok(uv);
        }
      }

      // ── QUIZ ─────────────────────────────────
      if (base === 'quiz') {
        // GET /api/quiz?type=&difficulty=&limit=
        if (method === 'GET' && !id) {
          const type = url.searchParams.get('type');
          const difficulty = url.searchParams.get('difficulty');
          const limit = parseInt(url.searchParams.get('limit') || '10');
          let q = 'SELECT * FROM quizzes WHERE 1=1';
          const params: JsonValue[] = [];
          if (type) { q += ' AND type = ?'; params.push(type); }
          if (difficulty) { q += ' AND difficulty = ?'; params.push(parseInt(difficulty)); }
          q += ' ORDER BY RANDOM() LIMIT ?';
          params.push(limit);
          const { results } = await db.prepare(q).bind(...params).all();
          return ok(results);
        }

        // POST /api/quiz/attempt — submit quiz attempt
        if (method === 'POST' && id === 'attempt') {
          const body = await parseBody(request);
          if (!body.user_id || body.score === undefined) return err('user_id and score are required');
          const aid = nanoid();
          const maxScore = (body.max_score as number) || 100;
          await db
            .prepare(
              `INSERT INTO quiz_attempts (id, user_id, quiz_id, score, max_score, answers, time_spent)
               VALUES (?, ?, ?, ?, ?, ?, ?)`
            )
            .bind(aid, body.user_id, body.quiz_id || null, body.score, maxScore, body.answers ? JSON.stringify(body.answers) : null, body.time_spent || null)
            .run();

          // XP = proportional to score (max 30xp per quiz)
          const xpEarned = Math.round(((body.score as number) / maxScore) * 30);
          await addXP(db, body.user_id as string, xpEarned);
          await logActivity(db, body.user_id as string, 'quiz_taken', body.quiz_id as string | null, { score: body.score, max: maxScore }, xpEarned);

          const attempt = await db.prepare('SELECT * FROM quiz_attempts WHERE id = ?').bind(aid).first();
          return ok({ ...(attempt as Record<string, JsonValue>), xp_earned: xpEarned });
        }

        // GET /api/quiz/attempts?userId=&limit=
        if (method === 'GET' && id === 'attempts') {
          const userId = url.searchParams.get('userId');
          if (!userId) return err('userId is required');
          const limit = parseInt(url.searchParams.get('limit') || '20');
          const { results } = await db
            .prepare('SELECT * FROM quiz_attempts WHERE user_id = ? ORDER BY completed_at DESC LIMIT ?')
            .bind(userId, limit)
            .all();
          return ok(results);
        }
      }

      // ── GAME STATE ───────────────────────────
      if (base === 'game-state') {
        // GET /api/game-state/:userId
        if (method === 'GET' && id) {
          const gs = await db.prepare('SELECT * FROM game_state WHERE user_id = ?').bind(id).first();
          if (!gs) return notFound('Game state');
          return ok({
            ...(gs as Record<string, JsonValue>),
            pet: JSON.parse((gs as Record<string, string>).pet || '{}'),
            avatar: JSON.parse((gs as Record<string, string>).avatar || '{}'),
            world: JSON.parse((gs as Record<string, string>).world || '{}'),
            mystery_box: JSON.parse((gs as Record<string, string>).mystery_box || '{}'),
          });
        }

        // PUT /api/game-state/:userId
        if (method === 'PUT' && id) {
          const body = await parseBody(request);
          const fields: string[] = [];
          const values: JsonValue[] = [];

          if (body.pet) { fields.push('pet = ?'); values.push(JSON.stringify(body.pet)); }
          if (body.avatar) { fields.push('avatar = ?'); values.push(JSON.stringify(body.avatar)); }
          if (body.world) { fields.push('world = ?'); values.push(JSON.stringify(body.world)); }
          if (body.mystery_box) { fields.push('mystery_box = ?'); values.push(JSON.stringify(body.mystery_box)); }

          if (fields.length === 0) return err('No fields to update');
          fields.push("updated_at = datetime('now')");
          values.push(id);

          await db.prepare(`UPDATE game_state SET ${fields.join(', ')} WHERE user_id = ?`).bind(...values).run();
          const gs = await db.prepare('SELECT * FROM game_state WHERE user_id = ?').bind(id).first();
          return ok(gs);
        }
      }

      // ── REWARDS ──────────────────────────────
      if (base === 'rewards') {
        // GET /api/rewards?userId=
        if (method === 'GET' && !id) {
          const userId = url.searchParams.get('userId');
          if (userId) {
            // Rewards with claimed status
            const { results } = await db
              .prepare(
                `SELECT r.*, CASE WHEN ur.id IS NOT NULL THEN 1 ELSE 0 END as claimed, ur.claimed_at
                 FROM rewards r
                 LEFT JOIN user_rewards ur ON r.id = ur.reward_id AND ur.user_id = ?
                 WHERE r.is_active = 1 ORDER BY r.required_xp`
              )
              .bind(userId)
              .all();
            return ok(results);
          }
          const { results } = await db
            .prepare('SELECT * FROM rewards WHERE is_active = 1 ORDER BY required_xp')
            .all();
          return ok(results);
        }

        // POST /api/rewards/claim
        if (method === 'POST' && id === 'claim') {
          const body = await parseBody(request);
          if (!body.user_id || !body.reward_id) return err('user_id and reward_id are required');

          // Check already claimed
          const existing = await db
            .prepare('SELECT id FROM user_rewards WHERE user_id = ? AND reward_id = ?')
            .bind(body.user_id, body.reward_id)
            .first();
          if (existing) return err('Reward already claimed');

          // Check eligibility
          const user = await db.prepare('SELECT xp, level FROM users WHERE id = ?').bind(body.user_id).first<{ xp: number; level: number }>();
          const reward = await db.prepare('SELECT * FROM rewards WHERE id = ? AND is_active = 1').bind(body.reward_id).first<{ required_xp: number; required_level: number; type: string; value: number; name: string }>();
          if (!user) return notFound('User');
          if (!reward) return notFound('Reward');
          if (user.xp < reward.required_xp) return err(`Need ${reward.required_xp} XP to claim this reward`);
          if (user.level < reward.required_level) return err(`Need level ${reward.required_level} to claim this reward`);

          const urid = nanoid();
          await db
            .prepare('INSERT INTO user_rewards (id, user_id, reward_id) VALUES (?, ?, ?)')
            .bind(urid, body.user_id, body.reward_id)
            .run();

          // Apply reward value (coins)
          if (reward.type === 'coins' && reward.value > 0) {
            await db
              .prepare("UPDATE users SET coins = coins + ?, updated_at = datetime('now') WHERE id = ?")
              .bind(reward.value, body.user_id)
              .run();
          }

          await logActivity(db, body.user_id as string, 'reward_claimed', body.reward_id as string, { name: reward.name }, 0);

          const ur = await db.prepare('SELECT * FROM user_rewards WHERE id = ?').bind(urid).first();
          return ok(ur);
        }
      }

      // ── TASKS ────────────────────────────────
      if (base === 'tasks') {
        // GET /api/tasks?userId=&status=
        if (method === 'GET' && !id) {
          const userId = url.searchParams.get('userId');
          if (!userId) return err('userId is required');
          const status = url.searchParams.get('status');
          let q = 'SELECT * FROM tasks WHERE user_id = ?';
          const params: JsonValue[] = [userId];
          if (status) { q += ' AND status = ?'; params.push(status); }
          q += ' ORDER BY created_at DESC';
          const { results } = await db.prepare(q).bind(...params).all();
          return ok(results);
        }

        // POST /api/tasks
        if (method === 'POST' && !id) {
          const body = await parseBody(request);
          if (!body.user_id || !body.title) return err('user_id and title are required');
          const tid = nanoid();
          await db
            .prepare(
              `INSERT INTO tasks (id, user_id, title, description, priority, status, due_date)
               VALUES (?, ?, ?, ?, ?, ?, ?)`
            )
            .bind(tid, body.user_id, body.title, body.description || null, body.priority || 'medium', body.status || 'todo', body.due_date || null)
            .run();
          const task = await db.prepare('SELECT * FROM tasks WHERE id = ?').bind(tid).first();
          return ok(task);
        }

        // PUT /api/tasks/:id
        if (method === 'PUT' && id) {
          const body = await parseBody(request);
          const fields: string[] = [];
          const values: JsonValue[] = [];
          if (body.title !== undefined) { fields.push('title = ?'); values.push(body.title); }
          if (body.description !== undefined) { fields.push('description = ?'); values.push(body.description); }
          if (body.priority !== undefined) { fields.push('priority = ?'); values.push(body.priority); }
          if (body.status !== undefined) {
            fields.push('status = ?'); values.push(body.status);
            if (body.status === 'done') { fields.push("completed_at = datetime('now')"); }
          }
          if (body.due_date !== undefined) { fields.push('due_date = ?'); values.push(body.due_date); }
          if (fields.length === 0) return err('No fields to update');
          fields.push("updated_at = datetime('now')");
          values.push(id);

          await db.prepare(`UPDATE tasks SET ${fields.join(', ')} WHERE id = ?`).bind(...values).run();

          // Log if completed
          if (body.status === 'done') {
            const task = await db.prepare('SELECT * FROM tasks WHERE id = ?').bind(id).first<{ user_id: string; title: string }>();
            if (task) {
              await addXP(db, task.user_id, 5);
              await logActivity(db, task.user_id, 'task_done', id, { title: task.title }, 5);
            }
          }

          const task = await db.prepare('SELECT * FROM tasks WHERE id = ?').bind(id).first();
          return ok(task);
        }

        // DELETE /api/tasks/:id
        if (method === 'DELETE' && id) {
          const task = await db.prepare('SELECT id FROM tasks WHERE id = ?').bind(id).first();
          if (!task) return notFound('Task');
          await db.prepare('DELETE FROM tasks WHERE id = ?').bind(id).run();
          return ok({ deleted: id });
        }
      }

      // ── HABITS ───────────────────────────────
      if (base === 'habits') {
        // GET /api/habits?userId=
        if (method === 'GET' && !id) {
          const userId = url.searchParams.get('userId');
          if (!userId) return err('userId is required');
          const { results: habits } = await db
            .prepare('SELECT * FROM habits WHERE user_id = ? ORDER BY created_at')
            .bind(userId)
            .all();

          // Attach completions (last 30 days)
          const thirtyDaysAgo = new Date();
          thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 30);
          const since = thirtyDaysAgo.toISOString().split('T')[0];

          const { results: completions } = await db
            .prepare('SELECT habit_id, date FROM habit_completions WHERE user_id = ? AND date >= ?')
            .bind(userId, since)
            .all();

          const completionMap: Record<string, string[]> = {};
          for (const c of completions as Array<{ habit_id: string; date: string }>) {
            if (!completionMap[c.habit_id]) completionMap[c.habit_id] = [];
            completionMap[c.habit_id].push(c.date);
          }

          const hydrated = (habits as Array<Record<string, JsonValue>>).map(h => ({
            ...h,
            completed_dates: completionMap[h.id as string] || [],
          }));
          return ok(hydrated);
        }

        // POST /api/habits
        if (method === 'POST' && !id) {
          const body = await parseBody(request);
          if (!body.user_id || !body.name) return err('user_id and name are required');
          const hid = nanoid();
          await db
            .prepare(
              `INSERT INTO habits (id, user_id, name, icon, color)
               VALUES (?, ?, ?, ?, ?)`
            )
            .bind(hid, body.user_id, body.name, body.icon || '⭐', body.color || '#3b82f6')
            .run();
          const habit = await db.prepare('SELECT * FROM habits WHERE id = ?').bind(hid).first();
          return ok(habit);
        }

        // PUT /api/habits/:id
        if (method === 'PUT' && id && !sub) {
          const body = await parseBody(request);
          const fields: string[] = [];
          const values: JsonValue[] = [];
          if (body.name !== undefined) { fields.push('name = ?'); values.push(body.name); }
          if (body.icon !== undefined) { fields.push('icon = ?'); values.push(body.icon); }
          if (body.color !== undefined) { fields.push('color = ?'); values.push(body.color); }
          if (body.streak !== undefined) { fields.push('streak = ?'); values.push(body.streak); }
          if (fields.length === 0) return err('No fields to update');
          fields.push("updated_at = datetime('now')");
          values.push(id);
          await db.prepare(`UPDATE habits SET ${fields.join(', ')} WHERE id = ?`).bind(...values).run();
          const habit = await db.prepare('SELECT * FROM habits WHERE id = ?').bind(id).first();
          return ok(habit);
        }

        // DELETE /api/habits/:id
        if (method === 'DELETE' && id && !sub) {
          const habit = await db.prepare('SELECT id FROM habits WHERE id = ?').bind(id).first();
          if (!habit) return notFound('Habit');
          await db.prepare('DELETE FROM habits WHERE id = ?').bind(id).run();
          return ok({ deleted: id });
        }

        // POST /api/habits/:id/complete
        if (method === 'POST' && id && sub === 'complete') {
          const body = await parseBody(request);
          const userId = body.user_id as string;
          const date = (body.date as string) || today();
          if (!userId) return err('user_id is required');

          const habit = await db.prepare('SELECT * FROM habits WHERE id = ?').bind(id).first<{ user_id: string; name: string; streak: number }>();
          if (!habit) return notFound('Habit');

          // Check already completed today
          const existing = await db
            .prepare('SELECT id FROM habit_completions WHERE habit_id = ? AND date = ?')
            .bind(id, date)
            .first();
          if (existing) return err('Habit already completed for this date');

          const cid = nanoid();
          await db
            .prepare('INSERT INTO habit_completions (id, habit_id, user_id, date) VALUES (?, ?, ?, ?)')
            .bind(cid, id, userId, date)
            .run();

          // Recalculate streak
          const yesterday = new Date(date);
          yesterday.setDate(yesterday.getDate() - 1);
          const yDate = yesterday.toISOString().split('T')[0];
          const hadYesterday = await db
            .prepare('SELECT id FROM habit_completions WHERE habit_id = ? AND date = ?')
            .bind(id, yDate)
            .first();

          const newStreak = hadYesterday ? habit.streak + 1 : 1;
          await db
            .prepare("UPDATE habits SET streak = ?, updated_at = datetime('now') WHERE id = ?")
            .bind(newStreak, id)
            .run();

          await addXP(db, userId, 5);
          await logActivity(db, userId, 'habit_done', id, { name: habit.name, streak: newStreak }, 5);

          return ok({ habit_id: id, date, streak: newStreak });
        }

        // DELETE /api/habits/:id/complete — undo completion
        if (method === 'DELETE' && id && sub === 'complete') {
          const date = url.searchParams.get('date') || today();
          await db.prepare('DELETE FROM habit_completions WHERE habit_id = ? AND date = ?').bind(id, date).run();
          const { results: recent } = await db
            .prepare("SELECT date FROM habit_completions WHERE habit_id = ? ORDER BY date DESC LIMIT 60")
            .bind(id)
            .all();
          let streak = 0;
          const check = new Date();
          check.setDate(check.getDate() - 1);
          for (const r of recent as Array<{ date: string }>) {
            const d = check.toISOString().split('T')[0];
            if (r.date === d) { streak++; check.setDate(check.getDate() - 1); }
            else break;
          }
          await db.prepare("UPDATE habits SET streak = ?, updated_at = datetime('now') WHERE id = ?").bind(streak, id).run();
          return ok({ habit_id: id, date, streak });
        }
      }

      // ── MOOD ─────────────────────────────────
      if (base === 'mood') {
        // GET /api/mood?userId=&limit=
        if (method === 'GET' && !id) {
          const userId = url.searchParams.get('userId');
          if (!userId) return err('userId is required');
          const limit = parseInt(url.searchParams.get('limit') || '30');
          const { results } = await db
            .prepare('SELECT * FROM mood_entries WHERE user_id = ? ORDER BY date DESC LIMIT ?')
            .bind(userId, limit)
            .all();
          return ok(results);
        }

        // POST /api/mood
        if (method === 'POST' && !id) {
          const body = await parseBody(request);
          if (!body.user_id || !body.mood) return err('user_id and mood are required');
          const date = (body.date as string) || today();

          // Upsert — one mood per day
          const existing = await db
            .prepare('SELECT id FROM mood_entries WHERE user_id = ? AND date = ?')
            .bind(body.user_id, date)
            .first<{ id: string }>();

          if (existing) {
            await db
              .prepare('UPDATE mood_entries SET mood = ?, note = ? WHERE id = ?')
              .bind(body.mood, body.note || null, existing.id)
              .run();
            const mood = await db.prepare('SELECT * FROM mood_entries WHERE id = ?').bind(existing.id).first();
            return ok(mood);
          }

          const mid = nanoid();
          await db
            .prepare('INSERT INTO mood_entries (id, user_id, mood, note, date) VALUES (?, ?, ?, ?, ?)')
            .bind(mid, body.user_id, body.mood, body.note || null, date)
            .run();
          await logActivity(db, body.user_id as string, 'mood_logged', mid, { mood: body.mood }, 2);
          const mood = await db.prepare('SELECT * FROM mood_entries WHERE id = ?').bind(mid).first();
          return ok(mood);
        }

        // DELETE /api/mood/:id
        if (method === 'DELETE' && id) {
          await db.prepare('DELETE FROM mood_entries WHERE id = ?').bind(id).run();
          return ok({ deleted: id });
        }
      }

      // ── JOURNAL ──────────────────────────────
      if (base === 'journal') {
        // GET /api/journal?userId=&limit=
        if (method === 'GET' && !id) {
          const userId = url.searchParams.get('userId');
          if (!userId) return err('userId is required');
          const limit = parseInt(url.searchParams.get('limit') || '20');
          const { results } = await db
            .prepare('SELECT * FROM journal_entries WHERE user_id = ? ORDER BY date DESC LIMIT ?')
            .bind(userId, limit)
            .all();
          return ok(results);
        }

        // POST /api/journal
        if (method === 'POST' && !id) {
          const body = await parseBody(request);
          if (!body.user_id || !body.content) return err('user_id and content are required');
          const date = (body.date as string) || today();

          // Upsert — one entry per day
          const existing = await db
            .prepare('SELECT id FROM journal_entries WHERE user_id = ? AND date = ?')
            .bind(body.user_id, date)
            .first<{ id: string }>();

          if (existing) {
            await db
              .prepare("UPDATE journal_entries SET content = ?, summary = ?, updated_at = datetime('now') WHERE id = ?")
              .bind(body.content, body.summary || null, existing.id)
              .run();
            const entry = await db.prepare('SELECT * FROM journal_entries WHERE id = ?').bind(existing.id).first();
            return ok(entry);
          }

          const jid = nanoid();
          await db
            .prepare('INSERT INTO journal_entries (id, user_id, date, content, summary) VALUES (?, ?, ?, ?, ?)')
            .bind(jid, body.user_id, date, body.content, body.summary || null)
            .run();
          const entry = await db.prepare('SELECT * FROM journal_entries WHERE id = ?').bind(jid).first();
          return ok(entry);
        }

        // DELETE /api/journal/:id
        if (method === 'DELETE' && id) {
          await db.prepare('DELETE FROM journal_entries WHERE id = ?').bind(id).run();
          return ok({ deleted: id });
        }
      }

      // ── EXPENSES ─────────────────────────────
      if (base === 'expenses') {
        // GET /api/expenses?userId=&month=YYYY-MM&category=
        if (method === 'GET' && !id) {
          const userId = url.searchParams.get('userId');
          if (!userId) return err('userId is required');
          const month = url.searchParams.get('month');
          const category = url.searchParams.get('category');
          let q = 'SELECT * FROM expenses WHERE user_id = ?';
          const params: JsonValue[] = [userId];
          if (month) { q += ' AND date LIKE ?'; params.push(`${month}%`); }
          if (category) { q += ' AND category = ?'; params.push(category); }
          q += ' ORDER BY date DESC';
          const { results } = await db.prepare(q).bind(...params).all();
          return ok(results);
        }

        // POST /api/expenses
        if (method === 'POST' && !id) {
          const body = await parseBody(request);
          if (!body.user_id || body.amount === undefined) return err('user_id and amount are required');
          const eid = nanoid();
          await db
            .prepare('INSERT INTO expenses (id, user_id, amount, note, category, date) VALUES (?, ?, ?, ?, ?, ?)')
            .bind(eid, body.user_id, body.amount, body.note || null, body.category || 'other', (body.date as string) || today())
            .run();
          const expense = await db.prepare('SELECT * FROM expenses WHERE id = ?').bind(eid).first();
          return ok(expense);
        }

        // PUT /api/expenses/:id
        if (method === 'PUT' && id) {
          const body = await parseBody(request);
          const fields: string[] = [];
          const values: JsonValue[] = [];
          if (body.amount !== undefined) { fields.push('amount = ?'); values.push(body.amount); }
          if (body.note !== undefined) { fields.push('note = ?'); values.push(body.note); }
          if (body.category !== undefined) { fields.push('category = ?'); values.push(body.category); }
          if (body.date !== undefined) { fields.push('date = ?'); values.push(body.date); }
          if (fields.length === 0) return err('No fields to update');
          values.push(id);
          await db.prepare(`UPDATE expenses SET ${fields.join(', ')} WHERE id = ?`).bind(...values).run();
          const expense = await db.prepare('SELECT * FROM expenses WHERE id = ?').bind(id).first();
          return ok(expense);
        }

        // DELETE /api/expenses/:id
        if (method === 'DELETE' && id) {
          const expense = await db.prepare('SELECT id FROM expenses WHERE id = ?').bind(id).first();
          if (!expense) return notFound('Expense');
          await db.prepare('DELETE FROM expenses WHERE id = ?').bind(id).run();
          return ok({ deleted: id });
        }
      }

      // ── CONTACTS ─────────────────────────────
      if (base === 'contacts') {
        // GET /api/contacts?userId=&search=
        if (method === 'GET' && !id) {
          const userId = url.searchParams.get('userId');
          if (!userId) return err('userId is required');
          const search = url.searchParams.get('search');
          let q = 'SELECT * FROM contacts WHERE user_id = ?';
          const params: JsonValue[] = [userId];
          if (search) {
            q += ' AND (name LIKE ? OR company LIKE ? OR email LIKE ?)';
            const s = `%${search}%`;
            params.push(s, s, s);
          }
          q += ' ORDER BY name';
          const { results: contacts } = await db.prepare(q).bind(...params).all();

          const contactIds = (contacts as Array<{ id: string }>).map(c => c.id);
          if (contactIds.length > 0) {
            const { results: notes } = await db
              .prepare(`SELECT * FROM contact_notes WHERE contact_id IN (${contactIds.map(() => '?').join(',')}) ORDER BY created_at DESC`)
              .bind(...contactIds)
              .all();
            const notesMap: Record<string, JsonValue[]> = {};
            for (const n of notes as Array<{ contact_id: string } & Record<string, JsonValue>>) {
              if (!notesMap[n.contact_id]) notesMap[n.contact_id] = [];
              notesMap[n.contact_id].push(n);
            }
            const hydrated = (contacts as Array<Record<string, JsonValue>>).map(c => ({
              ...c,
              tags: JSON.parse((c.tags as string) || '[]'),
              notes: notesMap[c.id as string] || [],
            }));
            return ok(hydrated);
          }
          return ok(contacts);
        }

        // GET /api/contacts/:id
        if (method === 'GET' && id && !sub) {
          const contact = await db.prepare('SELECT * FROM contacts WHERE id = ?').bind(id).first();
          if (!contact) return notFound('Contact');
          const { results: notes } = await db
            .prepare('SELECT * FROM contact_notes WHERE contact_id = ? ORDER BY created_at DESC')
            .bind(id)
            .all();
          return ok({ ...(contact as Record<string, JsonValue>), tags: JSON.parse(((contact as Record<string, string>).tags) || '[]'), notes });
        }

        // POST /api/contacts
        if (method === 'POST' && !id) {
          const body = await parseBody(request);
          if (!body.user_id || !body.name) return err('user_id and name are required');
          const cid = nanoid();
          await db
            .prepare(
              `INSERT INTO contacts (id, user_id, name, email, phone, company, tags, last_contact_date, reminder_days, birthday)
               VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
            )
            .bind(cid, body.user_id, body.name, body.email || null, body.phone || null, body.company || null, body.tags ? JSON.stringify(body.tags) : '[]', body.last_contact_date || null, body.reminder_days || 30, body.birthday || null)
            .run();
          const contact = await db.prepare('SELECT * FROM contacts WHERE id = ?').bind(cid).first();
          return ok({ ...(contact as Record<string, JsonValue>), tags: body.tags || [], notes: [] });
        }

        // PUT /api/contacts/:id
        if (method === 'PUT' && id && !sub) {
          const body = await parseBody(request);
          const fields: string[] = [];
          const values: JsonValue[] = [];
          if (body.name !== undefined) { fields.push('name = ?'); values.push(body.name); }
          if (body.email !== undefined) { fields.push('email = ?'); values.push(body.email); }
          if (body.phone !== undefined) { fields.push('phone = ?'); values.push(body.phone); }
          if (body.company !== undefined) { fields.push('company = ?'); values.push(body.company); }
          if (body.tags !== undefined) { fields.push('tags = ?'); values.push(JSON.stringify(body.tags)); }
          if (body.last_contact_date !== undefined) { fields.push('last_contact_date = ?'); values.push(body.last_contact_date); }
          if (body.reminder_days !== undefined) { fields.push('reminder_days = ?'); values.push(body.reminder_days); }
          if (body.birthday !== undefined) { fields.push('birthday = ?'); values.push(body.birthday); }
          if (fields.length === 0) return err('No fields to update');
          fields.push("updated_at = datetime('now')");
          values.push(id);
          await db.prepare(`UPDATE contacts SET ${fields.join(', ')} WHERE id = ?`).bind(...values).run();
          const contact = await db.prepare('SELECT * FROM contacts WHERE id = ?').bind(id).first();
          return ok(contact);
        }

        // DELETE /api/contacts/:id
        if (method === 'DELETE' && id && !sub) {
          const contact = await db.prepare('SELECT id FROM contacts WHERE id = ?').bind(id).first();
          if (!contact) return notFound('Contact');
          await db.prepare('DELETE FROM contacts WHERE id = ?').bind(id).run();
          return ok({ deleted: id });
        }

        // POST /api/contacts/:id/notes
        if (method === 'POST' && id && sub === 'notes') {
          const body = await parseBody(request);
          if (!body.user_id || !body.content) return err('user_id and content are required');
          const nid = nanoid();
          await db
            .prepare('INSERT INTO contact_notes (id, contact_id, user_id, content) VALUES (?, ?, ?, ?)')
            .bind(nid, id, body.user_id, body.content)
            .run();
          await db
            .prepare("UPDATE contacts SET last_contact_date = date('now'), updated_at = datetime('now') WHERE id = ?")
            .bind(id)
            .run();
          const note = await db.prepare('SELECT * FROM contact_notes WHERE id = ?').bind(nid).first();
          return ok(note);
        }

        // DELETE /api/contacts/:contactId/notes/:noteId
        if (method === 'DELETE' && id && sub) {
          await db.prepare('DELETE FROM contact_notes WHERE id = ?').bind(sub).run();
          return ok({ deleted: sub });
        }
      }

      // ── POMODORO ─────────────────────────────
      if (base === 'pomodoro') {
        // GET /api/pomodoro?userId=&date=
        if (method === 'GET' && !id) {
          const userId = url.searchParams.get('userId');
          if (!userId) return err('userId is required');
          const date = url.searchParams.get('date');
          let q = 'SELECT * FROM pomodoro_sessions WHERE user_id = ?';
          const params: JsonValue[] = [userId];
          if (date) { q += ' AND date = ?'; params.push(date); }
          q += ' ORDER BY created_at DESC LIMIT 50';
          const { results } = await db.prepare(q).bind(...params).all();
          return ok(results);
        }

        // POST /api/pomodoro
        if (method === 'POST' && !id) {
          const body = await parseBody(request);
          if (!body.user_id) return err('user_id is required');
          const pid = nanoid();
          await db
            .prepare('INSERT INTO pomodoro_sessions (id, user_id, task_id, mode, duration, completed, date) VALUES (?, ?, ?, ?, ?, ?, ?)')
            .bind(pid, body.user_id, body.task_id || null, body.mode || 'focus', body.duration || 1500, body.completed ? 1 : 0, (body.date as string) || today())
            .run();

          if (body.completed && body.mode === 'focus') {
            await addXP(db, body.user_id as string, 10);
            await logActivity(db, body.user_id as string, 'pomodoro_done', pid, { duration: body.duration }, 10);
          }

          const session = await db.prepare('SELECT * FROM pomodoro_sessions WHERE id = ?').bind(pid).first();
          return ok(session);
        }
      }

      // ── STATS ────────────────────────────────
      if (base === 'stats') {
        const userId = id || url.searchParams.get('userId');
        if (!userId) return err('userId is required');

        const [user, wordsLearned, quizStats, activeHabits, weekMood, totalExpenses] = await Promise.all([
          db.prepare('SELECT id, username, xp, level, streak, coins FROM users WHERE id = ?').bind(userId).first(),
          db.prepare("SELECT COUNT(*) as count FROM user_vocabulary WHERE user_id = ? AND status = 'known'").bind(userId).first<{ count: number }>(),
          db.prepare('SELECT COUNT(*) as count, AVG(score * 100.0 / max_score) as avg_score FROM quiz_attempts WHERE user_id = ?').bind(userId).first<{ count: number; avg_score: number }>(),
          db.prepare("SELECT COUNT(*) as count, AVG(streak) as avg_streak FROM habits WHERE user_id = ?").bind(userId).first<{ count: number; avg_streak: number }>(),
          db.prepare("SELECT mood, COUNT(*) as count FROM mood_entries WHERE user_id = ? AND date >= date('now', '-7 days') GROUP BY mood").bind(userId).all(),
          db.prepare("SELECT SUM(amount) as total FROM expenses WHERE user_id = ? AND date >= date('now', '-30 days')").bind(userId).first<{ total: number }>(),
        ]);

        if (!user) return notFound('User');

        return ok({
          user,
          study: {
            words_learned: wordsLearned?.count || 0,
            quizzes_taken: quizStats?.count || 0,
            quiz_avg_score: Math.round(quizStats?.avg_score || 0),
          },
          habits: {
            active_habits: activeHabits?.count || 0,
            avg_streak: Math.round(activeHabits?.avg_streak || 0),
          },
          mood_week: weekMood.results,
          expenses_30d: totalExpenses?.total || 0,
        });
      }

      // ── STORIES ──────────────────────────────
      if (base === 'stories') {
        // GET /api/stories?language=en&level=beginner&limit=20
        if (method === 'GET' && !id) {
          const language = url.searchParams.get('language') || 'en';
          const level = url.searchParams.get('level');
          const limit = parseInt(url.searchParams.get('limit') || '30');
          let q = 'SELECT * FROM stories WHERE language = ?';
          const params: JsonValue[] = [language];
          if (level) { q += ' AND level = ?'; params.push(level); }
          q += ' ORDER BY id LIMIT ?';
          params.push(limit);
          const { results } = await db.prepare(q).bind(...params).all();
          return ok(results);
        }
        // GET /api/stories/:id
        if (method === 'GET' && id) {
          const story = await db.prepare('SELECT * FROM stories WHERE id = ?').bind(id).first();
          if (!story) return notFound('Story');
          return ok(story);
        }
      }

      // ── ROLEPLAY ─────────────────────────────
      if (base === 'roleplay') {
        // GET /api/roleplay?language=en&level=beginner
        if (method === 'GET' && !id) {
          const language = url.searchParams.get('language') || 'en';
          const level = url.searchParams.get('level');
          const limit = parseInt(url.searchParams.get('limit') || '20');
          let q = 'SELECT * FROM roleplay_scenarios WHERE language = ?';
          const params: JsonValue[] = [language];
          if (level) { q += ' AND level = ?'; params.push(level); }
          q += ' ORDER BY id LIMIT ?';
          params.push(limit);
          const { results } = await db.prepare(q).bind(...params).all();
          return ok(results);
        }
      }

      // ── SPEAKING PROMPTS ─────────────────────
      if (base === 'speaking-prompts') {
        if (method === 'GET' && !id) {
          const language = url.searchParams.get('language') || 'en';
          const { results } = await db.prepare('SELECT * FROM speaking_prompts WHERE language = ? ORDER BY id').bind(language).all();
          return ok(results);
        }
      }

      // ── ACTIVITY ─────────────────────────────
      if (base === 'activity') {
        const userId = id || url.searchParams.get('userId');
        if (!userId) return err('userId is required');
        const limit = parseInt(url.searchParams.get('limit') || '20');
        const type = url.searchParams.get('type');
        let q = 'SELECT * FROM activity_log WHERE user_id = ?';
        const params: JsonValue[] = [userId];
        if (type) { q += ' AND type = ?'; params.push(type); }
        q += ' ORDER BY created_at DESC LIMIT ?';
        params.push(limit);
        const { results } = await db.prepare(q).bind(...params).all();
        return ok(results);
      }

      if (base === 'auth') {
        // POST /api/auth/register
        if (id === 'register' && method === 'POST') {
          const { username, password, display_name } = await parseBody(request) as { username?: string; password?: string; display_name?: string };
          if (!username || !password) return err('username and password are required');
          if ((username as string).length < 3) return err('Username must be at least 3 characters');
          if ((password as string).length < 6) return err('Password must be at least 6 characters');

          const existing = await db.prepare('SELECT id FROM users WHERE username = ?').bind(username).first();
          if (existing) return err('Username already taken', 409);

          const salt = generateSalt();
          const hash = await hashPassword(password as string, salt);
          const uid = nanoid();
          await db.prepare(
            `INSERT INTO users (id, username, display_name, password_hash, password_salt, language, app_mode)
             VALUES (?, ?, ?, ?, ?, 'vi', 'adult')`
          ).bind(uid, username, display_name || username, hash, salt).run();

          const user = await db.prepare('SELECT id, username, display_name, email, xp, level, streak, coins, language, app_mode FROM users WHERE id = ?').bind(uid).first();
          return ok(user);
        }

        // POST /api/auth/login
        if (id === 'login' && method === 'POST') {
          const { username, password } = await parseBody(request) as { username?: string; password?: string };
          if (!username || !password) return err('username and password are required');

          const user = await db.prepare(
            'SELECT id, username, display_name, email, xp, level, streak, coins, language, app_mode, password_hash, password_salt FROM users WHERE username = ?'
          ).bind(username).first<{ id: string; username: string; display_name: string; email: string; xp: number; level: number; streak: number; coins: number; language: string; app_mode: string; password_hash: string | null; password_salt: string | null }>();

          if (!user) return err('Invalid username or password', 401);
          if (!user.password_hash || !user.password_salt) return err('Account has no password set. Please reset your password.', 401);

          const hash = await hashPassword(password as string, user.password_salt);
          if (hash !== user.password_hash) return err('Invalid username or password', 401);

          const { password_hash: _h, password_salt: _s, ...safeUser } = user;
          return ok(safeUser);
        }

        // POST /api/auth/set-password  (for existing anonymous accounts to claim ownership)
        if (id === 'set-password' && method === 'POST') {
          const { user_id, password } = await parseBody(request) as { user_id?: string; password?: string };
          if (!user_id || !password) return err('user_id and password are required');
          if ((password as string).length < 6) return err('Password must be at least 6 characters');

          const user = await db.prepare('SELECT id, password_hash FROM users WHERE id = ?').bind(user_id).first<{ id: string; password_hash: string | null }>();
          if (!user) return notFound('User');
          if (user.password_hash) return err('Password already set. Use login instead.', 409);

          const salt = generateSalt();
          const hash = await hashPassword(password as string, salt);
          await db.prepare("UPDATE users SET password_hash = ?, password_salt = ?, updated_at = datetime('now') WHERE id = ?")
            .bind(hash, salt, user_id).run();
          return ok({ message: 'Password set successfully' });
        }

        // GET /api/auth/google  — redirect to Google OAuth
        if (id === 'google' && !sub && method === 'GET') {
          const clientId = env.GOOGLE_CLIENT_ID;
          if (!clientId) return err('Google OAuth not configured', 503);
          const originApp = url.searchParams.get('app_url') || env.APP_URL || request.headers.get('referer')?.split('/').slice(0,3).join('/') || 'http://localhost:3000';
          const redirectUri = `${new URL(request.url).origin}/api/auth/google/callback`;
          const params = new URLSearchParams({
            client_id: clientId,
            redirect_uri: redirectUri,
            response_type: 'code',
            scope: 'openid email profile',
            access_type: 'online',
            state: originApp,  // URLSearchParams handles encoding automatically
          });
          return Response.redirect(`https://accounts.google.com/o/oauth2/v2/auth?${params}`, 302);
        }

        // GET /api/auth/google/callback  — handle OAuth callback
        if (id === 'google' && sub === 'callback' && method === 'GET') {
          const clientId = env.GOOGLE_CLIENT_ID;
          const clientSecret = env.GOOGLE_CLIENT_SECRET;
          const code = url.searchParams.get('code');
          const errorParam = url.searchParams.get('error');
          const stateParam = url.searchParams.get('state');
          const appUrl = stateParam || (env.APP_URL || 'http://localhost:3000');

          if (!code) {
            return Response.redirect(`${appUrl}/auth-callback?error=${encodeURIComponent(errorParam || 'no_code')}`, 302);
          }

          const redirectUri = `${new URL(request.url).origin}/api/auth/google/callback`;

          // Exchange code for tokens
          const tokenRes = await fetch('https://oauth2.googleapis.com/token', {
            method: 'POST',
            headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
            body: new URLSearchParams({
              code, client_id: clientId, client_secret: clientSecret,
              redirect_uri: redirectUri, grant_type: 'authorization_code',
            }),
          });
          const tokenData = await tokenRes.json() as { access_token?: string; error?: string };
          if (!tokenData.access_token) {
            return Response.redirect(`${appUrl}/auth-callback?error=token_exchange_failed`, 302);
          }

          // Get user info from Google
          const userInfoRes = await fetch('https://www.googleapis.com/oauth2/v3/userinfo', {
            headers: { Authorization: `Bearer ${tokenData.access_token}` },
          });
          const googleUser = await userInfoRes.json() as { sub: string; name: string; email: string; picture?: string };

          // Find or create user
          let dbUser = await db.prepare('SELECT id, username FROM users WHERE google_id = ?').bind(googleUser.sub).first<{ id: string; username: string }>();
          if (dbUser) {
            // Returning Google user — always refresh display_name and avatar from Google
            await db.prepare("UPDATE users SET display_name = ?, avatar_url = COALESCE(?, avatar_url), updated_at = datetime('now') WHERE id = ?")
              .bind(googleUser.name, googleUser.picture || null, dbUser.id).run();
          } else {
            // Check if email matches existing user
            if (googleUser.email) {
              dbUser = await db.prepare('SELECT id, username FROM users WHERE email = ?').bind(googleUser.email).first<{ id: string; username: string }>();
              if (dbUser) {
                // Link Google ID to existing account — always update display_name from Google
                await db.prepare("UPDATE users SET google_id = ?, display_name = ?, avatar_url = COALESCE(?, avatar_url), updated_at = datetime('now') WHERE id = ?")
                  .bind(googleUser.sub, googleUser.name, googleUser.picture || null, dbUser.id).run();
              }
            }
            if (!dbUser) {
              // Create new user
              const uid = nanoid();
              const baseUsername = googleUser.email ? googleUser.email.split('@')[0] : `user_${nanoid().slice(0,6)}`;
              // Ensure username is unique
              const existing = await db.prepare('SELECT id FROM users WHERE username = ?').bind(baseUsername).first();
              const username = existing ? `${baseUsername}_${nanoid().slice(0,4)}` : baseUsername;
              await db.prepare(
                `INSERT INTO users (id, username, display_name, email, avatar_url, google_id, language, app_mode)
                 VALUES (?, ?, ?, ?, ?, ?, 'vi', 'adult')`
              ).bind(uid, username, googleUser.name, googleUser.email || null, googleUser.picture || null, googleUser.sub).run();
              dbUser = { id: uid, username };
            }
          }

          // Pass display_name in redirect so frontend can use it immediately without extra DB fetch
          const encodedName = encodeURIComponent(googleUser.name || '');
          return Response.redirect(`${appUrl}/auth-callback?uid=${dbUser.id}&method=google&display_name=${encodedName}`, 302);
        }
      }

      return err('Not found', 404);
    } catch (e) {
      console.error(e);
      return err(`Internal server error: ${(e as Error).message}`, 500);
    }
  },
} satisfies ExportedHandler<Env>;
