import SiteChrome from '../components/SiteChrome.jsx';
import BookingForm from '../components/BookingForm.jsx';
import '../styles/pages.css';

// /space/<city>/book: the "Book the space" form on its own page (opens in a new tab from the city page).
export default function BookingPage({ cityKey, cityName }) {
  return (
    <SiteChrome active="" light>
      <section className="pcw-book-page">
        <div className="pcw-book-card">
          <a className="pcw-book-back" href={`/space/${cityKey}`}>
            ← PCW {cityName}
          </a>
          <h1>Book the space</h1>
          <p className="pcw-book-intro">
            PCW space, {cityName}. Host a workshop, a meeting or a community event, or cowork with your team. All fields are required. The PCW team will get back to you to confirm.
          </p>
          <BookingForm cityKey={cityKey} cityName={cityName} />
        </div>
      </section>
    </SiteChrome>
  );
}
