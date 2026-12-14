import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { formatDate, timeRange } from '../api.js';
import { CITIES } from '../cities.js';

// Share an event: WhatsApp, LinkedIn, Facebook, X, email, copy link, and the phone's own share menu.
// When RSVP is open, the shared link ends in #rsvp so the RSVP form opens straight away.
export function shareInfo(event) {
  const origin = window.location.origin;
  const page = `${origin}/event/${event.slug}`;
  const canRsvp = event.rsvpStatus === 'open';
  const url = canRsvp ? `${page}#rsvp` : page;
  const city = CITIES[event.city]?.name;
  const when = [formatDate(event.date, { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' }), timeRange(event)].filter(Boolean).join(', ');
  const where = event.venue || (city ? `PCW Space, ${city}` : '');
  const action =
    canRsvp ? 'RSVP here' : event.rsvpStatus === 'link' && event.rsvpUrl ? 'Details and registration' : event.rsvpStatus === 'over' ? 'See the event' : 'Details';
  const lines = [event.title, event.tagline, `📅 ${when}`, where && `📍 ${where}`].filter(Boolean);
  const text = lines.join('\n');
  return { url, text, full: `${text}\n\n${action}: ${url}`, title: event.title };
}

const ICON = {
  whatsapp: (
    <path d="M12 2a10 10 0 0 0-8.6 15.1L2 22l5-1.3A10 10 0 1 0 12 2zm5.3 14.2c-.2.6-1.3 1.2-1.8 1.2-.5.1-1 .2-3.3-.7a11.3 11.3 0 0 1-4.4-3.9c-.3-.5-1.1-1.5-1.1-2.8s.7-2 1-2.3c.2-.3.5-.3.7-.3h.5c.2 0 .4 0 .6.5l.9 2.1c.1.2.1.4 0 .5l-.3.5-.4.4c-.1.1-.3.3-.1.6s.7 1.2 1.5 1.9c1 .9 1.9 1.2 2.2 1.3.3.1.4.1.6-.1l.8-1c.2-.3.4-.2.6-.1l2 .9c.3.1.5.2.5.3.1.2.1.7-.1 1.2z" />
  ),
  linkedin: (
    <path d="M4.98 3.5a2.5 2.5 0 1 1 0 5 2.5 2.5 0 0 1 0-5zM3 9.75h4v11H3v-11zm6.5 0h3.8v1.5h.06c.53-1 1.83-2.06 3.77-2.06 4.03 0 4.77 2.65 4.77 6.1v5.46h-4v-4.84c0-1.16-.02-2.64-1.6-2.64-1.62 0-1.86 1.26-1.86 2.56v4.92h-4v-11z" />
  ),
  facebook: <path d="M14 8.5V6.8c0-.8.5-1 .9-1H17V2.2L14.1 2C11 2 10.3 4.3 10.3 5.8v2.7H8V12h2.3v10H14V12h2.7l.4-3.5H14z" />,
  x: <path d="M17.8 3h3.1l-6.8 7.7L22 21h-6.2l-4.9-6.4L5.3 21H2.2l7.2-8.3L2 3h6.3l4.4 5.9L17.8 3zm-1.1 16.2h1.7L7.4 4.7H5.6l11.1 14.5z" />,
  mail: <path d="M3 5h18a1 1 0 0 1 1 1v12a1 1 0 0 1-1 1H3a1 1 0 0 1-1-1V6a1 1 0 0 1 1-1zm1 2.2V17h16V7.2l-8 5.3-8-5.3zM5.3 7l6.7 4.4L18.7 7H5.3z" />,
  link: <path d="M10.6 13.4a1 1 0 0 1 0-1.4l3.5-3.5a3 3 0 1 1 4.2 4.2l-2 2a1 1 0 1 1-1.4-1.4l2-2a1 1 0 1 0-1.4-1.4l-3.5 3.5a1 1 0 0 1-1.4 0zm2.8-2.8a1 1 0 0 1 0 1.4l-3.5 3.5a3 3 0 1 1-4.2-4.2l2-2a1 1 0 0 1 1.4 1.4l-2 2a1 1 0 1 0 1.4 1.4l3.5-3.5a1 1 0 0 1 1.4 0z" />,
  more: <path d="M18 16a3 3 0 0 0-2.4 1.2l-6.7-3.4a3 3 0 0 0 0-1.6l6.7-3.4A3 3 0 1 0 15 7l-6.7 3.4a3 3 0 1 0 0 3.2L15 17a3 3 0 1 0 3-1z" />,
};
const Icon = ({ name }) => (
  <svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true" fill="currentColor">
    {ICON[name]}
  </svg>
);

export default function ShareEvent({ event }) {
  const [open, setOpen] = useState(false);
  const [copied, setCopied] = useState('');
  const box = useRef(null);
  const menu = useRef(null);
  // on phones the panel is a sheet at the bottom of the screen, drawn on top of everything
  const [sheet, setSheet] = useState(() => typeof window !== 'undefined' && window.matchMedia('(max-width: 560px)').matches);
  useEffect(() => {
    const mq = window.matchMedia('(max-width: 560px)');
    const on = () => setSheet(mq.matches);
    mq.addEventListener('change', on);
    return () => mq.removeEventListener('change', on);
  }, []);
  const s = shareInfo(event);
  const enc = encodeURIComponent;

  useEffect(() => {
    if (!open) return;
    // keep the whole panel on screen
    if (!sheet) requestAnimationFrame(() => menu.current?.scrollIntoView({ block: 'nearest', behavior: 'smooth' }));
    const away = (e) => !box.current?.contains(e.target) && !menu.current?.contains(e.target) && setOpen(false);
    const key = (e) => e.key === 'Escape' && setOpen(false);
    document.addEventListener('mousedown', away);
    document.addEventListener('keydown', key);
    return () => {
      document.removeEventListener('mousedown', away);
      document.removeEventListener('keydown', key);
    };
  }, [open, sheet]);

  async function copy(value, what) {
    try {
      await navigator.clipboard.writeText(value);
    } catch {
      window.prompt('Copy this', value);
    }
    setCopied(what);
    setTimeout(() => setCopied(''), 2000);
  }
  async function native() {
    try {
      await navigator.share({ title: s.title, text: s.text, url: s.url });
      setOpen(false);
    } catch {
      /* cancelled */
    }
  }

  const links = [
    ['whatsapp', 'WhatsApp', `https://wa.me/?text=${enc(s.full)}`],
    ['linkedin', 'LinkedIn', `https://www.linkedin.com/sharing/share-offsite/?url=${enc(s.url)}`],
    ['facebook', 'Facebook', `https://www.facebook.com/sharer/sharer.php?u=${enc(s.url)}`],
    ['x', 'X (Twitter)', `https://twitter.com/intent/tweet?text=${enc(s.text)}&url=${enc(s.url)}`],
    ['mail', 'Email', `mailto:?subject=${enc(s.title)}&body=${enc(s.full)}`],
  ];

  return (
    <div className="pcw-share" ref={box}>
      <button type="button" className="pcw-pill pcw-pill-outline" aria-expanded={open} aria-haspopup="true" onClick={() => setOpen(!open)}>
        <Icon name="more" /> Share
      </button>
      {open && !sheet && (
        <div className={`pcw-share-menu ${sheet ? 'is-sheet' : ''}`} role="menu" ref={menu}>
          <p className="pcw-share-title">Share this event</p>
          <div className="pcw-share-grid">
            {links.map(([icon, label, href]) => (
              <a key={icon} role="menuitem" className={`pcw-share-item is-${icon}`} href={href} target={icon === 'mail' ? undefined : '_blank'} rel="noopener noreferrer" onClick={() => setOpen(false)}>
                <Icon name={icon} />
                {label}
              </a>
            ))}
            <button type="button" role="menuitem" className="pcw-share-item" onClick={() => copy(s.url, 'link')}>
              <Icon name="link" />
              {copied === 'link' ? 'Link copied' : 'Copy link'}
            </button>
            <button type="button" role="menuitem" className="pcw-share-item" onClick={() => copy(s.full, 'text')}>
              <Icon name="mail" />
              {copied === 'text' ? 'Message copied' : 'Copy message'}
            </button>
            {typeof navigator !== 'undefined' && navigator.share && (
              <button type="button" role="menuitem" className="pcw-share-item" onClick={native}>
                <Icon name="more" />
                More apps…
              </button>
            )}
          </div>
          <p className="pcw-share-note">{event.rsvpStatus === 'open' ? 'The link opens the RSVP form directly.' : 'The link opens this event page.'}</p>
        </div>
      )}
      {open &&
        sheet &&
        createPortal(
          <>
            <div className="pcw-share-backdrop" onClick={() => setOpen(false)} />
        <div className={`pcw-share-menu ${sheet ? 'is-sheet' : ''}`} role="menu" ref={menu}>
          <p className="pcw-share-title">Share this event</p>
          <div className="pcw-share-grid">
            {links.map(([icon, label, href]) => (
              <a key={icon} role="menuitem" className={`pcw-share-item is-${icon}`} href={href} target={icon === 'mail' ? undefined : '_blank'} rel="noopener noreferrer" onClick={() => setOpen(false)}>
                <Icon name={icon} />
                {label}
              </a>
            ))}
            <button type="button" role="menuitem" className="pcw-share-item" onClick={() => copy(s.url, 'link')}>
              <Icon name="link" />
              {copied === 'link' ? 'Link copied' : 'Copy link'}
            </button>
            <button type="button" role="menuitem" className="pcw-share-item" onClick={() => copy(s.full, 'text')}>
              <Icon name="mail" />
              {copied === 'text' ? 'Message copied' : 'Copy message'}
            </button>
            {typeof navigator !== 'undefined' && navigator.share && (
              <button type="button" role="menuitem" className="pcw-share-item" onClick={native}>
                <Icon name="more" />
                More apps…
              </button>
            )}
          </div>
          <p className="pcw-share-note">{event.rsvpStatus === 'open' ? 'The link opens the RSVP form directly.' : 'The link opens this event page.'}</p>
        </div>
          </>,
          document.body
        )}
    </div>
  );
}
