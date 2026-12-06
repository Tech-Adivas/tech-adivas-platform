/** Skill Passport share links were retired with the Skill Passport. An old link answers "gone", with no learner data. */
const gone = () => new Response('This page has been retired and is no longer available.', {status: 410, headers: {'Content-Type': 'text/plain; charset=utf-8', 'Cache-Control': 'public, max-age=86400', 'X-Robots-Tag': 'noindex'}});
export const GET = gone, HEAD = gone;
