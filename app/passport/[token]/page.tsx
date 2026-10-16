import type {Metadata} from 'next';
import {database} from '@/lib/security';
import {publicPassport} from '@/lib/passport';
import {getContent} from '@/lib/content-store';
import {EducationHeader, EducationFooter} from '@/app/education';
import {PassportView, passportNotice} from '@/app/passport-view';

export const dynamic = 'force-dynamic';
export const metadata: Metadata = {title: {absolute: 'Skill Passport · ADIVAS'}, robots: {index: false, follow: false}, referrer: 'no-referrer'};

export default async function SharedPassport({params}: {params: Promise<{token: string}>}) {
  const {token} = await params;
  let p: Awaited<ReturnType<typeof publicPassport>> = null, unavailable = false;
  try { p = await publicPassport(database(), decodeURIComponent(token), getContent); } catch { unavailable = true; }
  return (
    <><EducationHeader /><main id="main" className="cx-page"><div className="cx-wrap pg">
      <h1>Skill Passport</h1>
      {unavailable ? <p role="alert">This page is temporarily unavailable. Please try again shortly.</p>
        : !p ? <section className="lf" role="status"><h2>This link is not available</h2><p>It may have expired or been withdrawn by its owner.</p></section>
        : <>
          <p>{p.name ? <><strong>{p.name}</strong> has shared</> : 'An ADIVAS learner has shared'} the skills below. This link works until {new Date(p.expires).toLocaleDateString('en-IN', {day: 'numeric', month: 'long', year: 'numeric'})}.</p>
          <p role="note"><small>{passportNotice}</small></p>
          <PassportView courses={p.courses} />
        </>}
    </div></main><EducationFooter /></>
  );
}
