import { useEffect, useState } from 'react';
import { useAdmin, Link } from './AdminApp.jsx';
import { DOC_ACCEPT, checkDoc, uploadDoc, fileSize } from './docUpload.js';

const DEFAULT_FORM = 'https://docs.google.com/forms/d/e/1FAIpQLScu0Rj-afE8XjFxZjLldXBF4JNQ0GywJl329n9rbpgaVySreg/viewform';

function EmailStatus() {
  const { call, notify } = useAdmin();
  const [mail, setMail] = useState(null);
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    call('/api/admin/email').then(setMail).catch(() => setMail({ enabled: false, to: [] }));
  }, [call]);
  if (!mail) return null;
  return (
    <div className="adm-email">
      <h3>Booking emails</h3>
      {mail.enabled ? (
        <>
          <p className="adm-muted">
            Every new request is emailed to <b>{mail.to.join(', ')}</b> from <b>{mail.from}</b>.
          </p>
          <button
            type="button"
            className="adm-btn"
            disabled={busy}
            onClick={async () => {
              setBusy(true);
              try {
                notify((await call('/api/admin/email/test', {})).message);
              } catch (e) {
                notify(e.message, 'err');
              }
              setBusy(false);
            }}
          >
            {busy ? 'Sending…' : 'Send a test email'}
          </button>
        </>
      ) : (
        <p className="adm-muted">
          Email is <b>off</b>. Add the SMTP settings (Brevo) in <code>server/.env</code> on the server and restart the website.
        </p>
      )}
    </div>
  );
}

const ATTACH_MAX_MB = 10;

function BookingAttachment() {
  const { call, notify } = useAdmin();
  const [data, setData] = useState(null);
  const [pct, setPct] = useState(null);
  const [err, setErr] = useState('');
  useEffect(() => {
    call('/api/admin/booking-mail').then(setData).catch(() => setData({ attachment: null }));
  }, [call]);
  async function save(attachment) {
    const r = await call('/api/admin/booking-mail', { attachment }, 'PUT');
    setData((d) => ({ ...d, attachment: r.attachment }));
  }
  async function pick(e) {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    let problem = checkDoc(file);
    if (!problem && file.size > ATTACH_MAX_MB * 1024 * 1024) problem = `“${file.name}” is ${fileSize(file.size)}. Email attachments must be ${ATTACH_MAX_MB} MB or smaller.`;
    if (problem) return setErr(problem);
    setErr('');
    try {
      const up = await uploadDoc(file, setPct);
      await save(up);
      notify('Document saved');
    } catch (x) {
      setErr(x.message);
    }
    setPct(null);
  }
  if (!data) return null;
  const a = data.attachment;
  return (
    <div className="adm-email">
      <h3>Document sent with the "Accepted" email</h3>
      <p className="adm-muted">When you press Accept on a booking, the person gets an email with this document attached (PDF or Word, up to {ATTACH_MAX_MB} MB).</p>
      {a ? (
        <p>
          <b>{a.name}</b> <span className="adm-muted">{fileSize(a.size)}</span>
        </p>
      ) : (
        <p className="adm-error">No document yet. Upload one, otherwise bookings cannot be accepted.</p>
      )}
      <div className="adm-row">
        <label className="adm-btn">
          {pct != null ? `Uploading… ${pct}%` : a ? 'Replace document' : 'Upload document'}
          <input type="file" accept={DOC_ACCEPT} hidden onChange={pick} disabled={pct != null} />
        </label>
        {a && (
          <button
            type="button"
            className="adm-btn adm-btn-ghost adm-btn-danger"
            onClick={async () => {
              await save(null);
              notify('Document removed');
            }}
          >
            Remove
          </button>
        )}
      </div>
      {err && <p className="adm-field-error">{err}</p>}
    </div>
  );
}

export default function Settings() {
  const { call, notify, me } = useAdmin();
  const [url, setUrl] = useState(null);
  const [seo, setSeo] = useState({ googleVerification: '', bingVerification: '', sameAs: '' });
  const [seoErr, setSeoErr] = useState({});
  const [seoBusy, setSeoBusy] = useState(false);
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    call('/api/admin/site')
      .then((s) => {
        setUrl(s.bookingUrl);
        setSeo({ googleVerification: s.googleVerification || '', bingVerification: s.bingVerification || '', sameAs: (s.sameAs || []).join('\n') });
      })
      .catch(() => setUrl(''));
  }, [call]);

  async function save(e) {
    e.preventDefault();
    setErr('');
    setBusy(true);
    try {
      const s = await call('/api/admin/site', { ...seo, bookingUrl: url.trim() }, 'PUT');
      setUrl(s.bookingUrl);
      notify('Booking form link saved');
    } catch (x) {
      setErr(x.errors?.bookingUrl || x.message);
    } finally {
      setBusy(false);
    }
  }

  async function saveSeo(e) {
    e.preventDefault();
    setSeoErr({});
    setSeoBusy(true);
    try {
      const s = await call('/api/admin/site', { ...seo, bookingUrl: url || '' }, 'PUT');
      setSeo({ googleVerification: s.googleVerification, bingVerification: s.bingVerification, sameAs: (s.sameAs || []).join('\n') });
      notify('Search settings saved');
    } catch (x) {
      setSeoErr(x.errors || { googleVerification: x.message });
    } finally {
      setSeoBusy(false);
    }
  }
  const origin = window.location.origin;

  return (
    <>
      <div className="adm-head">
        <h1>Settings</h1>
      </div>

      <div className="adm-card adm-form adm-narrow">
        <h2>“Book the space” form</h2>
        <p className="adm-muted">
          The “Book the space” button on the Bangalore and Guwahati pages now opens the website’s own booking form (the Google Form is no longer used). Requests
          appear in <Link to="/admin/bookings">Space bookings</Link> with the date, time and status.
        </p>
        <EmailStatus />
        <BookingAttachment />
      </div>

      <form className="adm-card adm-form adm-narrow" onSubmit={saveSeo} noValidate>
        <h2>Google and AI search (SEO / AEO)</h2>
        <p className="adm-muted">
          Every page already sends Google and AI assistants (ChatGPT, Perplexity, Gemini, Claude) its title, description, share preview and structured data. To
          show up faster, add the website in{' '}
          <a href="https://search.google.com/search-console" target="_blank" rel="noreferrer">
            Google Search Console
          </a>{' '}
          and{' '}
          <a href="https://www.bing.com/webmasters" target="_blank" rel="noreferrer">
            Bing Webmaster Tools
          </a>{' '}
          (Bing also feeds ChatGPT search), choose the “HTML tag” method, paste the code here, then submit the sitemap.
        </p>
        <div className={`adm-field is-wide ${seoErr.googleVerification ? 'has-error' : ''}`}>
          <label>
            <span className="adm-label">Google verification code</span>
            <input value={seo.googleVerification} onChange={(e) => setSeo((s) => ({ ...s, googleVerification: e.target.value }))} placeholder='Paste the code or the whole <meta name="google-site-verification" …> tag' />
          </label>
          {seoErr.googleVerification && <span className="adm-field-error">{seoErr.googleVerification}</span>}
        </div>
        <div className={`adm-field is-wide ${seoErr.bingVerification ? 'has-error' : ''}`}>
          <label>
            <span className="adm-label">Bing verification code</span>
            <input value={seo.bingVerification} onChange={(e) => setSeo((s) => ({ ...s, bingVerification: e.target.value }))} placeholder='Paste the code or the whole <meta name="msvalidate.01" …> tag' />
          </label>
          {seoErr.bingVerification && <span className="adm-field-error">{seoErr.bingVerification}</span>}
        </div>
        <div className={`adm-field is-wide ${seoErr.sameAs ? 'has-error' : ''}`}>
          <label>
            <span className="adm-label">PCW's official profiles (one link per line)</span>
            <textarea rows={4} value={seo.sameAs} onChange={(e) => setSeo((s) => ({ ...s, sameAs: e.target.value }))} placeholder={'https://www.linkedin.com/company/…\nhttps://www.youtube.com/@…\nhttps://www.instagram.com/…'} />
          </label>
          {seoErr.sameAs ? <span className="adm-field-error">{seoErr.sameAs}</span> : <span className="adm-hint">LinkedIn, YouTube, Instagram, X… Google and AI tools use these to know they belong to PCW.</span>}
        </div>
        <div className="adm-row">
          <button className="adm-btn adm-btn-primary" disabled={seoBusy || url === null}>
            {seoBusy ? 'Saving…' : 'Save'}
          </button>
        </div>
        <p className="adm-muted">Files for search engines (they update by themselves when you add events or recordings):</p>
        <ul className="adm-links">
          <li>
            <a href="/sitemap.xml" target="_blank" rel="noreferrer">{origin}/sitemap.xml</a>: submit this in Search Console and Bing
          </li>
          <li>
            <a href="/robots.txt" target="_blank" rel="noreferrer">{origin}/robots.txt</a>: lets Google and AI crawlers in, keeps the admin panel out
          </li>
          <li>
            <a href="/faq" target="_blank" rel="noreferrer">{origin}/faq</a>: questions and answers (edit them in Admin &gt; FAQ)
          </li>
          <li>
            <a href="/llms.txt" target="_blank" rel="noreferrer">{origin}/llms.txt</a>: a short summary of PCW for AI assistants
          </li>
        </ul>
      </form>

      <section className="adm-card adm-form adm-narrow">
        <h2>Admin login</h2>
        <p className="adm-muted">
          Login ID: <b>{me.username}</b>
        </p>
        <p className="adm-muted">
          The login ID and password are set in the file <code>server/.env</code>:
        </p>
        <pre className="adm-code">{`ADMIN_USERNAME=${me.username}\nADMIN_PASSWORD=your-new-password`}</pre>
        <p className="adm-muted">Change these two lines, save the file and restart the server. The new login works right away.</p>
      </section>
    </>
  );
}
