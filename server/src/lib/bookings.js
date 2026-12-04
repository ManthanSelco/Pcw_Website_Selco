// "Book the space" form: the same questions as the old Google Form, all required,
// plus the date and time of the booking.
import { CITIES, todayIST } from './cities.js';
import { validate } from './validate.js';

export const BOOKING_STATUSES = ['pending', 'confirmed', 'done', 'declined'];
export const STATUS_LABELS = { pending: 'Pending', confirmed: 'Accepted', done: 'Done', declined: 'Rejected' };

export const PURPOSES = ['Cowork in the space', 'Host a meeting', 'Host an event'];
export const COWORK_PEOPLE = ['1-2', '3-4', '4+'];
export const MEETING_PEOPLE = ['2-3', '4-6', '7-10'];
export const EVENT_MAX_PEOPLE = 50;
export const AUDIENCES = ['Internal', 'External'];
export const CONTENT_ACCESS = ['Public', 'Private'];
export const EVENT_TYPES = ['Workshop', 'Conference', 'Panel discussion', 'Walkthrough / immersive experience', 'Exhibition', 'Other'];
export const MEETING_EQUIPMENT = ['Whiteboard', 'Projector & screen', 'Interactive screens', 'Microphones & speakers', 'Other', 'None needed'];
export const EVENT_EQUIPMENT = ['Projector & screen', 'Sound system', 'Microphones', 'Seating', 'Interactive screens', 'High tables', 'Other', 'None needed'];

export const BOOKING_OPTIONS = {
  purposes: PURPOSES,
  audiences: AUDIENCES,
  contentAccess: CONTENT_ACCESS,
  coworkPeople: COWORK_PEOPLE,
  meetingPeople: MEETING_PEOPLE,
  eventMaxPeople: EVENT_MAX_PEOPLE,
  eventTypes: EVENT_TYPES,
  meetingEquipment: MEETING_EQUIPMENT,
  eventEquipment: EVENT_EQUIPMENT,
};

const TIME_RE = /^([01]\d|2[0-3]):[0-5]\d$/;
const list = (v) => (Array.isArray(v) ? v : v == null || v === '' ? [] : [v]).map((x) => String(x).trim()).filter(Boolean);

export function cleanBooking(body = {}) {
  const { data, errors } = validate(body, {
    city: { required: true, options: Object.keys(CITIES) },
    name: { required: true, max: 120 },
    email: { required: true, type: 'email', max: 160 },
    phone: { required: true, type: 'tel' },
    organisation: { required: true, max: 160 },
    purpose: { required: true, options: PURPOSES },
    audience: { required: true, options: AUDIENCES },
    contentAccess: { required: true, options: CONTENT_ACCESS },
    date: { required: true, type: 'date' },
    startTime: { required: true },
    endTime: { required: true },
    accessibility: { required: true, options: ['Yes', 'No'] },
    accessibilityDetails: { max: 1000 },
    details: { required: true, max: 2000 },
  });

  if (data.date && !errors.date && data.date < todayIST()) errors.date = 'Please choose today or a later date';
  for (const k of ['startTime', 'endTime']) if (data[k] && !TIME_RE.test(data[k])) errors[k] = 'Please choose a time';
  if (!errors.startTime && !errors.endTime && data.startTime && data.endTime && data.endTime <= data.startTime) errors.endTime = 'End time must be after the start time';
  if (data.accessibility === 'Yes' && !data.accessibilityDetails) errors.accessibilityDetails = 'Please tell us what you need';
  if (data.accessibility !== 'Yes') data.accessibilityDetails = '';

  // Questions that depend on the purpose
  data.people = '';
  data.eventType = '';
  data.eventTypeOther = '';
  data.equipment = [];
  data.equipmentOther = '';
  const p = data.purpose;
  if (p === 'Cowork in the space') {
    const v = String(body.people ?? '').trim();
    if (!COWORK_PEOPLE.includes(v)) errors.people = 'Please choose an option';
    data.people = v;
  } else if (p === 'Host a meeting' || p === 'Host an event') {
    if (p === 'Host a meeting') {
      const v = String(body.people ?? '').trim();
      if (!MEETING_PEOPLE.includes(v)) errors.people = 'Please choose an option';
      data.people = v;
    } else {
      const n = Number(String(body.people ?? '').trim());
      if (!String(body.people ?? '').trim()) errors.people = 'This field is required';
      else if (!Number.isInteger(n) || n < 1 || n > EVENT_MAX_PEOPLE) errors.people = `Enter a number from 1 to ${EVENT_MAX_PEOPLE}`;
      data.people = Number.isInteger(n) ? n : '';
      const t = String(body.eventType ?? '').trim();
      if (!EVENT_TYPES.includes(t)) errors.eventType = 'Please choose an option';
      data.eventType = t;
      if (t === 'Other') {
        data.eventTypeOther = String(body.eventTypeOther ?? '').trim().slice(0, 200);
        if (!data.eventTypeOther) errors.eventTypeOther = 'Please tell us the type of event';
      }
    }
    const options = p === 'Host a meeting' ? MEETING_EQUIPMENT : EVENT_EQUIPMENT;
    let eq = list(body.equipment).filter((x) => options.includes(x));
    if (eq.includes('None needed')) eq = ['None needed'];
    if (!eq.length) errors.equipment = 'Please choose at least one (or "None needed")';
    data.equipment = eq;
    if (eq.includes('Other')) {
      data.equipmentOther = String(body.equipmentOther ?? '').trim().slice(0, 300);
      if (!data.equipmentOther) errors.equipmentOther = 'Please tell us what else you need';
    }
  }

  return { data, errors, ok: Object.keys(errors).length === 0 };
}

// Older requests used the status "new"; show them as pending.
export function bookingStatus(b) {
  return BOOKING_STATUSES.includes(b?.status) ? b.status : 'pending';
}

export function publicBooking(b) {
  return { ...b, status: bookingStatus(b), history: Array.isArray(b.history) ? b.history : [] };
}

export const CSV_COLUMNS = [
  'createdAt', 'status', 'statusAt', 'city', 'name', 'email', 'phone', 'organisation', 'purpose', 'audience', 'contentAccess', 'date', 'startTime', 'endTime', 'people',
  'eventType', 'eventTypeOther', 'equipment', 'equipmentOther', 'accessibility', 'accessibilityDetails', 'details', 'note',
];

// A time slot is blocked once a booking for it is accepted (status "confirmed").
export const BLOCKING_STATUSES = ['confirmed'];
export const overlaps = (a, b) => a.city === b.city && a.date === b.date && a.startTime < b.endTime && b.startTime < a.endTime;

export async function findClash(collection, slot, exceptId) {
  const same = await collection.find({ city: slot.city, date: slot.date });
  return same.find((b) => String(b._id) !== String(exceptId || '') && BLOCKING_STATUSES.includes(b.status) && b.startTime && overlaps(b, slot)) || null;
}

export async function busySlots(collection, city, date) {
  const same = await collection.find({ city, date });
  return same
    .filter((b) => BLOCKING_STATUSES.includes(b.status) && b.startTime && b.endTime)
    .map((b) => ({ startTime: b.startTime, endTime: b.endTime }))
    .sort((a, b) => a.startTime.localeCompare(b.startTime));
}

export const CLASH_MESSAGE = 'This date and time is already booked. Please choose another date or time.';
