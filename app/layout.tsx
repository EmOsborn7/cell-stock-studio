import type { Metadata } from "next";
export const metadata: Metadata = { title: "Cell Stock Studio", description: "Shared cell-stock inventory" };
export default function RootLayout({ children }: { children: React.ReactNode }) {
  return <html lang="en"><body>{children}</body></html>;
}
