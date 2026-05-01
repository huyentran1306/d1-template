You are a senior backend architect.

I have a Cloudflare Worker project already connected to a D1 database (env.DB is available).

Your task is to design and implement a backend for a gamified English learning application.

Worker domain: https://d1-template.trann46698.workers.dev/
Worker code ở đây: /Users/pro/worker-db
---

## 🧠 STEP 1 — Analyze Requirements

Analyze the system and determine what data should be stored.

### Features:

1. User system:
- Users have username
- Users have level (LV)
- Users have total points (score)
- Users have created date

2. Vocabulary learning:
- Users learn vocabulary
- Each word has meaning and example
- Users can mark "known" or "unknown"

3. Quiz system:
- Users take quizzes
- Each quiz gives score
- Scores contribute to total points

4. Gamification:
- Level system (based on total points)
- Rewards (users can earn rewards)
- Points accumulation

5. History tracking:
- Track user activities:
  - learned word
  - quiz taken
  - reward received

6. Statistics:
- total learned words
- total points
- level
- quiz stats

---

## 🗄️ STEP 2 — Database Design

Based on the above:
Dựa vào cấu trúc của 4 project phân tích detail đẻ ra đuọc database schema
- /Users/pro/Coding/study-en -> app học ngôn ngữ trên web
- /Users/pro/study-en-mobile -> app học ngôn ngữ trên điện thoại
- /Users/pro/personal-life-management-mobile -> app cá nhân trên điện thoại
- /Users/pro/personal-life-management -> app cá nhân trên web

Review lại code hiện tại phần nào đang hard và đang lưu ở local stograge thì sẽ thiết kế DB. các phần đang mock data cũng vậy luôn. làm sao để user access ở đâu cũng sẽ thấy dữ liệu của mình

Phải design làm sao để app của web và mobile dùng chung api cũng như schema nhé
---

## 📊 IMPORTANT CONSIDERATIONS

- Level should be derived from points OR stored (explain choice)
- History table should be generic (activity log)
- Reward system should be flexible (future extension)

---

## 🧾 OUTPUT SQL

Provide:

### 1. CREATE TABLE scripts

### 2. SEED DATA:
- At least 20 vocabulary items
- Some sample rewards
- Optional sample users

---

## 🔌 STEP 3 — API DESIGN

Design APIs:
Thiết kế các api để đủ thực hiện các thao tác từ web cũng như app

sample
- POST /api/user → create user
- GET /api/vocab → get vocab list
- POST /api/progress → save learning result
- POST /api/quiz → submit quiz
- GET /api/stats → user stats
- GET /api/history → activity history
- GET /api/rewards → list rewards
- POST /api/reward/claim → claim reward

Explain how each API interacts with DB.

---

## ⚙️ STEP 4 — IMPLEMENTATION

Implement Cloudflare Worker:

Requirements:
- Use env.DB (D1)
- Use prepared statements (.bind())
- Use .run(), .all(), .first()
- Validate input
- Handle errors
- Return JSON

---

## 🌐 STEP 5 — CORS

Enable:
Access-Control-Allow-Origin: *

---

## 🧱 STEP 6 — CODE QUALITY

- Clean routing
- Service layer functions
- Reusable helpers
- Maintainable structure

---

## 📦 FINAL OUTPUT

1. Data analysis
2. Schema explanation
3. SQL create tables
4. SQL seed data
5. API design
6. Full Worker code
-> sau khi xong step này dừng lại confirm qua mcp feedback xem ok thì sẽ puhs code lên deploy trước phần này
7. sau khi db ok -> Change code on web, app sử dụng api thay vì thử dụng hard data
- 
---

## ⚠️ IMPORTANT

- Do NOT overcomplicate
- Prefer simple but extensible design
- Make it feel like a real product backend (Duolingo-like)