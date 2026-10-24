/**
 * Release switches read from the environment at request time, so a feature can ship dark and be turned on by changing one Cloud Run variable (no rebuild).
 * Module videos (lib/video.ts, /api/video, /admin/videos, the learner video section, the staff nav entry, YouTube in the page policy) are OFF unless
 * MODULE_VIDEOS_ENABLED is exactly 1, true, yes or on. Anything else, including unset, means off.
 */
export const moduleVideosEnabled = (env: Record<string, string | undefined> = process.env): boolean => /^(1|true|yes|on)$/i.test((env.MODULE_VIDEOS_ENABLED || '').trim());

/** Addresses that exist only while module videos are on. */
export const isVideoAddress = (path: string): boolean => ['/api/video', '/admin/videos'].some(p => path === p || path.startsWith(p + '/'));
/** Pages that may load the YouTube player while module videos are on (must stay equal to videoPages in next.config.mjs; a test checks it). */
export const isVideoPage = (path: string): boolean => path === '/admin/videos' || /^\/learn\/course\/[^/]+\/?$/.test(path);
/** The page policy for those pages. Same as csp(true) in next.config.mjs, which a test compares. */
export const videoPolicy = (env: Record<string, string | undefined> = process.env): string =>
  "default-src 'self'; script-src 'self' 'unsafe-inline'" + (env.NODE_ENV === 'production' ? '' : " 'unsafe-eval'") + ' https://www.youtube.com; style-src \'self\' \'unsafe-inline\'; img-src \'self\' data: https://i.ytimg.com; font-src \'self\'; connect-src \'self\'; object-src \'none\'; base-uri \'self\'; form-action \'self\'; frame-ancestors \'none\'; frame-src https://www.youtube-nocookie.com';
