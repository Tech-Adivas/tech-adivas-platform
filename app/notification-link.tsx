'use client';
import {useUnreadCount} from './notification-state';

/** Nav link with an unread count. Fails quietly: if the count cannot be loaded it is just a link. */
export function NotificationLink() {
  const n = useUnreadCount();
  return <a href="/notifications">Notifications{n > 0 && <span aria-label={`${n} unread`}> ({n > 99 ? '99+' : n})</span>}</a>;
}
