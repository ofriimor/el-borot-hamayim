"use client";

/** Last resort, when even the frame of the app failed. It can't rely on the app's own styles. */
export default function GlobalError() {
  return (
    <html lang="he" dir="rtl">
      <body style={{ margin: 0, minHeight: "100vh", display: "grid", placeItems: "center", background: "#C6E3F1", color: "#253C40", fontFamily: "system-ui, sans-serif", textAlign: "center" }}>
        <title>אל בורות המים</title>
        <main style={{ padding: 24 }}>
          <h1 style={{ fontSize: 28 }}>משהו נתקע</h1>
          <p>היומן שלכם שמור במכשיר.</p>
          <button onClick={() => location.assign("/")} style={{ marginTop: 16, minHeight: 52, padding: "0 32px", border: 0, borderRadius: 26, background: "#D34C5B", color: "#fff", fontSize: 17, fontWeight: 700 }}>
            פתיחה מחדש
          </button>
        </main>
      </body>
    </html>
  );
}
