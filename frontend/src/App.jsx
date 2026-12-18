import { useEffect, useState } from 'react';
import { fetchCustomerProfile } from './api/client';
import AboutPage from './components/AboutPage';
import BookingConfirmation from './components/BookingConfirmation';
import BookingForm from './components/BookingForm';
import ContactPage from './components/ContactPage';
import CustomerAuthPage from './components/CustomerAuthPage';
import FaqsPage from './components/FaqsPage';
import HomePage from './components/HomePage';
import OwnerDashboard from './components/OwnerDashboard';
import ServicesPage from './components/ServicesPage';
import TrackBookingPage from './components/TrackBookingPage';
import VehicleDetailsPage from './components/VehicleDetailsPage';
import VehiclesPage from './components/VehiclesPage';
import WhyChooseUsPage from './components/WhyChooseUsPage';

const BUSINESS_NAME = 'TRANSOVA';
const BUSINESS_TAGLINE = 'Move Beyond Limits.';
const BUSINESS_PHONE = import.meta.env.VITE_BUSINESS_PHONE || '+91 98765 43210';
const BUSINESS_EMAIL =
  import.meta.env.VITE_BUSINESS_EMAIL || 'support@swiftmovelogistics.in';
const BUSINESS_ADDRESS =
  import.meta.env.VITE_BUSINESS_ADDRESS ||
  '100 Feet Road, Indiranagar, Bengaluru, Karnataka 560038';
const CUSTOMER_TOKEN_KEY = 'logistics_customer_token';

export default function App() {
  const [page, setPage] = useState('home');
  const [confirmedBooking, setConfirmedBooking] = useState(null);
  const [preselectedVehicleId, setPreselectedVehicleId] = useState(null);
  const [preselectedType, setPreselectedType] = useState('all');
  const [vehiclePageCategory, setVehiclePageCategory] = useState('all');
  const [selectedCatalogVehicle, setSelectedCatalogVehicle] = useState(null);
  const [selectedVehicleForDetails, setSelectedVehicleForDetails] = useState(null);
  const [quickDraft, setQuickDraft] = useState(null);
  const [trackLookup, setTrackLookup] = useState(null);

  const [customerToken, setCustomerToken] = useState(
    () => localStorage.getItem(CUSTOMER_TOKEN_KEY) || ''
  );
  const [customer, setCustomer] = useState(null);

  useEffect(() => {
    if (!customerToken) {
      setCustomer(null);
      return;
    }
    fetchCustomerProfile(customerToken)
      .then((res) => setCustomer(res.customer))
      .catch(() => {
        localStorage.removeItem(CUSTOMER_TOKEN_KEY);
        setCustomerToken('');
        setCustomer(null);
      });
  }, [customerToken]);

  const navItems = [
    { key: 'home', label: 'Home' },
    { key: 'vehicles', label: 'Vehicles' },
    { key: 'services', label: 'Services' },
    { key: 'track', label: 'Tracking' },
    { key: 'about', label: 'About' },
    { key: 'contact', label: 'Contact' },
    { key: 'account', label: customer ? `My Account (${customer.name.split(' ')[0]})` : 'Login' },
    { key: 'admin', label: 'Admin' },
  ];

  function navigateTo(nextPage) {
    if (['goods', 'passenger', 'bikes', 'luxury'].includes(nextPage)) {
      setVehiclePageCategory(nextPage);
      setPage('vehicles');
      window.scrollTo({ top: 0, behavior: 'smooth' });
      return;
    }
    if (nextPage === 'vehicles') {
      setVehiclePageCategory('all');
    }
    setPage(nextPage);
    if (nextPage !== 'book') {
      setConfirmedBooking(null);
    }
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  function handleBookVehicle(vehicle) {
    const resolvedType = vehicle.backendType || vehicle.type || 'lorry';
    const numericId = typeof vehicle.id === 'number' ? vehicle.id : null;
    setSelectedCatalogVehicle(vehicle);
    setPreselectedType(resolvedType);
    setPreselectedVehicleId(numericId);
    setConfirmedBooking(null);
    setPage('book');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  function handleViewDetails(vehicle) {
    setSelectedVehicleForDetails(vehicle);
    setPage('vehicle-details');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  function handleBookCategory(type, draft = null) {
    setPreselectedType(type || 'all');
    setPreselectedVehicleId(null);
    setQuickDraft(draft);
    setConfirmedBooking(null);
    setPage('book');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  function handleTrackLookup(code, mobile) {
    setTrackLookup({ code, mobile, ts: Date.now() });
    setPage('track');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  function handleAuthSuccess(token, cust) {
    localStorage.setItem(CUSTOMER_TOKEN_KEY, token);
    setCustomerToken(token);
    setCustomer(cust);
  }

  function handleCustomerLogout() {
    localStorage.removeItem(CUSTOMER_TOKEN_KEY);
    setCustomerToken('');
    setCustomer(null);
  }

  const whatsappDigits = BUSINESS_PHONE.replace(/\D/g, '');

  return (
    <div className="app-shell">
      {/* 1. Top Utility Bar */}
      <div className="utility-bar no-print">
        <div className="utility-bar-inner">
          <div className="utility-links">
            <a href={`tel:${BUSINESS_PHONE.replace(/\s+/g, '')}`} className="utility-link">
              📞 {BUSINESS_PHONE}
            </a>
            <a
              href={`https://wa.me/${whatsappDigits}`}
              target="_blank"
              rel="noreferrer"
              className="utility-link"
            >
              💬 WhatsApp Dispatch
            </a>
            <a href={`mailto:${BUSINESS_EMAIL}`} className="utility-link">
              ✉️ {BUSINESS_EMAIL}
            </a>
          </div>
          <div className="utility-badge">24×7 Pan-India • ₹ INR • IST</div>
        </div>
      </div>

      {/* 2. Sticky Navbar */}
      <header className="topbar no-print">
        <div className="topbar-inner">
          <div
            className="brand"
            role="button"
            tabIndex={0}
            onClick={() => navigateTo('home')}
            onKeyDown={(e) => e.key === 'Enter' && navigateTo('home')}
          >
            <div className="brand-mark" aria-hidden="true">
              TR
            </div>
            <div>
              <h1 className="brand-title">{BUSINESS_NAME}</h1>
              <span className="brand-sub">{BUSINESS_TAGLINE}</span>
            </div>
          </div>

          <nav className="nav-bar" aria-label="Main navigation">
            {navItems.map((item) => (
              <button
                key={item.key}
                type="button"
                className={`nav-btn ${page === item.key ? 'active' : ''}`}
                onClick={() => navigateTo(item.key)}
              >
                {item.label}
              </button>
            ))}
            <button
              type="button"
              className="btn-cta-nav"
              onClick={() => handleBookCategory('all')}
            >
              Get a Quote
            </button>
          </nav>
        </div>
      </header>

      <main className="container">
        {page === 'home' && (
          <HomePage
            onNavigate={navigateTo}
            onBookCategory={handleBookCategory}
            onBookVehicle={handleBookVehicle}
            onTrackLookup={handleTrackLookup}
          />
        )}

        {page === 'vehicles' && (
          <VehiclesPage
            initialCategory={vehiclePageCategory}
            onBookVehicle={handleBookVehicle}
            onViewDetails={handleViewDetails}
          />
        )}

        {page === 'vehicle-details' && (
          <VehicleDetailsPage
            vehicle={selectedVehicleForDetails}
            onBack={() => navigateTo('vehicles')}
            onBookVehicle={handleBookVehicle}
          />
        )}

        {page === 'services' && <ServicesPage onNavigate={navigateTo} />}

        {page === 'faqs' && <FaqsPage onNavigate={navigateTo} />}

        {page === 'book' &&
          (confirmedBooking ? (
            <BookingConfirmation
              booking={confirmedBooking}
              onBookAnother={() => setConfirmedBooking(null)}
              onTrackLive={handleTrackLookup}
            />
          ) : (
            <BookingForm
              initialVehicleId={preselectedVehicleId}
              initialTypeFilter={preselectedType}
              initialCatalogVehicle={selectedCatalogVehicle}
              initialQuickDraft={quickDraft}
              customer={customer}
              customerToken={customerToken}
              onBookingConfirmed={(booking) => setConfirmedBooking(booking)}
            />
          ))}

        {page === 'track' && <TrackBookingPage initialLookup={trackLookup} />}

        {page === 'why' && <WhyChooseUsPage onNavigate={navigateTo} />}

        {page === 'about' && <AboutPage onNavigate={navigateTo} />}

        {page === 'contact' && <ContactPage onNavigate={navigateTo} />}

        {page === 'admin' && <OwnerDashboard />}

        {page === 'account' && (
          <CustomerAuthPage
            customer={customer}
            customerToken={customerToken}
            onAuthSuccess={handleAuthSuccess}
            onLogout={handleCustomerLogout}
            onTrackBooking={handleTrackLookup}
            onNavigate={navigateTo}
          />
        )}
      </main>

      {/* 11. Footer */}
      <footer className="site-footer no-print">
        <div className="footer-grid">
          <div className="footer-brand-col">
            <div className="footer-logo-row">
              <div className="brand-mark" aria-hidden="true">
                SM
              </div>
              <div>
                <strong className="footer-brand-name">{BUSINESS_NAME}</strong>
                <div className="footer-brand-tag">
                  Cars • Buses • Bikes • Lorries | ₹ INR • IST
                </div>
              </div>
            </div>
            <p className="footer-desc">
              Reliable multi-vehicle logistics, parcel delivery, and passenger transport
              across India with transparent ₹ pricing and instant owner dispatch alerts.
            </p>
            <div className="footer-socials" aria-label="Social media links">
              <a href="#facebook" onClick={(e) => e.preventDefault()} aria-label="Facebook">
                <svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor">
                  <path d="M22 12c0-5.52-4.48-10-10-10S2 6.48 2 12c0 4.99 3.66 9.13 8.44 9.88v-6.99H7.9v-2.89h2.54V9.8c0-2.51 1.49-3.89 3.78-3.89 1.09 0 2.24.2 2.24.2v2.46h-1.26c-1.24 0-1.63.77-1.63 1.56v1.87h2.78l-.44 2.89h-2.34v6.99C18.34 21.13 22 16.99 22 12z" />
                </svg>
              </a>
              <a href="#instagram" onClick={(e) => e.preventDefault()} aria-label="Instagram">
                <svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor">
                  <path d="M7.75 2h8.5A5.75 5.75 0 0 1 22 7.75v8.5A5.75 5.75 0 0 1 16.25 22h-8.5A5.75 5.75 0 0 1 2 16.25v-8.5A5.75 5.75 0 0 1 7.75 2zm0 2A3.75 3.75 0 0 0 4 7.75v8.5A3.75 3.75 0 0 0 7.75 20h8.5A3.75 3.75 0 0 0 20 16.25v-8.5A3.75 3.75 0 0 0 16.25 4h-8.5zm8.75 1.5a1 1 0 1 1 0 2 1 1 0 0 1 0-2zM12 7a5 5 0 1 1 0 10 5 5 0 0 1 0-10zm0 2a3 3 0 1 0 0 6 3 3 0 0 0 0-6z" />
                </svg>
              </a>
              <a href="#linkedin" onClick={(e) => e.preventDefault()} aria-label="LinkedIn">
                <svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor">
                  <path d="M19 3a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h14m-.5 15.5v-5.3a3.26 3.26 0 0 0-3.26-3.26c-.85 0-1.84.52-2.28 1.3v-1.11h-2.79v8.37h2.79v-4.93c0-.77.62-1.4 1.39-1.4a1.4 1.4 0 0 1 1.4 1.4v4.93h2.75M6.88 8.56a1.68 1.68 0 0 0 1.68-1.68c0-.93-.75-1.69-1.68-1.69a1.69 1.69 0 0 0-1.69 1.69c0 .93.76 1.68 1.69 1.68m1.39 9.94v-8.37H5.5v8.37h2.77z" />
                </svg>
              </a>
            </div>
          </div>

          <div>
            <h4 className="footer-heading">Quick Links</h4>
            <div className="footer-links-col">
              <button type="button" onClick={() => navigateTo('home')}>
                Home
              </button>
              <button type="button" onClick={() => navigateTo('vehicles')}>
                Vehicles &amp; Fleet
              </button>
              <button type="button" onClick={() => navigateTo('book')}>
                Book Now
              </button>
              <button type="button" onClick={() => navigateTo('track')}>
                Live GPS Track
              </button>
              <button type="button" onClick={() => navigateTo('about')}>
                About Us
              </button>
            </div>
          </div>

          <div>
            <h4 className="footer-heading">Account &amp; Portal</h4>
            <div className="footer-links-col">
              <button type="button" onClick={() => navigateTo('account')}>
                Customer Login / Register
              </button>
              <button type="button" onClick={() => navigateTo('contact')}>
                Support &amp; Contact
              </button>
              <button type="button" onClick={() => navigateTo('admin')}>
                Owner / Admin Dashboard
              </button>
            </div>
          </div>

          <div>
            <h4 className="footer-heading">Contact Dispatch</h4>
            <div className="footer-contact-list">
              <p>📞 {BUSINESS_PHONE}</p>
              <p>✉️ {BUSINESS_EMAIL}</p>
              <p>📍 {BUSINESS_ADDRESS}</p>
            </div>
          </div>
        </div>

        <div className="footer-bottom">
          <span>
            © {new Date().getFullYear()} {BUSINESS_NAME}. All rights reserved.
          </span>
          <span>All prices in ₹ INR • Timings in IST (Asia/Kolkata)</span>
        </div>
      </footer>
    </div>
  );
}
