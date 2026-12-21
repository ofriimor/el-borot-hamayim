# Social setup

Database: Supabase project **el-borot-hamayim-db** (`ookyyfozllqsxtttllhi`, eu-central-1). Migrations in `supabase/migrations/` are applied.

Environment (Vercel → Project → Settings → Environment Variables), set for Preview and Development:
- `NEXT_PUBLIC_SUPABASE_URL=https://ookyyfozllqsxtttllhi.supabase.co`
- `NEXT_PUBLIC_SUPABASE_ANON_KEY=<publishable key>` (browser-safe; access is enforced by RLS)
Add the same two for **Production** when the branch is merged. No service-role key is used anywhere.

## Required one-time step in the Supabase dashboard (sign-in links)
Authentication → URL Configuration:
- **Site URL**: `https://el-borot-hamayim.vercel.app`
- **Redirect URLs**: add `https://el-borot-hamayim.vercel.app/**` and `https://*-ofriimor.vercel.app/**` (previews)

Without this, the emailed sign-in link opens `localhost:3000`.

The built-in email sender is rate-limited (a few emails per hour) and meant for testing. For real users, set a custom SMTP sender under Authentication → Emails → SMTP Settings.

## Privacy model
- `private` (default): only you. `friends`: accepted friends and people in your rooms. `public`: anyone signed in who has your link.
- Room members always see each other's names in the member list only if their profile visibility allows it; otherwise they appear as "פרופיל פרטי".
- Shared hikes carry title, segment line, date, km and backpacks — no map, no track, no location.

Authorization was tested with three simulated users in a rolled-back transaction: strangers see no rooms, members, profiles or friendships; a requester cannot accept their own request; nobody can edit another profile or insert themselves into a room except with its code.
