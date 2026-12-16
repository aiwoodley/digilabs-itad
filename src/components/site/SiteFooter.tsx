import { PHONE_DISPLAY, PHONE_HREF } from "./Icons";

export function SiteFooter() {
  const year = new Date().getFullYear();

  return (
    <footer className="site-footer">
      <div className="wrap">
        <div className="cols">
          <div>
            <div className="brand" style={{ marginBottom: 14 }}>
              <img src="/assets/digilabs-icon.png" className="brand-mark" alt="" />
              <div className="brand-name">
                DIGI<span>LABS</span>
              </div>
            </div>
            <p>
              NIST 800-88 data destruction and e-waste recycling, with final recycling through
              R2v3-certified partners. Based in South Florida, with business pickups statewide by
              arrangement. Part of the DigiLabs family, alongside{" "}
              <a href="https://digilabs-tech.netlify.app" target="_blank" rel="noreferrer">
                DigiLabs Education
              </a>
              .
            </p>
          </div>
          <div>
            <h2>Recycle</h2>
            <ul>
              <li><a href="/services">E-waste pickup</a></li>
              <li><a href="/services#itad">ITAD &amp; data destruction</a></li>
              <li><a href="/#intake">Schedule a pickup</a></li>
            </ul>
          </div>
          <div>
            <h2>Get involved</h2>
            <ul>
              <li><a href="/pledge">The pledge</a></li>
              <li><a href="/get-involved#business">Business upcycle program</a></li>
              <li><a href="/get-involved">Donate a device</a></li>
            </ul>
          </div>
          <div>
            <h2>Contact</h2>
            <ul>
              <li><a href={PHONE_HREF}>{PHONE_DISPLAY}</a></li>
              <li><a href="mailto:admin@digi-labs.org">admin@digi-labs.org</a></li>
              <li><a href="/about">About DigiLabs ITAD</a></li>
            </ul>
          </div>
        </div>
        <p className="fine">© {year} DigiLabs ITAD. Data destruction and e-waste recycling through R2v3-certified partners.</p>
      </div>
    </footer>
  );
}
