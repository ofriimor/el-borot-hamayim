# Social setup

Database: Supabase project **el-borot-hamayim-db** (`ookyyfozllqsxtttllhi`, eu-central-1). Migrations in `supabase/migrations/` are applied.

Environment (Vercel → Project → Settings → Environment Variables), set for Production, Preview and Development:
- `NEXT_PUBLIC_SUPABASE_URL=https://ookyyfozllqsxtttllhi.supabase.co`
- `NEXT_PUBLIC_SUPABASE_ANON_KEY=<publishable key>` (browser-safe; access is enforced by RLS)
The service-role key is used only inside the `signup` edge function, where Supabase injects it. It is never in the app or in this repository.

## Sign-in without a password (free)
**Passkeys** (fingerprint or face): Supabase → Authentication → Passkeys → enable, with
- RP ID `el-borot-hamayim.vercel.app`
- RP name `אל בורות המים`
- Origin `https://el-borot-hamayim.vercel.app`

A person signs in once with email or Google, then adds a passkey under "הפרופיל והפרטיות שלי".

**Google**: Authentication → Sign In / Providers → Google, with an OAuth client from Google Cloud. Redirect URI: `https://ookyyfozllqsxtttllhi.supabase.co/auth/v1/callback`. Google verifies the address, so once it is on the app closes new email sign-ups.

Both buttons appear by themselves once enabled; no release is needed.

## Staying awake
Free Supabase projects pause after a week without use. `vercel.json` calls `/api/alive` once a day, which makes one small database request.

## Sign-in with a phone number
The app asks for a number and a 6-digit code sent by SMS **as soon as the project can send texts**. It reads the public `/auth/v1/settings`, so no release is needed. Until then it shows email + password.

To turn it on: Supabase → Authentication → Sign In / Providers → **Phone** → enable, pick an SMS provider (such as Twilio) and paste its keys there. The provider charges per message.
- Leave **Enable phone confirmations** on. With it off anyone could claim any number, so the app keeps phone sign-in hidden.
- Keep the code length at 6. Under Authentication → Rate Limits set a low hourly SMS limit, and at the provider allow **Israel only**: the app itself sends to Israeli mobiles only, but the API can be called directly.
- CAPTCHA (Authentication → Attack Protection) needs a widget in the app, which is not built yet. Do not switch it on before that.

Once it is on, new email accounts through the app are closed (the `signup` function refuses them). Existing accounts keep working through "נרשמתי עם אימייל" and can add a number under "הפרופיל והפרטיות שלי".

## Sign-in: email + password
Registration asks for a name, an email and a password (8+ characters). The name goes to the profile through the `handle_new_user` trigger, which also gives every profile a random handle. The handle is only the token inside the invite link; the app never shows it or asks for it.

**Sign-up goes through the edge function `supabase/functions/signup`.** Supabase's built-in mailer only delivers to members of the project's team, so nobody else could confirm an address and enter. The function creates an account that works right away, never touches an existing account, and is limited to 8 sign-ups an hour per (hashed) IP and 300 a day.

> The function does **not** verify that the address belongs to the person signing up. Once a real SMTP sender is configured, delete the function: the app falls back to Supabase's normal sign-up with a confirmation email.

**Forgotten password**: "שכחתי סיסמה" emails a link that opens `/social` with a new-password form. Until SMTP is configured, only project-team addresses receive it.

## One-time steps in the Supabase dashboard
Authentication → URL Configuration:
- **Site URL**: `https://el-borot-hamayim.vercel.app`
- **Redirect URLs**: add `https://el-borot-hamayim.vercel.app/**` and `https://*-ofriimor.vercel.app/**` (previews)

Without this, emailed links open `localhost:3000`.

For real users, set a custom SMTP sender under Authentication → Emails → SMTP Settings.

**The emails themselves** are in `docs/email/`, one file per Supabase template, with the subjects in `subjects.json`. They are written by `node scripts/emails.mjs` from one layout. Paste each into Authentication → Emails → Templates, or send them through the Management API (`PATCH /v1/projects/<ref>/config/auth`, fields `mailer_templates_<name>_content` and `mailer_subjects_<name>`). The "powered by Supabase" line and the "Supabase Auth" sender name belong to the built-in mailer and go away only with a custom SMTP sender.

## Privacy model
- `friends` (default): accepted friends. `private`: only you. `public`: anyone signed in who has your link.
- The app has no rooms since 0.16.0. The `rooms` and `room_members` tables and `join_room` are still in the database, unused and empty.
- Friends see totals only: backpacks, km, routes, regions and medals.
- **Journal backup** (`journals`, `src/lib/sync.ts`): when signed in, a copy of the journal is kept in a row only its owner can read. Photos and GPS tracks stay on the device.
- Shared hikes carry title, segment line, date, km and backpacks — no map, no track, no location.

## Security
- **Two layers**: RLS decides which rows, and table grants decide which operations and columns (`20261221000800_hardening.sql`). Signed-out visitors have no access to any personal table.
- Profile photos can only be files the person uploaded to their own folder.
- `next.config.ts` sends a Content Security Policy (only the hosts the app uses), and blocks framing, MIME sniffing, camera and microphone.

Authorization was tested with three simulated users in a rolled-back transaction: strangers see no rooms, members, profiles or friendships; a requester cannot accept their own request; nobody can edit another profile or insert themselves into a room except with its code.

## Naomi (Gemini)
Supabase → Edge Functions → Secrets → add `GEMINI_API_KEY`. The conversation and the voice switch on by themselves; no release is needed. Without the key a local parser answers simple typed requests and the microphone is hidden.

Gemini counts its quota per Google Cloud project, not per key. To give Naomi a quota of her own, create the key in a project that no other app uses.

 `GEMINI_MODEL` optionally picks another model. Limits (90 requests an hour per address, 1,500 a day in total) are at the top of `supabase/functions/guide/index.ts`.
