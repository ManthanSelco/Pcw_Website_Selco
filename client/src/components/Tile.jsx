import { useState } from 'react';
import '../styles/cards.css';

// One card design for the whole site: events, podcasts, videos, reports and "Watch more".
//   photo (4:3) with a small type badge -> category -> title -> one line -> action / status
//   -> a rule -> date (and time) centred at the bottom, so the dates of a row always line up.
// The whole card opens `href` (the title link is stretched over it); buttons sit above that layer.

const TONES = ['orange', 'yellow', 'pink', 'mint'];
const toneFor = (text = '') => TONES[[...text].reduce((n, c) => n + c.charCodeAt(0), 0) % TONES.length];

const ICONS = {
  video: (
    <svg viewBox="0 0 24 24" width="14" height="14" aria-hidden="true">
      <path d="M8 5v14l11-7z" fill="currentColor" />
    </svg>
  ),
  podcast: (
    <svg viewBox="0 0 24 24" width="14" height="14" aria-hidden="true">
      <rect x="8.5" y="2" width="7" height="12" rx="3.5" fill="currentColor" />
      <path d="M5 11a7 7 0 0014 0M12 18v4" stroke="currentColor" strokeWidth="2.2" fill="none" strokeLinecap="round" />
    </svg>
  ),
  report: (
    <svg viewBox="0 0 24 24" width="14" height="14" aria-hidden="true">
      <path d="M6 2h8l5 5v15H6z" fill="currentColor" />
      <path d="M14 2v5h5" fill="none" stroke="#123b29" strokeWidth="1.5" />
    </svg>
  ),
  upcoming: (
    <svg viewBox="0 0 24 24" width="14" height="14" aria-hidden="true">
      <rect x="3" y="5" width="18" height="16" rx="2" fill="none" stroke="currentColor" strokeWidth="2.2" />
      <path d="M3 10h18M8 3v4M16 3v4" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" />
    </svg>
  ),
};

export default function Tile({
  className = '',
  id,
  href,
  onOpen, // optional: open in a player / viewer on this page instead of following href
  external = false,
  image,
  fallbackImage,
  badge, // { kind: 'video' | 'podcast' | 'report' | 'upcoming', text }
  kicker,
  sample,
  title,
  titleLabel,
  line,
  meta, // small grey line, e.g. "PDF · 2.3 MB"
  action, // <button> / <a> / text node shown above the rule
  date, // "WED, 2 DEC 2026"
  time, // "6:30 PM – 8:00 PM"
  past,
  placeholderLabel,
  coverDate, // ISO date: the cover without a photo shows it big ("2 / DEC 2026")
}) {
  const [src, setSrc] = useState(image || fallbackImage || '');
  const tone = toneFor(kicker || title);
  const click = (e) => {
    if (!onOpen || e.metaKey || e.ctrlKey || e.shiftKey) return; // ctrl/cmd-click still opens a new tab
    e.preventDefault();
    onOpen();
  };
  const linkProps = href ? { href, onClick: click, ...(external && !onOpen ? { target: '_blank', rel: 'noopener noreferrer' } : {}) } : {};

  return (
    <article id={id} className={`pcw-tile ${className}${past ? ' is-past' : ''}`}>
      <div className="pcw-tile-photo">
        {src ? (
          <img src={src} alt="" loading="lazy" onError={() => setSrc(src !== fallbackImage && fallbackImage ? fallbackImage : '')} />
        ) : (
          <div className={`pcw-tile-cover tone-${tone}`} aria-hidden="true">
            <svg className="pcw-tile-threads" viewBox="0 0 400 300" preserveAspectRatio="none">
              <path d="M-20 230 C 80 120, 160 300, 260 170 S 380 60, 430 110" />
              <path d="M-20 260 C 100 170, 170 330, 280 200 S 390 110, 430 150" />
            </svg>
            {coverDate ? (
              <span className="pcw-tile-cover-date">
                <b>{Number(coverDate.slice(8, 10))}</b>
                <span>
                  {new Date(`${coverDate}T00:00:00`).toLocaleDateString('en-IN', { month: 'short' }).replace('Sept', 'Sep')}
                  <small>{coverDate.slice(0, 4)}</small>
                </span>
              </span>
            ) : (
              <span className="pcw-tile-cover-text">
                <b>{placeholderLabel || kicker || 'PCW'}</b>
                <small>Platform for Collective Wisdom</small>
              </span>
            )}
          </div>
        )}
        {badge && (
          <span className={`pcw-tile-badge is-${badge.kind}`}>
            {ICONS[badge.kind]}
            {badge.text}
          </span>
        )}
      </div>

      <div className="pcw-tile-body">
        {(kicker || sample) && (
          <p className="pcw-tile-kicker">
            {kicker}
            {sample && <span className="pcw-sample">Sample</span>}
          </p>
        )}
        <h3 className="pcw-tile-title">
          {href ? (
            <a className="pcw-tile-link" {...linkProps} aria-label={titleLabel}>
              {title}
            </a>
          ) : (
            title
          )}
        </h3>
        {line && <p className="pcw-tile-line">{line}</p>}
        {meta && <p className="pcw-tile-meta">{meta}</p>}
        {action && <div className="pcw-tile-action">{action}</div>}

        {(date || time) && (
          <div className="pcw-tile-foot">
            {date && <span className="pcw-tile-date">{date}</span>}
            {/* keep the time line even when empty, so buttons line up across a row */}
            {time ? <span className="pcw-tile-time">{time}</span> : <span className="pcw-tile-time is-empty" aria-hidden="true">&nbsp;</span>}
          </div>
        )}
      </div>
    </article>
  );
}
