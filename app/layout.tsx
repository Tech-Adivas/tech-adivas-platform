import {FormErrorFocus} from './form-focus';
import {ErrorShield} from './error-shield';
import {FormMarks} from './form-marks';
import {SkinSwitcher} from './skin-switcher';
import type { Metadata } from "next";
// Global styles: one entry so the cascade order is fixed. See docs/adivas/CSS.md before adding a rule.
import "./styles/index.css";
import {isCorporate, rootMeta} from "@/lib/seo";
import {isTcps} from "@/lib/sites";

// Sets the saved (or device) colour theme before the page paints, so there is no flash. The corporate website stays light.
const THEME_INIT = "(function(){try{var e=document.documentElement;if(e.dataset.surface==='corporate'||/^\\/(services|readiness|contact|privacy|engineering)?\\/?$/.test(location.pathname))return;var t=localStorage.getItem('adivas-theme');var d=t==='dark'||(t!=='light'&&matchMedia('(prefers-color-scheme: dark)').matches);if(d)e.dataset.theme='dark'}catch(x){}})()";

// Whole-site skins (see styles/skins.css): ?skin=aurora|solar|flare picks one for this browser and shows the small preview bar; ?skin=preview shows the bar only. Visitors who never use ?skin= see the default.
const SKIN_INIT = "(function(){try{var e=document.documentElement;if(e.dataset.surface==='corporate')return;var q=new URLSearchParams(location.search).get('skin');if(q==='preview')localStorage.setItem('adivas-skin-preview','1');else if(/^(aurora|solar|flare)$/.test(q||'')){localStorage.setItem('adivas-skin',q);localStorage.setItem('adivas-skin-preview','1')}var s=localStorage.getItem('adivas-skin');if(/^(aurora|solar|flare)$/.test(s||'')&&s!=='aurora')e.dataset.skin=s}catch(_){}})();";

// The "Bright" theme is the default on the school site and workspace; ?theme=classic switches back to the previous look (remembered in this browser), ?theme=bright returns.
const BRAND_INIT = "(function(){try{var e=document.documentElement;if(e.dataset.surface==='corporate')return;var q=new URLSearchParams(location.search).get('theme');if(q==='bright'||q==='classic')localStorage.setItem('adivas-brand',q);if(localStorage.getItem('adivas-brand')!=='classic')e.setAttribute('data-brand','bright');}catch(_){}})();";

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
    <html lang="en" data-scroll-behavior="smooth" data-surface={isCorporate() ? "corporate" : isTcps() ? "tcps" : "education"} suppressHydrationWarning>
      <head><script dangerouslySetInnerHTML={{__html: THEME_INIT}} /><script dangerouslySetInnerHTML={{__html: BRAND_INIT}} /><script dangerouslySetInnerHTML={{__html: SKIN_INIT}} /></head>
      <body className="antialiased"><ErrorShield />{children}<FormErrorFocus /><FormMarks /><SkinSwitcher /></body>
    </html>
  );
}
