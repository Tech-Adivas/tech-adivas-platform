import {permanentRedirect} from 'next/navigation';

/** The Skill Challenge became the diagnostic: one entry flow. Old links, emails and search results land on the new page. */
export default function Page() { permanentRedirect('/school/diagnostic'); }
