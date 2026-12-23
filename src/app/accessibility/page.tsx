import Link from "next/link";
import { Card, PlainPage } from "@/components/Plain";

/** What works and what does not yet. It claims no standard, because nobody has certified one. */
export default function AccessibilityPage() {
  return (
    <PlainPage title="נגישות">
      <Card title="מה עובד">אפשר להפעיל את האתר במקלדת, הכפתורים והתמונות החשובות מתוארים לקוראי מסך, הטקסט גדל עם הגדרות הדפדפן, והתנועה נעצרת אם ביקשתם פחות תנועה במכשיר.</Card>
      <Card title="מה עדיין חסר">המפה עצמה קשה לשימוש עם קורא מסך, ולכן כל המסלולים מופיעים גם ברשימה. בחלק מהמקומות טקסט לבן על ירוק פחות בולט מהרצוי. האתר עוד לא עבר בדיקה של מורשה נגישות.</Card>
      <Card title="נתקלתם בבעיה">
        <Link href="/contact" className="link">
          ספרו לנו
        </Link>{" "}
        מה לא עבד ובאיזה מכשיר, ונתקן. עודכן ב־23.12.2026.
      </Card>
    </PlainPage>
  );
}
