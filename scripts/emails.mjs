/**
 * Writes the emails people get from the site to docs/email/, all from one layout, plus subjects.json.
 * They are used in Supabase (Authentication → Emails → Templates); see docs/social-setup.md.
 * usage: node scripts/emails.mjs
 */
import { writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

const SITE = "https://el-borot-hamayim.vercel.app";
const OUT = fileURLToPath(new URL("../docs/email/", import.meta.url));

// key: the name Supabase gives the template
export const EMAILS = {
  recovery: {
    subject: "סיסמה חדשה לדרכון שלך",
    title: "בוחרים סיסמה חדשה",
    text: "קיבלנו בקשה לאיפוס הסיסמה באל בורות המים. לחיצה על הכפתור תפתח את האתר, ושם אפשר לבחור סיסמה חדשה.",
    button: "לבחירת סיסמה",
    foot: "הקישור עובד פעם אחת ולזמן קצר. לא ביקשתם לאפס סיסמה? אפשר להתעלם מהמייל, והסיסמה תישאר כמו שהיא.",
  },
  confirmation: {
    subject: "ברוכים הבאים לאל בורות המים",
    title: "עוד צעד אחד ויוצאים לדרך",
    text: "לחיצה על הכפתור תאשר את כתובת המייל ותפתח את הדרכון שלכם.",
    button: "אישור וכניסה",
    foot: "לא נרשמתם? אפשר להתעלם מהמייל.",
  },
  magic_link: {
    subject: "הכניסה שלך לאל בורות המים",
    title: "הדרכון מחכה לכם",
    text: "לחיצה על הכפתור תכניס אתכם לאתר, בלי סיסמה.",
    button: "כניסה לדרכון",
    foot: "הקישור עובד פעם אחת ולזמן קצר. לא ביקשתם להיכנס? אפשר להתעלם מהמייל.",
  },
  email_change: {
    subject: "אישור כתובת המייל החדשה",
    title: "מאשרים את הכתובת החדשה",
    text: "ביקשתם להחליף את כתובת המייל של הדרכון. לחיצה על הכפתור תאשר את ההחלפה.",
    button: "אישור הכתובת",
    foot: "לא ביקשתם להחליף כתובת? אל תלחצו על הכפתור, והכתובת תישאר כמו שהיא.",
  },
  invite: {
    subject: "הזמנה לאל בורות המים",
    title: "הוזמנתם לטייל",
    text: "מחכה לכם דרכון טיולים באל בורות המים. לחיצה על הכפתור תפתח אותו.",
    button: "לפתיחת הדרכון",
    foot: "לא ציפיתם להזמנה? אפשר להתעלם מהמייל.",
  },
  reauthentication: {
    subject: "קוד האימות שלך",
    title: "קוד האימות שלך",
    text: "זה הקוד להמשך הפעולה באתר:",
    code: true,
    foot: "הקוד תקף לזמן קצר. לא ביקשתם קוד? אפשר להתעלם מהמייל, ולא למסור את הקוד לאף אחד.",
  },
};

const FONT = "Borot,'Arial Hebrew',Arial,sans-serif";

/** Tables and inline styles, because that is what every mail app draws the same way. */
export const html = (m) => `<!doctype html>
<html lang="he" dir="rtl">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="color-scheme" content="light only">
<meta name="supported-color-schemes" content="light only">
<title>${m.subject}</title>
<style>
:root{color-scheme:light only}
@font-face{font-family:Borot;src:url(${SITE}/fonts/borot-400.woff2) format("woff2");font-weight:400}
@font-face{font-family:Borot;src:url(${SITE}/fonts/borot-800.woff2) format("woff2");font-weight:800}
</style>
</head>
<body style="margin:0;padding:0;background:#C6E3F1">
<div style="display:none;max-height:0;overflow:hidden">${m.text}</div>
<table role="presentation" dir="rtl" width="100%" cellpadding="0" cellspacing="0" border="0" bgcolor="#C6E3F1" style="background:#C6E3F1">
<tr><td align="center" style="padding:0 0 40px">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="max-width:560px">
<tr><td><img src="${SITE}/brand/email-header.png" width="560" alt="אל בורות המים" style="display:block;width:100%;height:auto;border:0;font:800 28px ${FONT};color:#253C40;text-align:center"></td></tr>
<tr><td align="center" bgcolor="#F4F0E6" style="background:#F4F0E6;border-radius:0 0 32px 32px;padding:20px 28px 36px;text-align:center">
<h1 style="margin:0;font:800 28px/1.25 ${FONT};color:#253C40">${m.title}</h1>
<p style="margin:12px auto 0;max-width:400px;font:400 17px/1.6 ${FONT};color:#253C40">${m.text}</p>
${
  m.code
    ? `<p dir="ltr" style="margin:24px 0 0;font:800 36px/1.2 Arial,sans-serif;letter-spacing:8px;color:#A93947">{{ .Token }}</p>`
    : `<table role="presentation" align="center" cellpadding="0" cellspacing="0" border="0" style="margin:26px auto 0"><tr><td align="center" bgcolor="#D34C5B" style="background:#D34C5B;border-radius:999px"><a href="{{ .ConfirmationURL }}" style="display:inline-block;padding:16px 40px;font:800 18px/1.2 ${FONT};color:#FFFFFF;text-decoration:none">${m.button}</a></td></tr></table>`
}
<p style="margin:28px auto 0;max-width:380px;font:400 14px/1.6 ${FONT};color:#4F6466">${m.foot}</p>
</td></tr>
<tr><td align="center" style="padding:22px 28px 0;font:400 14px/1.6 ${FONT};color:#3E5254;text-align:center"><a href="${SITE}" style="color:#3E5254;text-decoration:none">אל בורות המים · דרכון הטיולים של ישראל</a></td></tr>
</table>
</td></tr>
</table>
</body>
</html>
`;

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  for (const [k, m] of Object.entries(EMAILS)) writeFileSync(`${OUT}${k}.html`, html(m));
  writeFileSync(`${OUT}subjects.json`, JSON.stringify(Object.fromEntries(Object.entries(EMAILS).map(([k, m]) => [k, m.subject])), null, 2) + "\n");
}
