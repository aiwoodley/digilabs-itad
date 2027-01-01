import type { Metadata } from "next";
import Link from "next/link";
import { IntakeForm } from "@/components/forms/IntakeForm";
import { PageHero } from "@/components/site/PageHero";
import { PhoneIcon, PHONE_DISPLAY, PHONE_HREF } from "@/components/site/Icons";

export const metadata: Metadata = {
  title: "Services — DigiLabs ITAD",
  description:
    "NIST 800-88 data destruction and e-waste recycling, processed through R2v3-certified partners. South Florida based, business pickups statewide by arrangement.",
};

export default function ServicesPage() {
  return (
    <>
      <PageHero
        title="What DigiLabs ITAD offers"
        lead="Documented data destruction and e-waste recycling for individuals and businesses in Broward, Miami-Dade and Palm Beach, plus business pickups statewide by arrangement. Final recycling goes through our R2v3-certified downstream partner."
      />

      <section>
        <div className="wrap grid grid-2">
          <div className="card">
            <h2 style={{ fontSize: "1.6rem" }}>E-waste pickup and drop-off</h2>
            <p>
              Old tech out of your way this week. Call {PHONE_DISPLAY}, text us, or book online in
              under two minutes. We pick up from homes, offices and schools across Broward,
              Miami-Dade and Palm Beach, and from businesses elsewhere in Florida by arrangement.
              You can also drop off directly.
            </p>
            <p>Sorted and processed in line with Florida DEP requirements.</p>
            <div className="actions" style={{ marginTop: "auto" }}>
              <Link href="/#intake" className="btn btn-primary">Book a pickup online</Link>
              <a href="sms:7542746614" className="btn btn-outline">Text us</a>
            </div>
          </div>
          <div className="card" id="itad">
            <h2 style={{ fontSize: "1.6rem" }}>ITAD and data destruction</h2>
            <p>
              Retire old devices without worrying about what&apos;s still on them. We start with
              an audit of what you have, destroy data to NIST 800-88 with full chain of custody,
              and give you a Certificate of Destruction.
            </p>
            <p>
              Devices with life left are wiped, refurbished, then resold or donated. Drives marked
              for destruction and equipment that can&apos;t be reused go to our R2v3-certified
              downstream partner for shredding and recycling.
            </p>
            <div className="actions" style={{ marginTop: "auto" }}>
              <a href="#business-services" className="btn btn-outline">Request business ITAD</a>
            </div>
          </div>
        </div>
      </section>

      <section className="band">
        <div className="wrap">
          <div className="section-head">
            <h2>How documented destruction works</h2>
            <p>Each device follows the same three steps, and each step leaves a record.</p>
          </div>
          <ol className="process">
            <li>
              <h3>Device audit</h3>
              <p>We log every device by make, model and serial number before anything is touched, so the paper trail runs from intake to disposition.</p>
            </li>
            <li>
              <h3>NIST 800-88 sanitization</h3>
              <p>Clear, Purge or Destroy, whichever the device and your risk call for, with chain-of-custody documentation throughout.</p>
            </li>
            <li>
              <h3>Certificate of Destruction</h3>
              <p>A signed certificate confirming what was destroyed, how and when. Your record for compliance or peace of mind.</p>
            </li>
          </ol>
        </div>
      </section>

      <section className="tight">
        <div className="wrap">
          <div className="guide">
            <div className="guide-icon" aria-hidden="true">PDF</div>
            <div>
              <p className="free">Free download</p>
              <h3>How to responsibly dispose of e-waste</h3>
              <p>What counts as e-waste, how to protect your data before you let a device go, and where it should end up. No sign-up needed.</p>
            </div>
            <a href="/assets/digilabs-ewaste-disposal-guide.pdf" className="btn btn-primary" download>
              Download the guide
            </a>
          </div>
        </div>
      </section>

      <section id="business-services" className="band">
        <div className="wrap intake-grid">
          <div className="intake-aside">
            <h2>Set up recurring collection</h2>
            <p>
              One laptop from a closet or a warehouse of retired equipment, every device gets the
              same documentation. Tell us about your business, what you have on hand, and how often
              you need pickups.
            </p>
            <p>We&apos;ll follow up to schedule a walkthrough and set up a recurring collection.</p>
            <div className="talk">
              <p><strong>Rather talk it through?</strong></p>
              <a href={PHONE_HREF} className="btn btn-outline">
                <PhoneIcon /> Call {PHONE_DISPLAY}
              </a>
            </div>
          </div>
          <div className="form-shell">
            <IntakeForm defaultType="business" />
          </div>
        </div>
      </section>
    </>
  );
}
