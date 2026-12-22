/**
 * Opens an account that can be used right away.
 *
 * The project's built-in mailer only reaches the project's own team, so a confirmation email would lock
 * everyone else out. This creates the account already confirmed; the app then signs in with the password.
 * The address is therefore NOT verified. It never changes an existing account, and it is rate limited.
 * Once a real SMTP sender is set up, delete this function: the app falls back to the normal emailed sign-up.
 */
import { createClient } from "npm:@supabase/supabase-js@2";

const HEADERS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Content-Type": "application/json",
};
const reply = (status: number, body: unknown) => new Response(JSON.stringify(body), { status, headers: HEADERS });
const PER_HOUR = 8; // one address
const PER_DAY = 300; // everyone together

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: HEADERS });
  if (req.method !== "POST") return reply(405, { error: "method" });

  const body = await req.json().catch(() => null);
  const email = String(body?.email ?? "").trim().toLowerCase();
  const password = String(body?.password ?? "");
  const name = String(body?.name ?? "").trim().slice(0, 40);
  if (email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) return reply(400, { error: "email" });
  if (password.length < 8 || password.length > 72) return reply(400, { error: "password" });
  if (!name) return reply(400, { error: "name" });

  // Once people can prove who they are (SMS or Google), this unverified way in closes by itself. With Google on it
  // would also be unsafe: someone could open an account on another person's address and wait for them to join it.
  const settings = await fetch(`${Deno.env.get("SUPABASE_URL")}/auth/v1/settings`, { headers: { apikey: Deno.env.get("SUPABASE_ANON_KEY")! } })
    .then((r) => r.json())
    .catch(() => null);
  if (!settings) return reply(503, { error: "unavailable" });
  if ((settings.external?.phone === true && settings.phone_autoconfirm !== true) || settings.external?.google === true) return reply(403, { error: "phone" });

  const secret = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
  const admin = createClient(Deno.env.get("SUPABASE_URL")!, secret, { auth: { persistSession: false } });

  const ip = (req.headers.get("cf-connecting-ip") ?? (req.headers.get("x-forwarded-for") ?? "").split(",")[0]).trim() || "unknown";
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(`${secret.slice(-24)}:${ip}`));
  const who = [...new Uint8Array(digest)].slice(0, 12).map((b) => b.toString(16).padStart(2, "0")).join("");
  const ago = (h: number) => new Date(Date.now() - h * 3600_000).toISOString();
  await admin.from("signup_attempts").delete().lt("created_at", ago(24));
  const [mine, all] = await Promise.all([
    admin.from("signup_attempts").select("id", { count: "exact", head: true }).eq("who", who).gte("created_at", ago(1)),
    admin.from("signup_attempts").select("id", { count: "exact", head: true }).gte("created_at", ago(24)),
  ]);
  if (mine.error || all.error) return reply(503, { error: "unavailable" });
  if ((mine.count ?? 0) >= PER_HOUR || (all.count ?? 0) >= PER_DAY) return reply(429, { error: "rate" });
  await admin.from("signup_attempts").insert({ who });

  const { error } = await admin.auth.admin.createUser({ email, password, email_confirm: true, user_metadata: { display_name: name } });
  if (error) {
    if (error.code === "email_exists" || /already/i.test(error.message)) return reply(409, { error: "exists" });
    if (error.code === "weak_password") return reply(400, { error: "password" });
    return reply(500, { error: "unavailable" });
  }
  return reply(200, { ok: true });
});
