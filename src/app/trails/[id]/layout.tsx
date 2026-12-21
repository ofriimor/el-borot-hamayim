/** The page is drawn on the device, so its shell is static: links to it are fetched ahead and open at once. */
export const dynamic = "force-static";
export const generateStaticParams = () => [];
export default function Layout({ children }: { children: React.ReactNode }) {
  return children;
}
