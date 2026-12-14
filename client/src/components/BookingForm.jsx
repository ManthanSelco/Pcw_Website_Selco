import { useEffect, useRef, useState } from 'react';
import { api, formatTime } from '../api.js';
import TimeSelect from './TimeSelect.jsx';

// "Book the space" form (replaces the old Google Form). Every question is required.
// Shown on its own page: /space/<city>/book (the city page opens it in a new tab).
const FALLBACK = {
  purposes: ['Cowork in the space', 'Host a meeting', 'Host an event'],
  audiences: ['Internal', 'External'],
  contentAccess: ['Public', 'Private'],
  coworkPeople: ['1-2', '3-4', '4+'],
  meetingPeople: ['2-3', '4-6', '7-10'],
  eventMaxPeople: 50,
  eventTypes: ['Workshop', 'Conference', 'Panel discussion', 'Walkthrough / immersive experience', 'Exhibition', 'Other'],
  meetingEquipment: ['Whiteboard', 'Projector & screen', 'Interactive screens', 'Microphones & speakers', 'Other', 'None needed'],
  eventEquipment: ['Projector & screen', 'Sound system', 'Microphones', 'Seating', 'Interactive screens', 'High tables', 'Other', 'None needed'],
};

const EMPTY = {
  name: '', email: '', phone: '', organisation: '', purpose: '', audience: '', contentAccess: '', date: '', startTime: '', endTime: '',
  people: '', eventType: '', eventTypeOther: '', equipment: [], equipmentOther: '',
  accessibility: '', accessibilityDetails: '', details: '',
};

const todayLocal = () => {
  const d = new Date();
  return new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 10);
};

function Choices({ name, label, options, value, onChange, multi, error, hint }) {
  const picked = (o) => (multi ? value.includes(o) : value === o);
  const toggle = (o) => {
    if (!multi) return onChange(o);
    if (o === 'None needed') return onChange(picked(o) ? [] : ['None needed']);
    const rest = value.filter((x) => x !== 'None needed');
    onChange(rest.includes(o) ? rest.filter((x) => x !== o) : [...rest, o]);
  };
  return (
    <fieldset className={`pcw-field is-wide pcw-choices ${error ? 'has-error' : ''}`} id={`pcw-b-${name}`}>
      <legend>
        {label}
        <span aria-hidden="true"> *</span>
      </legend>
      {hint && <p className="pcw-choices-hint">{hint}</p>}
      <div className="pcw-choices-row">
        {options.map((o) => (
          <label key={o} className={`pcw-choice ${picked(o) ? 'is-on' : ''}`}>
            <input type={multi ? 'checkbox' : 'radio'} name={name} value={o} checked={picked(o)} onChange={() => toggle(o)} />
            <span>{o}</span>
          </label>
        ))}
      </div>
      {error && <span className="pcw-field-error">{error}</span>}
    </fieldset>
  );
}

export default function BookingForm({ cityKey, cityName }) {
  const [opt, setOpt] = useState(FALLBACK);
  const [v, setV] = useState(EMPTY);
  const [errors, setErrors] = useState({});
  const [status, setStatus] = useState('idle');
  const [message, setMessage] = useState('');
  const box = useRef(null);

  const [busy, setBusy] = useState([]);
  useEffect(() => {
    api('/api/bookings/options').then(setOpt).catch(() => {});
  }, []);
  // times already booked (accepted) on the chosen day
  useEffect(() => {
    setBusy([]);
    if (!/^\d{4}-\d{2}-\d{2}$/.test(v.date)) return;
    let live = true;
    api(`/api/bookings/busy?city=${cityKey}&date=${v.date}`)
      .then((r) => live && setBusy(r.slots || []))
      .catch(() => {});
    return () => {
      live = false;
    };
  }, [cityKey, v.date]);
  const clash = v.startTime && v.endTime && v.endTime > v.startTime && busy.some((x) => v.startTime < x.endTime && x.startTime < v.endTime);

  const set = (name, value) => {
    setV((s) => {
      const next = { ...s, [name]: value };
      if (name === 'purpose' && value !== s.purpose) Object.assign(next, { people: '', eventType: '', eventTypeOther: '', equipment: [], equipmentOther: '' });
      return next;
    });
    setErrors((x) => {
      const next = { ...x, [name]: undefined };
      if (!Object.values(next).some(Boolean)) setMessage('');
      return next;
    });
  };

  const isCowork = v.purpose === 'Cowork in the space';
  const isMeeting = v.purpose === 'Host a meeting';
  const isEvent = v.purpose === 'Host an event';

  function check() {
    const e = {};
    const req = (k) => !String(v[k] ?? '').trim() && (e[k] = 'This field is required');
    ['name', 'email', 'phone', 'organisation', 'purpose', 'audience', 'date', 'startTime', 'endTime', 'accessibility', 'details'].forEach(req);
    if (v.email && !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v.email.trim())) e.email = 'Please enter a valid email';
    if (v.date && v.date < todayLocal()) e.date = 'Please choose today or a later date';
    if (v.startTime && v.endTime && v.endTime <= v.startTime) e.endTime = 'End time must be after the start time';
    if (clash) e.startTime = 'This date and time is already booked. Please choose another date or time.';
    if (v.audience) req('contentAccess');
    if (v.purpose) req('people');
    if (isEvent && v.people !== '' && !(Number(v.people) >= 1 && Number(v.people) <= opt.eventMaxPeople)) e.people = `Enter a number from 1 to ${opt.eventMaxPeople}`;
    if (isEvent) req('eventType');
    if (isEvent && v.eventType === 'Other') req('eventTypeOther');
    if ((isMeeting || isEvent) && !v.equipment.length) e.equipment = 'Please choose at least one (or "None needed")';
    if (v.equipment.includes('Other')) req('equipmentOther');
    if (v.accessibility === 'Yes') req('accessibilityDetails');
    return e;
  }

  function showErrors(e) {
    setErrors(e);
    setMessage('Please fill in the highlighted fields');
    const first = Object.keys(e)[0];
    requestAnimationFrame(() => box.current?.querySelector(`#pcw-b-${first}`)?.scrollIntoView({ behavior: 'smooth', block: 'center' }));
  }

  async function submit(ev) {
    ev.preventDefault();
    const e = check();
    if (Object.keys(e).length) return showErrors(e);
    setStatus('sending');
    setMessage('');
    try {
      const r = await api('/api/bookings', { ...v, city: cityKey });
      setStatus('done');
      setMessage(r.message);
      requestAnimationFrame(() => box.current?.scrollIntoView({ behavior: 'smooth', block: 'center' }));
    } catch (err) {
      setStatus('idle');
      if (Object.keys(err.errors || {}).length) showErrors(err.errors);
      else setMessage(err.message);
    }
  }

  const field = (name, label, props = {}, wide = false) => (
    <div className={`pcw-field ${wide ? 'is-wide' : ''} ${errors[name] ? 'has-error' : ''}`} id={`pcw-b-${name}`}>
      <label htmlFor={`pcw-bf-${name}`}>
        {label}
        <span aria-hidden="true"> *</span>
      </label>
      {props.type === 'textarea' ? (
        <textarea id={`pcw-bf-${name}`} rows={3} maxLength={2000} value={v[name]} onChange={(e) => set(name, e.target.value)} aria-invalid={!!errors[name]} placeholder={props.placeholder} />
      ) : (
        <input id={`pcw-bf-${name}`} value={v[name]} onChange={(e) => set(name, e.target.value)} aria-invalid={!!errors[name]} {...props} />
      )}
      {errors[name] && <span className="pcw-field-error">{errors[name]}</span>}
    </div>
  );

  const timeField = (name, label) => (
    <div className={`pcw-field ${errors[name] ? 'has-error' : ''}`} id={`pcw-b-${name}`}>
      <label htmlFor={`pcw-bf-${name}`} id={`pcw-bf-${name}-label`}>
        {label}
        <span aria-hidden="true"> *</span>
      </label>
      <TimeSelect id={`pcw-bf-${name}`} value={v[name]} onChange={(x) => set(name, x)} invalid={!!errors[name]} />
      {errors[name] && <span className="pcw-field-error">{errors[name]}</span>}
    </div>
  );

  return (
    <div className="pcw-book-form" ref={box}>
        {status === 'done' ? (
          <div className="pcw-modal-done" role="status">
            <p>{message}</p>
            <a className="pcw-pill pcw-pill-pink" href={`/space/${cityKey}`}>
              Back to {cityName}
            </a>
          </div>
        ) : (
          <form onSubmit={submit} noValidate>
            <h3 className="pcw-book-step">1. About you</h3>
            <div className="pcw-form-grid">
              {field('name', 'Full name', { autoComplete: 'name', maxLength: 120 })}
              {field('email', 'Email', { type: 'email', autoComplete: 'email', maxLength: 160 })}
              {field('phone', 'Phone (WhatsApp)', { type: 'tel', autoComplete: 'tel', inputMode: 'tel', maxLength: 20 })}
              {field('organisation', 'Organisation / affiliation', { autoComplete: 'organization', maxLength: 160 })}
            </div>

            <h3 className="pcw-book-step">2. Your booking</h3>
            <div className="pcw-form-grid">
              <Choices name="purpose" label="Purpose of booking" options={opt.purposes} value={v.purpose} onChange={(x) => set('purpose', x)} error={errors.purpose} />
              <Choices
                name="audience"
                label="Type of event"
                hint="Internal: for your own team or organisation. External: open to people outside it."
                options={opt.audiences}
                value={v.audience}
                onChange={(x) => set('audience', x)}
                error={errors.audience}
              />
              {v.audience && (
                <Choices
                  name="contentAccess"
                  label={`Content availability (${v.audience.toLowerCase()} event)`}
                  hint="Public: the content can be shared openly. Private: the content stays within the group."
                  options={opt.contentAccess}
                  value={v.contentAccess}
                  onChange={(x) => set('contentAccess', x)}
                  error={errors.contentAccess}
                />
              )}
              {field('date', 'Date', { type: 'date', min: todayLocal() }, true)}
              {timeField('startTime', 'Start time')}
              {timeField('endTime', 'End time')}
              {busy.length > 0 && (
                <p className={`pcw-book-busy is-wide ${clash ? 'is-clash' : ''}`} role="status">
                  Already booked on this day: {busy.map((x) => `${formatTime(x.startTime)} – ${formatTime(x.endTime)}`).join(', ')}.
                  {clash ? ' Your time overlaps, please choose another time or date.' : ' Please choose a time outside these.'}
                </p>
              )}

              {isCowork && <Choices name="people" label="How many people?" options={opt.coworkPeople} value={v.people} onChange={(x) => set('people', x)} error={errors.people} />}
              {isMeeting && (
                <Choices name="people" label="Number of participants (max 10)" options={opt.meetingPeople} value={v.people} onChange={(x) => set('people', x)} error={errors.people} />
              )}
              {isEvent && (
                <>
                  {field('people', `Expected participants (max ${opt.eventMaxPeople})`, { type: 'number', min: 1, max: opt.eventMaxPeople, inputMode: 'numeric' }, true)}
                  <Choices name="eventType" label="Event format" options={opt.eventTypes} value={v.eventType} onChange={(x) => set('eventType', x)} error={errors.eventType} />
                  {v.eventType === 'Other' && field('eventTypeOther', 'Tell us the type of event', { maxLength: 200 }, true)}
                </>
              )}
              {(isMeeting || isEvent) && (
                <>
                  <Choices
                    name="equipment"
                    label="Equipment you need"
                    hint="Tick all that apply."
                    multi
                    options={isMeeting ? opt.meetingEquipment : opt.eventEquipment}
                    value={v.equipment}
                    onChange={(x) => set('equipment', x)}
                    error={errors.equipment}
                  />
                  {v.equipment.includes('Other') && field('equipmentOther', 'Other equipment', { maxLength: 300 }, true)}
                </>
              )}
            </div>

            <h3 className="pcw-book-step">3. A few more details</h3>
            <div className="pcw-form-grid">
              <Choices name="accessibility" label="Any accessibility requirements?" options={['Yes', 'No']} value={v.accessibility} onChange={(x) => set('accessibility', x)} error={errors.accessibility} />
              {v.accessibility === 'Yes' && field('accessibilityDetails', 'What do you need?', { type: 'textarea' }, true)}
              {field('details', 'Additional details', { type: 'textarea', placeholder: 'What is the booking for? Anything we should know?' }, true)}
            </div>

            {message && (
              <p className="pcw-form-message" role="alert">
                {message}
              </p>
            )}
            <button className="pcw-pill pcw-pill-green pcw-submit" disabled={status === 'sending'}>
              {status === 'sending' ? 'Sending…' : 'Send booking request'}
            </button>
          </form>
        )}
    </div>
  );
}
