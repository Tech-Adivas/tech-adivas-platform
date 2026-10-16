import {FormErrorFocus} from './form-focus';
import {ErrorShield} from './error-shield';
import {FormMarks} from './form-marks';
import type { Metadata } from "next";
import "./display-fonts.css";
import "./globals.css";
import "./premium.css";
import "./lms.css";
import "./catalogue.css";
import "./home.css";
import "./portal.css";
import "./staff.css";
import "./shell.css";
import "./ds.css";
import "./corp.css";
import "./rhythm.css";
import "./lines.css";
import "./school-home.css";
import "./corp-refresh.css";
import "./resume.css";
import "./dark.css";
import "./dark-hand.css";
import "./ui-audit.css";
import "./header.css";
import {isCorporate, rootMeta} from "@/lib/seo";

// Sets the saved (or device) colour theme before the page paints, so there is no flash. The corporate website stays light.
const THEME_INIT = "(function(){try{var e=document.documentElement;if(e.dataset.surface==='corporate'||/^\\/(services|readiness|contact|privacy|engineering)?\\/?$/.test(location.pathname))return;var t=localStorage.getItem('adivas-theme');var d=t==='dark'||(t!=='light'&&matchMedia('(prefers-color-scheme: dark)').matches);if(d)e.dataset.theme='dark'}catch(x){}})()";

// The site address (canonical links, share cards, structured data) comes from the environment at run time. One image serves two websites, so pages must
// not be pre-built with whatever address was present at build time.
export const dynamic = "force-dynamic";
export const metadata: Metadata = rootMeta();

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" data-surface={isCorporate() ? "corporate" : "education"} suppressHydrationWarning>
      <head><script dangerouslySetInnerHTML={{__html: THEME_INIT}} /></head>
      <body className="antialiased"><ErrorShield />{children}<FormErrorFocus /><FormMarks /></body>
    </html>
  );
}
