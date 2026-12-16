"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { PhoneIcon, PHONE_DISPLAY, PHONE_HREF } from "./Icons";

const NAV_LINKS = [
  { href: "/services", label: "Services" },
  { href: "/get-involved", label: "Get involved" },
  { href: "/pledge", label: "Pledge" },
  { href: "/about", label: "About" },
];

export function SiteHeader() {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);

  // Close the mobile menu after navigating.
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setOpen(false);
  }, [pathname]);

  return (
    <header className="site">
      <a href="#main" className="skip-link">Skip to content</a>
      <div className="nav">
        <Link href="/" className="brand" aria-label="DigiLabs ITAD home">
          <img src="/assets/digilabs-icon.png" className="brand-mark" alt="" />
          <div>
            <div className="brand-name">
              DIGI<span>LABS</span>
            </div>
            <span className="brand-tag">ITAD &amp; e-waste recycling</span>
          </div>
        </Link>
        <div className="nav-actions">
          {/* Donate stays visible on every screen size, outside the mobile menu */}
          <a href="/#intake" className="btn btn-primary nav-donate">Donate</a>
          <button
            type="button"
            className="menu-toggle"
            aria-expanded={open}
            aria-controls="site-nav"
            onClick={() => setOpen((o) => !o)}
          >
            {open ? "Close" : "Menu"}
          </button>
        </div>
        <nav id="site-nav" className={`links${open ? " open" : ""}`} aria-label="Main">
          {NAV_LINKS.map((link) => (
            <Link
              key={link.href}
              href={link.href}
              aria-current={pathname === link.href ? "page" : undefined}
            >
              {link.label}
            </Link>
          ))}
          <a href={PHONE_HREF} className="nav-phone">
            <PhoneIcon size={16} /> {PHONE_DISPLAY}
          </a>
        </nav>
      </div>
    </header>
  );
}
