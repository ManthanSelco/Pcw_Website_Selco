// Email through SMTP (Brevo: smtp-relay.brevo.com). Settings live in server/.env.
// If SMTP is not set, emails are skipped and the website keeps working.
import nodemailer from 'nodemailer';
import { CITIES } from './cities.js';

const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const list = (s) => String(s || '').split(/[,;\s]+/).map((x) => x.trim()).filter((x) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(x));

export const DEFAULT_BOOKING_NOTIFY = 'chetan.k@selcofoundation.org, sharan.n@selcofoundation.org, manthan.j@selcofoundation.org';

export function mailSettings(env = process.env) {
  return {
    host: (env.SMTP_HOST || '').trim(),
    port: Number(env.SMTP_PORT) || 587,
    user: (env.SMTP_USER || '').trim(),
    pass: (env.SMTP_PASS || '').trim(),
    from: (env.MAIL_FROM || '').trim(),
    fromName: (env.MAIL_FROM_NAME || 'PCW Website').trim(),
    bookingTo: list(env.BOOKING_NOTIFY_TO ?? DEFAULT_BOOKING_NOTIFY),
  };
}

// opts.transport lets tests pass a fake transport.
export function createMailer(settings = mailSettings(), opts = {}) {
  const ready = !!(opts.transport || (settings.host && settings.from));
  const transport = ready
    ? opts.transport ||
      nodemailer.createTransport({
        host: settings.host,
        port: settings.port,
        secure: settings.port === 465,
        auth: settings.user ? { user: settings.user, pass: settings.pass } : undefined,
        connectionTimeout: 15000,
        greetingTimeout: 15000,
        socketTimeout: 20000,
      })
    : null;

  async function send(msg) {
    if (!transport) return { skipped: true };
    if (!msg.to?.length) return { skipped: true };
    return transport.sendMail({ from: { name: settings.fromName, address: settings.from || 'no-reply@localhost' }, ...msg });
  }

  return {
    enabled: ready,
    settings,
    send,
    verify: () => (transport?.verify ? transport.verify() : Promise.resolve(false)),
    bookingNotice: (b, siteUrl) => send({ to: settings.bookingTo, ...bookingEmail(b, siteUrl) }),
    // replies go to the PCW team
    bookingAccepted: (b, attachment) =>
      send({ to: [b.email], replyTo: settings.bookingTo.join(', ') || undefined, ...acceptEmail(b), attachments: attachment ? [attachment] : [] }),
    bookingRejected: (b) => send({ to: [b.email], replyTo: settings.bookingTo.join(', ') || undefined, ...rejectEmail(b) }),
  };
}

function fmtDate(iso) {
  if (!iso) return '';
  const d = new Date(`${iso}T00:00:00Z`);
  if (Number.isNaN(d.getTime())) return iso;
  const W = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
  const M = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  return `${W[d.getUTCDay()]}, ${d.getUTCDate()} ${M[d.getUTCMonth()]} ${d.getUTCFullYear()}`;
}
export function time12(t) {
  return fmtTime(t);
}
function fmtTime(t) {
  if (!t) return '';
  const [h, m] = t.split(':').map(Number);
  return `${h % 12 || 12}:${String(m).padStart(2, '0')} ${h < 12 ? 'AM' : 'PM'}`;
}

export function bookingEmail(b, siteUrl = '') {
  const city = CITIES[b.city]?.name || b.city;
  const when = `${fmtDate(b.date)}, ${fmtTime(b.startTime)} – ${fmtTime(b.endTime)}`;
  const rows = [
    ['Name', b.name],
    ['Organisation', b.organisation],
    ['Email', b.email],
    ['Phone', b.phone],
    ['City', city],
    ['Purpose', b.purpose],
    ['Type of event', b.audience],
    ['Content availability', b.contentAccess],
    ['Date & time', when],
    ['People', b.purpose === 'Host an event' ? `${b.people} expected` : b.people],
    ['Event format', b.eventType === 'Other' ? `Other: ${b.eventTypeOther}` : b.eventType],
    ['Equipment', (b.equipment || []).map((x) => (x === 'Other' ? `Other: ${b.equipmentOther}` : x)).join(', ')],
    ['Accessibility', b.accessibility === 'Yes' ? `Yes: ${b.accessibilityDetails}` : b.accessibility],
    ['Additional details', b.details],
    ['Received', new Date(b.createdAt || Date.now()).toLocaleString('en-IN', { timeZone: 'Asia/Kolkata', dateStyle: 'medium', timeStyle: 'short' })],
  ].filter(([, v]) => v !== '' && v != null);
  const admin = siteUrl ? `${siteUrl.replace(/\/+$/, '')}/admin/bookings?tab=pending` : '';
  const subject = `New booking request: ${b.purpose}, ${city}, ${fmtDate(b.date)} (${b.name})`;
  const text = `A new "Book the space" request came in on the PCW website.\n\n${rows.map(([k, v]) => `${k}: ${v}`).join('\n')}\n\n${admin ? `Open in admin: ${admin}\n` : ''}Reply to this email to answer ${b.name} directly.`;
  const html = `<div style="font-family:Arial,Helvetica,sans-serif;color:#1d2b25;max-width:620px">
<h2 style="color:#205c40;margin:0 0 6px">New booking request</h2>
<p style="margin:0 0 16px">A new "Book the space" request came in on the PCW website. Status: <b>Pending</b>.</p>
<table cellpadding="8" cellspacing="0" style="border-collapse:collapse;width:100%;font-size:14px">
${rows.map(([k, v], i) => `<tr style="background:${i % 2 ? '#ffffff' : '#f6f4ea'}"><td style="font-weight:bold;color:#205c40;width:160px;vertical-align:top">${esc(k)}</td><td style="white-space:pre-line">${esc(v)}</td></tr>`).join('\n')}
</table>
${admin ? `<p style="margin:20px 0"><a href="${esc(admin)}" style="background:#205c40;color:#fffde8;padding:12px 20px;border-radius:999px;text-decoration:none;font-weight:bold">Open in admin panel</a></p>` : ''}
<p style="font-size:13px;color:#4b6657">Reply to this email to answer ${esc(b.name)} directly.</p>
</div>`;
  return { subject, text, html, replyTo: b.email ? { name: b.name, address: b.email } : undefined };
}

// ---------- emails to the person who asked for the space ----------
const SIGN = 'Best regards,\nPCW Space Team';
const htmlOf = (text) =>
  `<div style="font-family:Arial,Helvetica,sans-serif;color:#1d2b25;font-size:15px;line-height:1.6;max-width:620px">${text
    .split('\n\n')
    .map((p) => `<p style="margin:0 0 14px">${esc(p).replace(/\n/g, '<br>')}</p>`)
    .join('')}</div>`;

function slotLine(b) {
  const city = CITIES[b.city]?.name || b.city;
  return `${fmtDate(b.date)}, ${fmtTime(b.startTime)} – ${fmtTime(b.endTime)}, PCW Space ${city}`;
}

export function acceptEmail(b) {
  const text = `Dear Sir/Madam,

Thank you for your interest in PCW Space.

Please find the attached document. Kindly fill in all the required details and return the completed form within 2 days so we can proceed further.

Also, please attach relevant photos or posters that reflect the nature and theme of your event.

Thank you for your cooperation.

${SIGN}`;
  return { subject: `PCW Space booking request: next steps (${slotLine(b)})`, text, html: htmlOf(text) };
}

export function rejectEmail(b) {
  const text = `Dear Sir/Madam,

Thank you for your interest in PCW Space.

We regret to inform you that we are unable to accept your booking request for ${slotLine(b)}. The space is not available for this request.

You are welcome to send a new request for another date or time through the "Book the space" form on our website.

Thank you for your understanding.

${SIGN}`;
  return { subject: `PCW Space booking request: update (${slotLine(b)})`, text, html: htmlOf(text) };
}
