/**
 * Trainer profiles and centre photos. EMPTY on purpose until the institute supplies real, consented material:
 * the homepage section stays hidden while these lists are empty, so nothing is ever invented.
 *
 * To add a trainer: put a square photo (at least 400 × 400 px, under 300 KB, JPG or WebP) in public/people/ and add
 *   {name: 'Full name', role: 'Trainer, Data Analytics', teaches: ['data-analytics-power-bi'], summary: 'Two plain sentences on real experience.', photo: '/people/file.jpg', consent: '2026-10-25'}
 * Only add qualifications and experience the trainer has confirmed in writing; `consent` is the date they agreed to be shown.
 * To add a centre photo: put it in public/centre/ (landscape, under 400 KB) and add {src: '/centre/file.jpg', alt: 'What the photo shows', taken: '2026-10'}.
 */
export type Trainer = {name: string; role: string; teaches: string[]; summary: string; photo: string; consent: string};
export type CentrePhoto = {src: string; alt: string; taken: string};
export const trainers: Trainer[] = [];
export const centrePhotos: CentrePhoto[] = [];
