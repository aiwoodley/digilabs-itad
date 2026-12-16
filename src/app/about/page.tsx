import type { Metadata } from "next";
import { PageHero } from "@/components/site/PageHero";
import { PhoneIcon, PHONE_DISPLAY, PHONE_HREF } from "@/components/site/Icons";

export const metadata: Metadata = {
  title: "About DigiLabs ITAD",
  description:
    "DigiLabs ITAD provides NIST 800-88 data destruction and e-waste recycling, processed through R2v3-certified partners. South Florida based — part of the broader DigiLabs family.",
};

export default function AboutPage() {
  return (
    <>
      <PageHero
        title="Documented destruction. Certified recycling partners. No shortcuts."
        lead="DigiLabs ITAD handles retired technology for homes and businesses across Broward, Miami-Dade and Palm Beach, with business pickups statewide by arrangement."
      />

      <section>
        <div className="wrap split">
          <div>
            <h2>IT asset disposition, done to a real standard</h2>
            <p className="lead">
              Pickup or drop-off, documented NIST 800-88 data destruction, and recycling of
              everything that can&apos;t be reused through our R2v3-certified downstream partner.
            </p>
          </div>
          <dl className="methods">
            <div>
              <dt>Sanitization</dt>
              <dd><p>Every data-bearing device is sanitized to NIST SP 800-88 (Clear, Purge or Destroy), with chain of custody tracked from intake to disposition.</p></dd>
            </div>
            <div>
              <dt>Certificate</dt>
              <dd><p>Every job ends with a signed Certificate of Destruction: what was destroyed, how and when, for your compliance records or your own peace of mind.</p></dd>
            </div>
            <div>
              <dt>Service area</dt>
              <dd><p>Residential drop-offs and business pickups across Broward, Miami-Dade and Palm Beach, recurring commercial service, and business pickups elsewhere in Florida by arrangement.</p></dd>
            </div>
          </dl>
        </div>
      </section>

      <section className="band">
        <div className="wrap split">
          <div>
            <h2>Who does what</h2>
          </div>
          <div>
            <p className="lead">
              DigiLabs ITAD handles pickup, serialized inventory, chain of custody and NIST 800-88
              data sanitization. Final shredding and recycling are handled by our R2v3-certified
              downstream partner, and their documentation comes to you along with ours.
            </p>
            <p>
              DigiLabs itself does not currently hold R2v3 or NAID AAA certification. If your
              auditor needs partner certificates, just ask.
            </p>
          </div>
        </div>
      </section>

      <section>
        <div className="wrap split">
          <div>
            <h2>One mission, two arms</h2>
          </div>
          <div>
            <p className="lead">
              DigiLabs ITAD is the recycling and data-destruction arm of DigiLabs. It works
              alongside{" "}
              <a href="https://digilabs-tech.netlify.app" target="_blank" rel="noreferrer">
                DigiLabs Education
              </a>
              , which teaches students technology skills using real, retired hardware.
            </p>
            <p>Different sites and audiences, one commitment: nothing about technology should go to waste.</p>
          </div>
        </div>
      </section>

      <section className="band">
        <div className="wrap band-inner">
          <div>
            <h2>Ready to retire some tech?</h2>
            <p>Schedule a pickup or drop-off, or call to talk through data destruction, bulk pickups or recurring service.</p>
          </div>
          <div className="actions">
            <a href="/#intake" className="btn btn-primary">Schedule a pickup</a>
            <a href={PHONE_HREF} className="btn btn-outline">
              <PhoneIcon /> Call {PHONE_DISPLAY}
            </a>
          </div>
        </div>
      </section>
    </>
  );
}
