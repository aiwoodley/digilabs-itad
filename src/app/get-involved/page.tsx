import type { Metadata } from "next";
import Link from "next/link";
import { IntakeForm } from "@/components/forms/IntakeForm";
import { PageHero } from "@/components/site/PageHero";
import { PhoneIcon, PHONE_DISPLAY, PHONE_HREF } from "@/components/site/Icons";

export const metadata: Metadata = {
  title: "Get Involved — DigiLabs ITAD",
  description: "Donate technology, partner with DigiLabs ITAD to upcycle your business's e-waste, or take the pledge.",
};

export default function GetInvolvedPage() {
  return (
    <>
      <PageHero
        title="Get involved"
        lead="One old laptop or a warehouse of retired equipment, there's a way to put it to better use."
      />

      <section>
        <div className="wrap">
          <div className="paths">
            <div>
              <h2 style={{ fontSize: "1.45rem" }}>Donate a device</h2>
              <p>Use the pickup and drop-off form, or call us and we&apos;ll take care of the rest. Working devices are refurbished and passed on.</p>
              <Link href="/#intake" className="btn btn-outline">Donate a device</Link>
            </div>
            <div>
              <h2 style={{ fontSize: "1.45rem" }}>Business upcycle partnership</h2>
              <p>Recurring collection for your business&apos;s retired desktops, laptops, monitors, servers and more, with destruction records for every device.</p>
              <a href="#business" className="btn btn-primary">Partner with us</a>
            </div>
            <div>
              <h2 style={{ fontSize: "1.45rem" }}>Take the pledge</h2>
              <p>Publicly commit to recycle, educate, reduce and advocate, and see who else has signed on.</p>
              <Link href="/pledge" className="btn btn-outline">Sign the pledge</Link>
            </div>
          </div>
        </div>
      </section>

      <section id="business" className="band">
        <div className="wrap intake-grid">
          <div className="intake-aside">
            <h2>Upcycle your retired equipment with us</h2>
            <p>
              Tell us about your business, what you have on hand, and how often you need pickups.
              We&apos;ll follow up to schedule a walkthrough and set up a recurring collection, with
              full data destruction documentation for every device.
            </p>
            <div className="talk">
              <p><strong>Prefer to talk it through?</strong></p>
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
