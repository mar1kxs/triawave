import { SITE } from "../../config/site";
import { SERVICES } from "../../content/services";
import { AppLink } from "../ui/AppLink";
import { openCookieSettings } from "./CookieConsent";

export function Footer() {
  return (
    <>
      <footer className="site-footer">
        <div className="footer-primary">
          <div>
            <h3>Explore / Triawave</h3>
            <AppLink href="/work">Work</AppLink>
            <AppLink href="/#services">Services</AppLink>
            <AppLink href="/about">About</AppLink>
            <AppLink href={SITE.contactUrl}>Contact</AppLink>
          </div>
          <div className="footer-contact">
            <h3>Get in touch</h3>
            <a className="footer-email" href={`mailto:${SITE.email}`}>{SITE.email}</a>
            <p>
              <a className="footer-social" href="https://www.instagram.com/triawavestudio/" target="_blank" rel="noopener noreferrer">Instagram</a><i />
              <a className="footer-social" href="https://t.me/Triawave" target="_blank" rel="noopener noreferrer">Telegram</a><i />
              <a className="footer-social" href="https://wa.me/message/NQ7QA5B6J7C4H1" target="_blank" rel="noopener noreferrer">WhatsApp</a>
            </p>
            <p><a className="footer-social" href="https://www.upwork.com/agencies/2113366076931703146/" target="_blank" rel="noopener noreferrer">Upwork</a></p>
          </div>
        </div>
        <div className="footer-services">
          <h3>Services index</h3>
          <div>
            {SERVICES.map((service) => (
              <AppLink href={service.path} key={service.path}>
                <span>{service.number}</span>{service.title}<b className="footer-service-arrow" aria-hidden="true" />
              </AppLink>
            ))}
          </div>
        </div>
      </footer>
      <div className="legal-strip">
        <span>© {SITE.legalYear} {SITE.name}</span>
        <span>Europe / Worldwide</span>
        <AppLink href="/cookie-policy">Cookie Policy</AppLink>
        <button className="cookie-settings-link" type="button" onClick={openCookieSettings}>Cookie Settings</button>
        <AppLink href="/privacy-policy">Privacy Policy</AppLink>
      </div>
    </>
  );
}
