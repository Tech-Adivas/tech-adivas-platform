import type { Metadata } from "next";
import "./globals.css";
import "./premium.css";
import "./lms.css";
import "./director.css";
import "./refinements.css";
import {TextPreferences} from "./navigation";

export const metadata: Metadata = {
  title: {default:"Tech Adivas · Engineering What's Next", template:"%s · Tech Adivas"},
  description: "Software, AI automation and cloud engineering built around your business goals. Discuss your application, workflow or modernisation challenge with Tech Adivas.",
  icons:{icon:"/favicon.svg"},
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
      <body className="antialiased"><TextPreferences/>{children}</body>
    </html>
  );
}
