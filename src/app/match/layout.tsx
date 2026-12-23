import type { Metadata } from "next";

export const metadata: Metadata = { title: "Nomi, עוזרת הטיולים", description: "ספרו מאיפה יוצאים, מתי ומה בא לכם לראות, ונמצא מסלול שמתאים לכם ולמזג האוויר." };
export default function Layout({ children }: { children: React.ReactNode }) {
  return children;
}
