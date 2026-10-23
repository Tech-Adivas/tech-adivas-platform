'use client';
import {useEffect, useState} from 'react';
import {WhatsAppCta} from './whatsapp-cta';

/** A single sticky WhatsApp button on phones, shown only after the visitor has scrolled past the first screen, so it never repeats the hero button. */
export function StickyWhatsApp({course, courseId}: {course?: string; courseId?: string}) {
  const [shown, setShown] = useState(false);
  useEffect(() => {
    const on = () => setShown(window.scrollY > Math.max(360, window.innerHeight * 0.7));
    on(); window.addEventListener('scroll', on, {passive: true});
    return () => window.removeEventListener('scroll', on);
  }, []);
  return <div className={'wa-sticky' + (shown ? ' wa-sticky-on' : '')} aria-hidden={shown ? undefined : true}>
    <WhatsAppCta kind={course ? 'course' : 'sticky'} ev="sticky_whatsapp_click" course={course} courseId={courseId} label="Get Fees & Batch Details" className="sh-btn red wa-sticky-btn" />
  </div>;
}
