import { formatDate, timeRange, ytThumb } from '../api.js';
import { CITIES } from '../cities.js';
import Tile from './Tile.jsx';

// "WED, 2 DEC 2026" (the card shows it in capitals)
export const cardDate = (iso) => (iso ? `${formatDate(iso, { weekday: 'short' })}, ${formatDate(iso, { day: 'numeric', month: 'short', year: 'numeric' })}` : '');

// Event card: photo, category, title, one line, what you can do (RSVP / Register / Watch / Listen /
// Read the report, or why you can't), then the date (and time for upcoming events) at the bottom.
export default function EventCard({ event, onRsvp, showCity = false }) {
  const href = `/event/${event.slug}`;
  const past = event.rsvpStatus === 'over';
  const podcast = event.contentType === 'podcast';
  const hasRecording = !!event.video;

  let badge = null;
  if (!past) badge = { kind: 'upcoming', text: 'Upcoming' };
  else if (hasRecording) badge = podcast ? { kind: 'podcast', text: 'Podcast' } : { kind: 'video', text: 'Video' };
  else if (event.report) badge = { kind: 'report', text: 'Report' };

  let action = null;
  if (event.rsvpStatus === 'open' && onRsvp)
    action = (
      <button className="pcw-tile-btn" onClick={() => onRsvp(event)} aria-label={`RSVP for ${event.title}`}>
        RSVP
      </button>
    );
  else if (event.rsvpStatus === 'link' && event.rsvpUrl)
    action = (
      <a className="pcw-tile-btn" href={event.rsvpUrl} target="_blank" rel="noopener noreferrer" aria-label={`Register for ${event.title} (opens a form in a new tab)`}>
        Register <span aria-hidden="true">↗</span>
      </a>
    );
  else if (event.rsvpStatus === 'closed') action = <span className="pcw-tile-note">RSVP closed. Thank you for your interest.</span>;
  else if (event.rsvpStatus === 'full') action = <span className="pcw-tile-note">Housefull. Thank you for your interest.</span>;
  else if (!past && event.rsvpStatus === 'none') action = <span className="pcw-tile-note">Free entry. No registration needed.</span>;
  else if (past && hasRecording)
    action = (
      <a className="pcw-tile-btn is-ghost" href={`${href}#watch`} aria-label={`${podcast ? 'Listen to' : 'Watch'} ${event.title}`}>
        {podcast ? 'Listen' : 'Watch the recording'}
      </a>
    );
  else if (past && event.report)
    action = (
      <a className="pcw-tile-btn is-ghost" href={`${href}#documents`} aria-label={`Read the report of ${event.title}`}>
        Read the report
      </a>
    );

  return (
    <Tile
      className="pcw-card"
      id={`event-${event.id}`}
      href={href}
      image={event.image}
      fallbackImage={event.youtubeId ? ytThumb(event.youtubeId) : ''}
      badge={badge}
      kicker={[event.category || 'Event', showCity && CITIES[event.city]?.name].filter(Boolean).join(' · ')}
      sample={event.sample}
      title={event.title}
      line={event.tagline}
      action={action}
      date={cardDate(event.date)}
      time={past ? '' : timeRange(event)}
      past={past}
      coverDate={event.date}
    />
  );
}
