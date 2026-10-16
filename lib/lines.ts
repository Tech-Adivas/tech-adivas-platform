import type {Subject} from './taxonomy';

/** Every subject has a short code printed on its cards. All subjects share one charcoal tone: the old per-subject rainbow was removed so the brand red stays the only accent. */
export const lineOf: Record<Subject, {color: string; code: string}> = {
  fundamentals: {color: '#2b2f38', code: 'FND'},
  programming: {color: '#2b2f38', code: 'PRG'},
  'ai-data': {color: '#2b2f38', code: 'AID'},
  accounting: {color: '#2b2f38', code: 'ACC'},
  'cad-design': {color: '#2b2f38', code: 'CAD'},
  'hardware-security': {color: '#2b2f38', code: 'HWS'},
  'cloud-devops': {color: '#2b2f38', code: 'CLD'},
  'digital-business': {color: '#2b2f38', code: 'DGB'},
  employability: {color: '#2b2f38', code: 'EMP'},
};
export const lineColors = Object.values(lineOf).map(l => l.color);
