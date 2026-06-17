# Schedule poll

A private scheduling poll, like a calendar-based Doodle: create a poll with candidate dates, share the link, people tap the dates that work for them.

## 1. Supabase setup (database)

1. Go to supabase.com and create a free account and a new project.
2. Open the SQL Editor (left sidebar) and run the contents of `schema.sql` in this folder. That creates the `polls` table.
3. Go to Project Settings -> API Keys. Copy the Project URL (near the top of the page) and the **Publishable key** (starts with `sb_publishable_...`) from the "Publishable key" section. Don't use the secret key — that one is server-only and is blocked from browser use.

## 2. Local setup

1. Copy `.env.example` to `.env`.
2. Fill in the two values from Supabase:
   ```
   VITE_SUPABASE_URL=https://your-project-ref.supabase.co
   VITE_SUPABASE_PUBLISHABLE_KEY=sb_publishable_your-key-here
   ```
3. Install dependencies and run locally to test:
   ```
   npm install
   npm run dev
   ```
   This opens at http://localhost:5173. Try creating a poll and confirm it saves (check the Table Editor in Supabase to see the row appear).

## 3. Deploy to Vercel

1. Push this folder to a GitHub repo (create a new repo on github.com, then from this folder):
   ```
   git init
   git add .
   git commit -m "Initial commit"
   git branch -M main
   git remote add origin https://github.com/YOUR_USERNAME/YOUR_REPO.git
   git push -u origin main
   ```
2. Go to vercel.com, sign up (GitHub login is easiest), click "Add New Project", and import the repo you just pushed.
3. Vercel will detect it's a Vite app automatically. Before clicking Deploy, open "Environment Variables" and add the same two values from your `.env`:
   - `VITE_SUPABASE_URL`
   - `VITE_SUPABASE_PUBLISHABLE_KEY`
4. Click Deploy. After a minute you'll get a real URL like `your-poll.vercel.app`.

## 4. Using it

- Visit your Vercel URL, click "Create a new poll," pick dates, and create it.
- It redirects to a URL like `your-poll.vercel.app/k3p9xr2q` — that's the link to share.
- Anyone who opens that link can add their name and tap their available dates.
- The poll creator sees a "You created this poll" badge and can remove individual responses if needed (this is stored in their browser, tied to that device/browser only).

## Notes on privacy

This is unlisted, not password protected. Anyone who has the link can view and submit responses for that poll. Don't put sensitive information in poll titles.

Supabase's free tier pauses projects after 7 days with no activity. If your poll goes quiet for a week, you may need to go to the Supabase dashboard and click "Restore" on the project before the link works again.
