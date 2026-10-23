import {MessageCircle} from 'lucide-react';
import {waHref, waEvent, shortCourseName, type WaKind} from '@/lib/whatsapp';

/**
 * The one WhatsApp enquiry link for the school site. A plain link: WhatsApp opens only when the visitor taps it (new tab, no redirect, no popup).
 * The click is counted (event name and course code only, see lib/cro-events.ts) by the page-wide ClickTracker.
 */
export function WhatsAppCta({kind, course, courseId, interest, mode, plan, offer, label, className = 'sh-btn red', icon = true, ev}: {ev?: string; mode?: string; plan?: string; offer?: string; kind: WaKind; course?: string; courseId?: string; interest?: string; label: string; className?: string; icon?: boolean}) {
  return <a className={className} href={waHref({kind, course, interest, mode, plan, offer})} target="_blank" rel="noopener noreferrer" data-ev={ev || waEvent(kind)} data-ref={!ev && kind === 'course' ? courseId || '' : ''} aria-label={label + ' (opens WhatsApp)'} title={course ? shortCourseName(course) : undefined}>
    {icon && <MessageCircle size={18} aria-hidden="true" />}{label}
  </a>;
}

export {StickyWhatsApp} from './sticky-whatsapp';
