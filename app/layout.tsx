import type { Metadata } from "next";
import "./globals.css";
import "./premium.css";
import "./lms.css";
import "./catalogue.css";
import "./home.css";

export const metadata: Metadata = {
  title: {default:"Tech Adivas · Engineering What's Next", template:"%s · Tech Adivas"},
  description: "Business-first software engineering, AI and cloud solutions from Tech Adivas.",
  metadataBase: new URL(process.env.SITE_URL || "https://tech-adivas-future.orange-lotus-3716.chatgpt.site"),
  openGraph: {title:"Tech Adivas · Engineering What's Next",description:"Follow your vision. Build dependable software and useful AI workflows.",type:"website"},
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body className="antialiased">{children}</body>
    </html>
  );
}
