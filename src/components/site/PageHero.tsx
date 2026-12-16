import type { ReactNode } from "react";

// Navy "Trace Line" header for inner pages. Copy only — the animated custody
// trace is reserved for the home page so it stays the one memorable moment.
export function PageHero({
  title,
  lead,
  children,
}: {
  title: string;
  lead?: ReactNode;
  children?: ReactNode;
}) {
  return (
    <section className="page-hero inverse trace-ground">
      <div className="wrap">
        <h1>{title}</h1>
        {lead && <p className="lead">{lead}</p>}
        {children}
      </div>
    </section>
  );
}
