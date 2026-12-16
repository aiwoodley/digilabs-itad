import type { Metadata } from "next";
import { IntakeForm } from "@/components/forms/IntakeForm";
import { CustodyTrace } from "@/components/site/CustodyTrace";
import { PhoneIcon, PHONE_DISPLAY, PHONE_HREF } from "@/components/site/Icons";

export const metadata: Metadata = {
  title: "DigiLabs ITAD — Data Destruction & E-Waste Recycling",
  description:
    "NIST 800-88 data destruction and e-waste recycling, processed through R2v3-certified partners. South Florida based, business pickups statewide by arrangement. Call 754-274-6614.",
};

export default function HomePage() {
  return (
    <>
      <section className="hero inverse trace-ground">
        <div className="wrap hero-grid">
          <div>
            <h1>Retire your old tech without the data&#8209;leak worry.</h1>
            <p className="lead">
              We pick up or take drop-offs of retired computers, phones and office equipment,
              destroy the data to NIST 800-88, and give you a serialized Certificate of
              Destruction. Working devices get a second life. The rest is recycled through our
              R2v3-certified partner.
            </p>
            <div className="actions">
              <a href="#intake" className="btn btn-primary">Schedule a pickup or drop-off</a>
              <a href={PHONE_HREF} className="btn btn-outline">
                <PhoneIcon /> Call {PHONE_DISPLAY}
              </a>
            </div>
            <p className="hero-area">
              Homes, offices and schools in Broward, Miami-Dade and Palm Beach. Business pickups
              anywhere in Florida by arrangement.
            </p>
          </div>
          <CustodyTrace />
        </div>
      </section>

      <section className="facts" aria-label="At a glance">
        <div className="wrap">
          <ul>
            <li><strong>NIST SP 800-88</strong><span>Clear, Purge or Destroy on every data-bearing device</span></li>
            <li><strong>Serialized certificate</strong><span>Proof of what was destroyed, how and when</span></li>
            <li><strong>R2v3-certified partner</strong><span>Handles final shredding and recycling</span></li>
            <li><strong>Reply in one business day</strong><span>Pricing and timing confirmed before pickup</span></li>
          </ul>
        </div>
      </section>

      <section>
        <div className="wrap">
          <div className="section-head">
            <h2>Three steps and it&apos;s handled</h2>
            <p>A single laptop or a truckload from the office, the steps are the same.</p>
          </div>
          <ol className="process">
            <li>
              <h3>Tell us what you&apos;ve got</h3>
              <p>Call, text or use the form below. Rough counts are fine.</p>
            </li>
            <li>
              <h3>We pick it up, or you drop it off</h3>
              <p>We confirm a time that works. Every data-bearing device is logged and sanitized to NIST 800-88, with documentation.</p>
            </li>
            <li className="life">
              <h3>Your tech gets a second life</h3>
              <p>Working devices are refurbished and resold or donated. Everything else goes to our R2v3-certified recycling partner.</p>
            </li>
          </ol>
        </div>
      </section>

      <section className="band" style={{ borderBottom: "1px solid var(--border-subtle)" }}>
        <div className="wrap split">
          <div>
            <h2>NIST 800-88 destruction, matched to the device</h2>
            <p className="lead">
              NIST Special Publication 800-88 is the standard businesses and auditors ask for. It
              defines three levels of sanitization. We pick the one that fits the device and how
              sensitive the data is, or the one you ask for.
            </p>
            <p>
              Chain of custody is tracked from pickup to final disposition, and the method used is
              recorded for each device on your Certificate of Destruction.
            </p>
            <a href="/services#itad" className="btn btn-outline" style={{ marginTop: 8 }}>See the full process</a>
          </div>
          <dl className="methods">
            <div>
              <dt>Clear<span className="mono">Overwrite</span></dt>
              <dd><p>Data is overwritten through the drive&apos;s normal interface. Protects against everyday recovery tools, and the device can be reused.</p></dd>
            </div>
            <div>
              <dt>Purge<span className="mono">Secure erase</span></dt>
              <dd><p>Firmware-level or cryptographic erase that holds up against laboratory recovery. Drives can still be reused.</p></dd>
            </div>
            <div>
              <dt>Destroy<span className="mono">Shred</span></dt>
              <dd><p>The media is physically destroyed, through our R2v3-certified downstream partner. For drives that are failed, unwipeable or too sensitive to reuse.</p></dd>
            </div>
          </dl>
        </div>
      </section>

      <section>
        <div className="wrap">
          <div className="section-head">
            <h2>Who does what, plainly</h2>
            <p>
              DigiLabs does not currently hold R2v3 or NAID AAA certification itself. Here is
              exactly which work we do and which goes to our certified partner.
            </p>
          </div>
          <div className="roles">
            <div>
              <h3>DigiLabs ITAD</h3>
              <ul>
                <li>Pickup and drop-off</li>
                <li>Serialized inventory of every device</li>
                <li>Chain of custody</li>
                <li>NIST 800-88 data sanitization</li>
                <li>Refurbishing devices that still work</li>
              </ul>
            </div>
            <div className="partner">
              <h3>Our R2v3-certified partner</h3>
              <ul>
                <li>Final drive shredding</li>
                <li>Recycling of everything that can&apos;t be reused</li>
                <li>Downstream documentation, sent to you with ours</li>
              </ul>
            </div>
          </div>
          <p className="roles-note">If your auditor needs partner certificates, ask and we&apos;ll send them.</p>
        </div>
      </section>

      <section id="intake" className="band">
        <div className="wrap intake-grid">
          <div className="intake-aside">
            <h2>Tell us what you&apos;re retiring</h2>
            <p>
              Individuals and businesses both use this form. Give us rough counts, whether drives
              are still inside, and what kind of data might be on them.
            </p>
            <p>
              We&apos;ll confirm pricing and timing within one business day. We log every serial
              number ourselves at pickup, and you get a serialized Certificate of Destruction when
              the job closes.
            </p>
            <div className="talk">
              <p><strong>Prefer to talk it through?</strong> We can walk through data destruction, bulk pickups or drive logistics on the phone.</p>
              <a href={PHONE_HREF} className="btn btn-outline">
                <PhoneIcon /> Call {PHONE_DISPLAY}
              </a>
            </div>
          </div>
          <div className="form-shell">
            <IntakeForm />
          </div>
        </div>
      </section>

      <section className="tight">
        <div className="wrap band-inner">
          <div>
            <h2>Beyond a single drop-off</h2>
            <p>Businesses can set up recurring upcycle pickups, and anyone can take the DigiLabs pledge to keep tech out of landfills.</p>
          </div>
          <div className="actions">
            <a href="/get-involved#business" className="btn btn-primary">Set up business pickups</a>
            <a href="/pledge" className="btn btn-outline">Take the pledge</a>
          </div>
        </div>
      </section>
    </>
  );
}
