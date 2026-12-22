import type { Metadata } from "next";

export const metadata: Metadata = { title: "השבילים", description: "מסלולי יום ושבילים ארוכים ברחבי הארץ, עם אורך, עלייה, קושי וסימון שבילים לפי סדר ההליכה." };
export default function Layout({ children }: { children: React.ReactNode }) {
  return children;
}
