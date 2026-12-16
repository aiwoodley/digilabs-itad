import type { CSSProperties } from "react";

// The site's signature element: how a single device moves through DigiLabs,
// drawn as a circuit trace. It illustrates the process — it is not a real
// customer record, and is labelled that way.
const STEPS = [
  { step: "Picked up or dropped off", detail: "Collected from your home, office or school, or dropped off by you.", code: "Custody starts" },
  { step: "Logged by serial number", detail: "Make, model and serial recorded before anything is touched.", code: "Make · model · S/N" },
  { step: "Data sanitized", detail: "Clear, Purge or Destroy, per NIST SP 800-88.", code: "NIST SP 800-88" },
  { step: "Certificate issued", detail: "A serialized Certificate of Destruction for your records.", code: "Certificate of Destruction" },
  { step: "Second life or recycled", detail: "Working devices are refurbished; the rest go to our R2v3-certified partner.", code: "Reuse first", life: true },
];

export function CustodyTrace() {
  return (
    <figure className="custody" aria-labelledby="custody-title">
      <div className="custody-head">
        <h2 id="custody-title">What happens to each device</h2>
      </div>
      <ol>
        {STEPS.map((s, i) => (
          <li key={s.step} className={s.life ? "life" : undefined} style={{ "--i": i } as CSSProperties}>
            <span className="node" aria-hidden="true" />
            <div className="step">{s.step}</div>
            <p className="detail">{s.detail}</p>
            <span className="code">{s.code}</span>
          </li>
        ))}
      </ol>
      <figcaption className="custody-foot">Every step is logged, so the paper trail runs from pickup to final disposition.</figcaption>
    </figure>
  );
}
