import '../styles/timeselect.css';
import { useEffect, useState } from 'react';

// 12-hour time picker (hour, minute, AM/PM). The value is still saved as 24-hour "HH:MM",
// so the server and the stored data do not change. Browsers show <input type="time"> in
// 24-hour format on many computers, which is why this is used instead.
const HOURS = ['12', '1', '2', '3', '4', '5', '6', '7', '8', '9', '10', '11'];
const MINUTES = Array.from({ length: 12 }, (_, i) => String(i * 5).padStart(2, '0'));

export function split(value) {
  const m = /^(\d{2}):(\d{2})$/.exec(value || '');
  if (!m) return { h: '', min: '', ap: '' };
  const H = Number(m[1]);
  return { h: String(H % 12 || 12), min: m[2], ap: H < 12 ? 'AM' : 'PM' };
}

export function join({ h, min, ap }) {
  if (!h || !ap) return '';
  let H = Number(h) % 12;
  if (ap === 'PM') H += 12;
  return `${String(H).padStart(2, '0')}:${min || '00'}`;
}

export default function TimeSelect({ id, value, onChange, invalid, className = '' }) {
  // remember half-filled choices (e.g. hour picked, AM/PM not yet)
  const [parts, setParts] = useState(() => split(value));
  useEffect(() => {
    setParts((p) => (join(p) === (value || '') ? p : split(value)));
  }, [value]);
  // keep a minute that is not on the 5-minute list (e.g. an old event at 10:07)
  const minutes = parts.min && !MINUTES.includes(parts.min) ? [...MINUTES, parts.min].sort() : MINUTES;
  const update = (patch) => {
    const next = { ...parts, ...patch };
    if (patch.h && !next.min) next.min = '00';
    if (patch.h && !next.ap) next.ap = Number(patch.h) >= 7 && Number(patch.h) <= 11 ? 'AM' : 'PM';
    setParts(next);
    onChange(join(next));
  };
  return (
    <div className={`pcw-timeselect ${className}`} role="group" aria-labelledby={id ? `${id}-label` : undefined}>
      <select id={id} aria-label="Hour" value={parts.h} onChange={(e) => update({ h: e.target.value })} aria-invalid={invalid || undefined}>
        <option value="">Hour</option>
        {HOURS.map((h) => (
          <option key={h} value={h}>
            {h}
          </option>
        ))}
      </select>
      <span aria-hidden="true">:</span>
      <select aria-label="Minutes" value={parts.min} onChange={(e) => update({ min: e.target.value })} aria-invalid={invalid || undefined}>
        <option value="">Min</option>
        {minutes.map((m) => (
          <option key={m} value={m}>
            {m}
          </option>
        ))}
      </select>
      <select aria-label="AM or PM" value={parts.ap} onChange={(e) => update({ ap: e.target.value })} aria-invalid={invalid || undefined}>
        <option value="">AM/PM</option>
        <option value="AM">AM</option>
        <option value="PM">PM</option>
      </select>
      {value && (
        <button
          type="button"
          className="pcw-timeselect-clear"
          aria-label="Clear time"
          onClick={() => {
            setParts({ h: '', min: '', ap: '' });
            onChange('');
          }}
        >
          ×
        </button>
      )}
    </div>
  );
}
