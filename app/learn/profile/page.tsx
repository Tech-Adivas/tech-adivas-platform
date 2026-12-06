'use client';
import {useState} from 'react';
import * as V from '@tech-adivas-tass/platform-kit/lib/validate';
import {FieldError, aria, serverFields} from '@tech-adivas-tass/platform-kit/ui/fields';
import {Gate, Msg, fmtDate, useLoad} from '@/app/portal-kit';
import {PageHeader} from '@/app/ds';
import {MessagingPrefs} from '@/app/messaging-prefs';

export default function Profile() {
  const me = useLoad<any>('/api/profile');
  const [msg, setMsg] = useState<{t: 'ok' | 'err'; m: string} | null>(null), [errs, setErrs] = useState<Record<string, string>>({}), [confirming, setConfirming] = useState(false);
  const clear = (n: string) => setErrs(e => { if (!(n in e)) return e; const {[n]: _, ...rest} = e; return rest; });
  async function call(body: unknown) {
    const r = await fetch('/api/profile', {method: 'POST', headers: {'Content-Type': 'application/json'}, body: JSON.stringify(body)}), j = await r.json();
    if (!r.ok) { const fe = serverFields(j); if (Object.keys(fe).length) setErrs(fe); throw new Error(j.error || 'Please try again.'); } return j;
  }
  async function save(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault(); const f = new FormData(e.currentTarget), c = V.check({phone: V.phone(f.get('phone')), place: V.placeName(f.get('place'), 'Place')});
    if (!c.ok) { setErrs(c.errors); return; } setErrs({});
    try { await call({action: 'update-contact', phone: c.values.phone, place: c.values.place}); setMsg({t: 'ok', m: 'Your contact details are saved.'}); me.reload(); } catch (x) { setMsg({t: 'err', m: (x as Error).message}); }
  }
  const p = me.data?.profile;
  return (
    <>
      
      <main id="main" className="st ds-page">
        <PageHeader eyebrow="Account" title="My profile" />
        <Msg m={msg} />
        <Gate state={me.state} error={me.error}>{p && <>
          <section className="db-hero"><h2>Your details</h2>
            <p><strong>{p.name}</strong><br />{p.email}<br /><small>To change your name or email, ask your institute; they appear on certificates.</small></p>
            <form className="ds-form" onSubmit={save} onInput={e => clear((e.target as HTMLInputElement).name)} noValidate key={p.phone + p.place}>
              <label>Phone<input name="phone" type="tel" required defaultValue={p.phone} maxLength={25} {...aria('pf-e-phone', errs.phone)} /><FieldError id="pf-e-phone" error={errs.phone} /></label>
              <label>Place<input name="place" required defaultValue={p.place} maxLength={100} {...aria('pf-e-place', errs.place)} /><FieldError id="pf-e-place" error={errs.place} /></label>
              <div><button>Save contact details</button></div>
            </form></section>
          <section className="db-hero"><h2>Your data</h2>
            <p>Download everything we hold about you: your details, batches, attendance, marks, assignments, certificates and notifications. Passwords are never included.</p>
            <p><a className="btn" href="/api/profile?op=export" download>Download my data (JSON)</a></p></section>
          {me.data.canRequestErasure && <section className="db-hero"><h2>Delete my account</h2>
            {me.data.erasureRequest ? <><p role="status">Your request was sent on {fmtDate(me.data.erasureRequest.created)} and is waiting for an administrator to review it.</p>
              <p><button className="sec" onClick={async () => { try { await call({action: 'withdraw-erasure'}); setMsg({t: 'ok', m: 'Your request was withdrawn.'}); me.reload(); } catch (x) { setMsg({t: 'err', m: (x as Error).message}); } }}>Withdraw my request</button></p></>
              : <><p>You can ask us to remove your personal details. We keep only what the institute must keep (certificates, fee records, attendance and marks), without your name, contact details or conversations. This cannot be undone, and you will no longer be able to sign in.</p>
                {!confirming ? <p><button className="sec" onClick={() => setConfirming(true)}>I want to delete my account</button></p>
                  : <form onSubmit={async e => { e.preventDefault(); const f = new FormData(e.currentTarget); try { await call({action: 'request-erasure', reason: f.get('reason')}); setMsg({t: 'ok', m: 'Your request was sent. An administrator will review it.'}); setConfirming(false); me.reload(); } catch (x) { setMsg({t: 'err', m: (x as Error).message}); } }} noValidate>
                    <label>Why are you leaving? <span>(optional)</span><textarea name="reason" rows={3} maxLength={500} /></label>
                    <div><button>Send my deletion request</button> <button type="button" className="sec" onClick={() => setConfirming(false)}>Cancel</button></div></form>}</>}
          </section>}
        </>}</Gate>
        <MessagingPrefs />
      </main>
    </>
  );
}
