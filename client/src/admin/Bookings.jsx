import { useCallback, useEffect, useMemo, useState } from 'react';
import { useAdmin, ConfirmButton } from './AdminApp.jsx';
import { formatDate, formatTime } from '../api.js';

const LABELS = { pending: 'Pending', confirmed: 'Accepted', done: 'Done', declined: 'Rejected' };
const PILL = { pending: 'adm-pill-warn', confirmed: 'adm-pill-new', done: 'adm-pill-ok', declined: '' };
const cap = (s) => (s ? s[0].toUpperCase() + s.slice(1) : '');

export function stamp(iso) {
  if (!iso) return '—';
  return new Date(iso).toLocaleString('en-IN', { timeZone: 'Asia/Kolkata', day: 'numeric', month: 'short', year: 'numeric', hour: 'numeric', minute: '2-digit' });
}

function Row({ label, children }) {
  if (children == null || children === '' || (Array.isArray(children) && !children.length)) return null;
  return (
    <div className="adm-bk-row">
      <dt>{label}</dt>
      <dd>{children}</dd>
    </div>
  );
}

function BookingCard({ b, statuses, onChanged }) {
  const { call, notify } = useAdmin();
  const [note, setNote] = useState(b.note || '');
  const [open, setOpen] = useState(false);
  const save = async (body, msg) => {
    try {
      await call(`/api/admin/bookings/${b._id}`, body, 'PATCH');
      notify(msg);
      onChanged();
    } catch (e) {
      notify(e.message, 'err');
    }
  };
  const [busy, setBusy] = useState('');
  async function decide(kind) {
    setBusy(kind);
    try {
      const r = await call(`/api/admin/bookings/${b._id}/${kind}`, {});
      notify(r.message);
      onChanged();
    } catch (e) {
      notify(e.message, 'err');
    }
    setBusy('');
  }
  const people = b.purpose === 'Host an event' ? `${b.people} expected` : b.people;
  return (
    <li className={`adm-bk is-${b.status}`}>
      <div className="adm-bk-top">
        <div className="adm-bk-who">
          <b>{b.name}</b>
          <span className="adm-muted">{b.organisation}</span>
        </div>
        <div className="adm-bk-status">
          <span className={`adm-pill ${PILL[b.status]}`}>{LABELS[b.status]}</span>
          {b.status === 'pending' && (
            <>
              <button type="button" className="adm-btn adm-btn-primary" disabled={!!busy} onClick={() => decide('accept')}>
                {busy === 'accept' ? 'Sending…' : 'Accept'}
              </button>
              <ConfirmButton className="adm-btn adm-btn-ghost adm-btn-danger" confirmText="Click again to reject" onConfirm={() => decide('reject')}>
                {busy === 'reject' ? 'Sending…' : 'Reject'}
              </ConfirmButton>
            </>
          )}
        </div>
      </div>
      <div className="adm-bk-sum">
        <span>
          <b>{b.purpose}</b> · {cap(b.city)}
          {b.audience && ` · ${b.audience}`}
          {b.contentAccess && ` · ${b.contentAccess}`}
        </span>
        <span>
          {b.date ? formatDate(b.date, { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' }) : '—'}
          {b.startTime && ` · ${formatTime(b.startTime)}–${formatTime(b.endTime)}`}
        </span>
        <span className="adm-muted">Received {stamp(b.createdAt)}</span>
      </div>
      <button type="button" className="adm-muted-link adm-bk-toggle" aria-expanded={open} onClick={() => setOpen(!open)}>
        {open ? 'Hide details' : 'Show details'}
      </button>
      {open && (
        <div className="adm-bk-body">
          <dl>
            <Row label="Email">
              <a href={`mailto:${b.email}`}>{b.email}</a>
            </Row>
            <Row label="Phone">
              <a href={`tel:${b.phone}`}>{b.phone}</a>
              {' · '}
              <a href={`https://wa.me/${String(b.phone).replace(/\D/g, '').replace(/^(\d{10})$/, '91$1')}`} target="_blank" rel="noreferrer">
                WhatsApp
              </a>
            </Row>
            <Row label="Type of event">{b.audience}</Row>
            <Row label="Content">{b.contentAccess}</Row>
            <Row label="People">{people}</Row>
            <Row label="Event format">{b.eventType === 'Other' ? `Other: ${b.eventTypeOther}` : b.eventType}</Row>
            <Row label="Equipment">{(b.equipment || []).map((x) => (x === 'Other' ? `Other: ${b.equipmentOther}` : x)).join(', ')}</Row>
            <Row label="Accessibility">{b.accessibility === 'Yes' ? `Yes: ${b.accessibilityDetails}` : b.accessibility}</Row>
            <Row label="Contact by">{(b.contactPrefs || []).join(', ')}</Row>
            <Row label="Details">{b.details || b.message}</Row>
            <Row label="History">
              {b.history.length ? (
                <ol className="adm-bk-hist">
                  {b.history.map((h, i) => (
                    <li key={i}>
                      {LABELS[h.status] || h.status} · {stamp(h.at)}
                      {h.by && <span className="adm-muted"> ({h.by})</span>}
                      {h.email && <span className="adm-muted"> · email {h.email}</span>}
                    </li>
                  ))}
                </ol>
              ) : (
                `Received ${stamp(b.createdAt)}`
              )}
            </Row>
          </dl>
          {b.status === 'pending' && (
            <p className="adm-hint adm-bk-hint">
              <b>Accept</b> emails {b.email} the booking form document (set in Settings) and asks them to return it within 2 days. <b>Reject</b> emails them that the
              space is not available. Both are saved in the history.
            </p>
          )}
          <div className="adm-field">
            <label className="adm-label" htmlFor={`status-${b._id}`}>
              Change status without sending an email
            </label>
            <select id={`status-${b._id}`} className="adm-bk-select" value={b.status} onChange={(e) => save({ status: e.target.value }, `Marked as ${LABELS[e.target.value]}`)}>
              {statuses.map((s) => (
                <option key={s} value={s}>
                  {LABELS[s]}
                </option>
              ))}
            </select>
          </div>
          <div className="adm-field">
            <label className="adm-label" htmlFor={`note-${b._id}`}>
              Team note (only admins see this)
            </label>
            <textarea id={`note-${b._id}`} rows={2} maxLength={2000} value={note} onChange={(e) => setNote(e.target.value)} placeholder="e.g. Called on 3 Dec, room booked 10–1" />
          </div>
          <div className="adm-bk-actions">
            <button className="adm-btn" disabled={note === (b.note || '')} onClick={() => save({ note }, 'Note saved')}>
              Save note
            </button>
            <ConfirmButton
              className="adm-btn adm-btn-ghost adm-btn-danger"
              confirmText="Confirm remove"
              onConfirm={async () => {
                await call(`/api/admin/bookings/${b._id}`, undefined, 'DELETE');
                notify('Removed');
                onChanged();
              }}
            >
              Remove
            </ConfirmButton>
          </div>
        </div>
      )}
    </li>
  );
}

export default function Bookings() {
  const { call, path, go } = useAdmin();
  const [data, setData] = useState(null);
  const [city, setCity] = useState('');
  const [q, setQ] = useState('');
  const tab = new URLSearchParams(path.split('?')[1] || '').get('tab') || 'pending';
  const load = useCallback(() => call('/api/admin/bookings').then(setData).catch(() => {}), [call]);
  useEffect(() => {
    load();
  }, [load]);

  const cities = useMemo(() => [...new Set((data?.bookings || []).map((b) => b.city))].sort(), [data]);
  if (!data) return <div className="adm-loading" />;
  const inCity = data.bookings.filter((b) => !city || b.city === city);
  const needle = q.trim().toLowerCase();
  const list = inCity
    .filter((b) => tab === 'all' || b.status === tab)
    .filter((b) => !needle || [b.name, b.email, b.phone, b.organisation, b.details, b.purpose].join(' ').toLowerCase().includes(needle));
  const count = (s) => inCity.filter((b) => s === 'all' || b.status === s).length;

  return (
    <>
      <div className="adm-head">
        <h1>Space bookings</h1>
        <a className="adm-btn" href="/api/admin/bookings.csv">
          Download Excel (CSV)
        </a>
      </div>
      <p className="adm-intro">
        Requests from the "Book the space" form on the city pages. New requests are <b>Pending</b>. Press <b>Accept</b> or <b>Reject</b>: the person gets an email either way. Once accepted, that
        date and time is blocked on the form. Mark it <b>Done</b> after the booking has happened. Every change is saved with the date and time.
      </p>
      <div className="adm-tabs" role="tablist">
        {['pending', 'confirmed', 'done', 'declined', 'all'].map((k) => (
          <button key={k} role="tab" aria-selected={tab === k} className={tab === k ? 'is-on' : ''} onClick={() => go(`/admin/bookings?tab=${k}`)}>
            {k === 'all' ? 'All' : LABELS[k]} ({count(k)})
          </button>
        ))}
      </div>
      <div className="adm-filters">
        <select value={city} onChange={(e) => setCity(e.target.value)} aria-label="City">
          <option value="">All cities</option>
          {cities.map((c) => (
            <option key={c} value={c}>
              {cap(c)}
            </option>
          ))}
        </select>
        <input type="search" placeholder="Search name, email, phone" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Search bookings" />
      </div>
      {list.length === 0 ? (
        <div className="adm-card">
          <p className="adm-empty">{tab === 'pending' ? 'No pending requests. All caught up.' : 'No booking requests here.'}</p>
        </div>
      ) : (
        <ul className="adm-bks">
          {list.map((b) => (
            <BookingCard key={`${b._id}-${b.updatedAt || ''}`} b={b} statuses={data.statuses} onChanged={load} />
          ))}
        </ul>
      )}
    </>
  );
}
