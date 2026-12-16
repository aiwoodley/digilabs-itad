import type { Metadata } from "next";
import { PledgeForm } from "@/components/forms/PledgeForm";
import { PledgeWall } from "@/components/pledge-wall/PledgeWall";
import { PageHero } from "@/components/site/PageHero";

export const metadata: Metadata = {
  title: "The DigiLabs Pledge — Reclaim. Rebuild. Reimagine.",
  description:
    "Take the DigiLabs pledge to recycle, educate, reduce, and advocate — and see everyone who's already signed on.",
};

export default function PledgePage() {
  return (
    <>
      <PageHero
        title="Take the DigiLabs pledge"
        lead="A public commitment to keep tech out of landfills and put it to work for your community. Students, educators, businesses and neighbors are all welcome."
      />

      <section className="tight">
        <div className="wrap">
          <ul className="pledge-four" aria-label="What the pledge covers">
            <li><strong>Recycle</strong><span>My e-waste goes to a responsible recycler, not the trash.</span></li>
            <li><strong>Educate</strong><span>I help others understand e-waste and data security.</span></li>
            <li><strong>Reduce</strong><span>I keep devices in use longer and avoid needless upgrades.</span></li>
            <li><strong>Advocate</strong><span>I push for responsible recycling where I live.</span></li>
          </ul>
        </div>
      </section>

      <section className="band">
        <div className="wrap pledge-layout">
          <div className="form-shell">
            <h2 style={{ fontSize: "1.6rem" }}>Sign the pledge</h2>
            <PledgeForm />
          </div>
          <div>
            <h2 style={{ fontSize: "1.6rem" }}>The pledge wall</h2>
            <p>Everyone who has signed on so far.</p>
            <PledgeWall />
          </div>
        </div>
      </section>
    </>
  );
}
