# Social setup

Database: Supabase project **el-borot-hamayim-db** (`ookyyfozllqsxtttllhi`, eu-central-1). Migrations in `supabase/migrations/` are applied.

Environment (Vercel → Project → Settings → Environment Variables), set for Production, Preview and Development:
- `NEXT_PUBLIC_SUPABASE_URL=https://ookyyfozllqsxtttllhi.supabase.co`
- `NEXT_PUBLIC_SUPABASE_ANON_KEY=<publishable key>` (browser-safe; access is enforced by RLS)
The service-role key is used only inside the `signup` edge function, where Supabase injects it. It is never in the app or in this repository.

## Sign-in: email + password
Registration asks for a name, an email and a password (8+ characters). The name goes to the profile through the `handle_new_user` trigger, which also gives every profile a handle for invitations.

**Sign-up goes through the edge function `supabase/functions/signup`.** Supabase's built-in mailer only delivers to members of the project's team, so nobody else could confirm an address and enter. The function creates an account that works right away, never touches an existing account, and is limited to 8 sign-ups an hour per (hashed) IP and 300 a day.

> The function does **not** verify that the address belongs to the person signing up. Once a real SMTP sender is configured, delete the function: the app falls back to Supabase's normal sign-up with a confirmation email.

**Forgotten password**: "שכחתי סיסמה" emails a link that opens `/social` with a new-password form. Until SMTP is configured, only project-team addresses receive it.

## One-time steps in the Supabase dashboard
Authentication → URL Configuration:
- **Site URL**: `https://el-borot-hamayim.vercel.app`
- **Redirect URLs**: add `https://el-borot-hamayim.vercel.app/**` and `https://*-ofriimor.vercel.app/**` (previews)

Without this, emailed links open `localhost:3000`.

For real users, set a custom SMTP sender under Authentication → Emails → SMTP Settings.

## Privacy model
- `friends` (default): accepted friends and people in your rooms. `private`: only you. `public`: anyone signed in who has your link.
- Room members always see each other's names in the member list only if their profile visibility allows it; otherwise they appear as "פרופיל פרטי".
- Friends see totals only: backpacks, km, routes, regions and medals.
- **Journal backup** (`journals`, `src/lib/sync.ts`): when signed in, a copy of the journal is kept in a row only its owner can read. Photos and GPS tracks stay on the device.
- Shared hikes carry title, segment line, date, km and backpacks — no map, no track, no location.

Authorization was tested with three simulated users in a rolled-back transaction: strangers see no rooms, members, profiles or friendships; a requester cannot accept their own request; nobody can edit another profile or insert themselves into a room except with its code.
