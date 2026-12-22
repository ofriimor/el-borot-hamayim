/**
 * Called once a day by Vercel (vercel.json). The free database plan pauses a project that nobody used for a week;
 * one tiny question a day keeps sign-in and backups working through quiet periods. Returns no data.
 */
export const dynamic = "force-dynamic";

export async function GET() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL,
    key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!url || !key) return Response.json({ ok: false }, { status: 503 });
  const ok = await fetch(`${url}/rest/v1/rpc/alive`, { method: "POST", headers: { apikey: key, "Content-Type": "application/json" }, body: "{}", cache: "no-store", signal: AbortSignal.timeout(8000) })
    .then((r) => r.ok)
    .catch(() => false);
  return Response.json({ ok }, { status: ok ? 200 : 502 });
}
