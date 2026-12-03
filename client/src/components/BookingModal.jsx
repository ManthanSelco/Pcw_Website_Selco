import { useEffect, useRef, useState } from 'react';
import { api } from '../api.js';

// "Book the space" form (replaces the old Google Form). Every question is required.
const FALLBACK = {
  purposes: ['Cowork in the space', 'Host a meeting', 'Host an event'],
  coworkPeople: ['1-2', '3-4', '4+'],
  meetingPeople: ['2-3', '4-6', '7-10'],
  eventMaxPeople: 50,
  eventTypes: ['Workshop', 'Conference', 'Panel discussion', 'Walkthrough / immersive experience', 'Exhibition', 'Other'],
  meetingEquipment: ['Whiteboard', 'Projector & screen', 'Interactive screens', 'Microphones & speakers', 'Other', 'None needed'],
  eventEquipment: ['Projector & screen', 'Sound system', 'Microphones', 'Seating', 'Interactive screens', 'High tables', 'Other', 'None needed'],
  contactPrefs: ['Contact me via email', 'Add me to the WhatsApp group for updates'],
};

const EMPTY = {
  name: '', email: '', phone: '', organisation: '', purpose: '', date: '', startTime: '', endTime: '',
  people: '', eventType: '', eventTypeOther: '', equipment: [], equipmentOther: '',
  accessibility: '', accessibilityDetails: '', contactPrefs: [], details: '',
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

export default function BookingModal({ cityKey, cityName, onClose }) {
  const [opt, setOpt] = useState(FALLBACK);
  const [v, setV] = useState(EMPTY);
  const [errors, setErrors] = useState({});
  const [status, setStatus] = useState('idle');
  const [message, setMessage] = useState('');
  const box = useRef(null);

  useEffect(() => {
    api('/api/bookings/options').then(setOpt).catch(() => {});
    const prev = document.activeElement;
    document.body.classList.add('pcw-modal-open');
    box.current?.querySelector('input')?.focus();
    const onKey = (e) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', onKey);
    return () => {
      document.body.classList.remove('pcw-modal-open');
      window.removeEventListener('keydown', onKey);
      prev?.focus?.();
    };
  }, [onClose]);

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
    ['name', 'email', 'phone', 'organisation', 'purpose', 'date', 'startTime', 'endTime', 'accessibility', 'details'].forEach(req);
    if (v.email && !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v.email.trim())) e.email = 'Please enter a valid email';
    if (v.date && v.date < todayLocal()) e.date = 'Please choose today or a later date';
    if (v.startTime && v.endTime && v.endTime <= v.startTime) e.endTime = 'End time must be after the start time';
    if (v.purpose) req('people');
    if (isEvent && v.people !== '' && !(Number(v.people) >= 1 && Number(v.people) <= opt.eventMaxPeople)) e.people = `Enter a number from 1 to ${opt.eventMaxPeople}`;
    if (isEvent) req('eventType');
    if (isEvent && v.eventType === 'Other') req('eventTypeOther');
    if ((isMeeting || isEvent) && !v.equipment.length) e.equipment = 'Please choose at least one (or "None needed")';
    if (v.equipment.includes('Other')) req('equipmentOther');
    if (v.accessibility === 'Yes') req('accessibilityDetails');
    if (!v.contactPrefs.length) e.contactPrefs = 'Please choose at least one';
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

  return (
    <div className="pcw-modal-backdrop" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div className="pcw-modal pcw-book-modal" role="dialog" aria-modal="true" aria-labelledby="pcw-book-title" ref={box}>
        <button className="pcw-modal-close" onClick={onClose} aria-label="Close">
          ×
        </button>
        <h2 id="pcw-book-title">Book the space</h2>
        <p className="pcw-modal-intro">PCW space, {cityName}. All fields are required. The PCW team will get back to you to confirm.</p>
        {status === 'done' ? (
          <div className="pcw-modal-done" role="status">
            <p>{message}</p>
            <button className="pcw-pill pcw-pill-pink" onClick={onClose}>
              Close
            </button>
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
              {field('date', 'Date', { type: 'date', min: todayLocal() }, true)}
              {field('startTime', 'Start time', { type: 'time' })}
              {field('endTime', 'End time', { type: 'time' })}

              {isCowork && <Choices name="people" label="How many people?" options={opt.coworkPeople} value={v.people} onChange={(x) => set('people', x)} error={errors.people} />}
              {isMeeting && (
                <Choices name="people" label="Number of participants (max 10)" options={opt.meetingPeople} value={v.people} onChange={(x) => set('people', x)} error={errors.people} />
              )}
              {isEvent && (
                <>
                  {field('people', `Expected participants (max ${opt.eventMaxPeople})`, { type: 'number', min: 1, max: opt.eventMaxPeople, inputMode: 'numeric' }, true)}
                  <Choices name="eventType" label="Type of event" options={opt.eventTypes} value={v.eventType} onChange={(x) => set('eventType', x)} error={errors.eventType} />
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
              <Choices
                name="contactPrefs"
                label="Contact preferences"
                hint="Tick one or both."
                multi
                options={opt.contactPrefs}
                value={v.contactPrefs}
                onChange={(x) => set('contactPrefs', x)}
                error={errors.contactPrefs}
              />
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
    </div>
  );
}
