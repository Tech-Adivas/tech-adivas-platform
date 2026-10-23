import {subjectLabel} from './taxonomy';
import type {Subject} from './taxonomy';

/** The subject name a visitor reads on a card or course page badge, shortened (never the internal code). */
export const shortSubject = (id: Subject) => subjectLabel(id).replace('Artificial Intelligence', 'AI').replace('Programming & Software Development', 'Software Development');
