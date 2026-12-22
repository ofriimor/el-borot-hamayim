import type { Metadata } from "next";

export const metadata: Metadata = { title: "מה אנחנו שומרים", description: "מה נשמר באפליקציה, איפה, ואיך מורידים או מוחקים." };
export default function Layout({ children }: { children: React.ReactNode }) {
  return children;
}
