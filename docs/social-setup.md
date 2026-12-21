# Social setup

Database: Supabase project **el-borot-hamayim-db** (`ookyyfozllqsxtttllhi`, eu-central-1). Migrations in `supabase/migrations/` are applied.

Environment (Vercel → Project → Settings → Environment Variables), set for Production, Preview and Development:
- `NEXT_PUBLIC_SUPABASE_URL=https://ookyyfozllqsxtttllhi.supabase.co`
- `NEXT_PUBLIC_SUPABASE_ANON_KEY=<publishable key>` (browser-safe; access is enforced by RLS)
No service-role key is used anywhere.

## Sign-in: email + password
Registration asks for a name, an email and a password (8+ characters). The name goes to the profile through the `handle_new_user` trigger (migration `20261221000300_signup_name.sql`).

## One-time steps in the Supabase dashboard
Authentication → URL Configuration:
- **Site URL**: `https://el-borot-hamayim.vercel.app`
- **Redirect URLs**: add `https://el-borot-hamayim.vercel.app/**` and `https://*-ofriimor.vercel.app/**` (previews)

Without this, the confirmation email opens `localhost:3000`.

Optional: to let people in right after registering, without a confirmation email, turn off **Authentication → Sign In / Providers → Email → Confirm email**. The app handles both settings.

The built-in email sender is rate-limited (a few emails per hour) and meant for testing. For real users, set a custom SMTP sender under Authentication → Emails → SMTP Settings.

## Privacy model
- `private` (default): only you. `friends`: accepted friends and people in your rooms. `public`: anyone signed in who has your link.
- Room members always see each other's names in the member list only if their profile visibility allows it; otherwise they appear as "פרופיל פרטי".
- Shared hikes carry title, segment line, date, km and backpacks — no map, no track, no location.

Authorization was tested with three simulated users in a rolled-back transaction: strangers see no rooms, members, profiles or friendships; a requester cannot accept their own request; nobody can edit another profile or insert themselves into a room except with its code.
