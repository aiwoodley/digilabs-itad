"use client";

import { useEffect } from "react";
import { initUpcycle } from "./upcycleEngine";

// The illustration is static markup; the engine moves its parts. Kept as a
// string so the SVG stays identical to the approved standalone version.
const SVG = `<svg viewBox="0 0 800 560" role="img" aria-labelledby="svg-title svg-desc">
            <title id="svg-title">An old laptop taken apart and rebuilt</title>
            <desc id="svg-desc">An old, scratched laptop comes apart into its screen, keyboard deck, logic board, memory, storage drive, fan, battery and screws. The drive is wiped, the fan is cleaned, the swollen battery is replaced, and the parts go back together as a refurbished laptop that is ready to use.</desc>
            <defs>
              <linearGradient id="g-screen" x1="0" y1="0" x2="1" y2="1">
                <stop offset="0" stop-color="#1c8fd6"/><stop offset="1" stop-color="#0d5f9b"/>
              </linearGradient>
              <radialGradient id="g-halo" cx=".5" cy=".5" r=".5">
                <stop offset="0" stop-color="#8cc832" stop-opacity=".45"/><stop offset="1" stop-color="#8cc832" stop-opacity="0"/>
              </radialGradient>
              <pattern id="pat-keys" width="26" height="9" patternUnits="userSpaceOnUse">
                <rect x="1" y="1" width="23" height="6" rx="1.5" fill="currentColor"/>
              </pattern>
            </defs>

            <!-- workbench grid -->
            <g opacity=".22" stroke="#2d568f" stroke-width="1">
              <path d="M0 140H800M0 280H800M0 420H800M200 0V560M400 0V560M600 0V560"/>
            </g>

            <!-- glow behind the finished device -->
            <ellipse id="halo" cx="400" cy="250" rx="330" ry="210" fill="url(#g-halo)" opacity="0"/>

            <!-- ===== internal parts (drawn first so the deck hides them when assembled) ===== -->

            <!-- Logic board -->
            <g id="p-board">
              <rect x="-125" y="-78" width="250" height="156" rx="8" fill="#1d6b3b" stroke="#0e3d20" stroke-width="3"/>
              <g fill="none" stroke="#8cc832" stroke-opacity=".55" stroke-width="2">
                <path d="M-110 -40h60l15 15h40M-110 30h50l20-20h70M40 -60v30l20 20h50M20 60v-25l15-15h75"/>
              </g>
              <rect x="-30" y="-32" width="60" height="60" rx="4" fill="#1a1d22" stroke="#4b5058" stroke-width="2"/>
              <rect x="-18" y="-20" width="36" height="36" rx="2" fill="#2b2f36"/>
              <rect x="55" y="25" width="38" height="28" rx="3" fill="#1a1d22"/>
              <rect x="-100" y="-5" width="30" height="22" rx="3" fill="#1a1d22"/>
              <g fill="#d4a63a"><rect x="-125" y="-58" width="10" height="6"/><rect x="-125" y="-46" width="10" height="6"/><rect x="-125" y="-34" width="10" height="6"/><rect x="115" y="44" width="10" height="6"/><rect x="115" y="56" width="10" height="6"/></g>
              <!-- dust (old look) -->
              <g class="old-look" fill="#8b8f86" opacity=".9">
                <circle cx="-80" cy="-55" r="5"/><circle cx="-55" cy="-60" r="3"/><circle cx="70" cy="-50" r="6"/><circle cx="90" cy="-30" r="3"/><circle cx="-90" cy="50" r="5"/><circle cx="-40" cy="55" r="4"/><circle cx="35" cy="-55" r="3"/><circle cx="100" cy="5" r="4"/>
              </g>
            </g>

            <!-- RAM sticks -->
            <g id="p-ram1">
              <rect x="-72" y="-15" width="144" height="30" rx="3" fill="#1b7a46"/>
              <g fill="#15181c"><rect x="-62" y="-9" width="24" height="14"/><rect x="-32" y="-9" width="24" height="14"/><rect x="-2" y="-9" width="24" height="14"/><rect x="28" y="-9" width="24" height="14"/></g>
              <rect x="-70" y="9" width="140" height="6" fill="#d4a63a"/>
            </g>
            <g id="p-ram2">
              <rect x="-72" y="-15" width="144" height="30" rx="3" fill="#1b7a46"/>
              <g fill="#15181c"><rect x="-62" y="-9" width="24" height="14"/><rect x="-32" y="-9" width="24" height="14"/><rect x="-2" y="-9" width="24" height="14"/><rect x="28" y="-9" width="24" height="14"/></g>
              <rect x="-70" y="9" width="140" height="6" fill="#d4a63a"/>
            </g>

            <!-- Storage drive + wipe progress -->
            <g id="p-ssd">
              <rect x="-62" y="-24" width="124" height="48" rx="4" fill="#2b2f36" stroke="#4b5058" stroke-width="2"/>
              <rect x="-50" y="-14" width="64" height="28" rx="2" fill="#c0ccdd"/>
              <rect x="-44" y="-8" width="40" height="4" fill="#4b5058"/><rect x="-44" y="2" width="28" height="4" fill="#4b5058"/>
              <g fill="#d4a63a"><rect x="62" y="-14" width="6" height="28"/></g>
              <!-- progress bar -->
              <rect x="-62" y="34" width="124" height="8" rx="4" fill="#0f3470"/>
              <rect id="ssd-bar" x="-62" y="34" width="0" height="8" rx="4" fill="#1c8fd6"/>
            </g>

            <!-- Fan -->
            <g id="p-fan">
              <circle r="48" fill="#2b2f36" stroke="#4b5058" stroke-width="3"/>
              <g id="fan-blades" fill="#6b7280">
                <path d="M0 -6 C 10 -40, 30 -40, 34 -28 C 22 -20, 10 -10, 0 -6Z"/>
                <path d="M0 -6 C 10 -40, 30 -40, 34 -28 C 22 -20, 10 -10, 0 -6Z" transform="rotate(72)"/>
                <path d="M0 -6 C 10 -40, 30 -40, 34 -28 C 22 -20, 10 -10, 0 -6Z" transform="rotate(144)"/>
                <path d="M0 -6 C 10 -40, 30 -40, 34 -28 C 22 -20, 10 -10, 0 -6Z" transform="rotate(216)"/>
                <path d="M0 -6 C 10 -40, 30 -40, 34 -28 C 22 -20, 10 -10, 0 -6Z" transform="rotate(288)"/>
              </g>
              <circle r="11" fill="#4b5058"/>
              <!-- dust clump (old look) -->
              <g class="old-look" fill="#8b8f86"><ellipse cx="-14" cy="22" rx="20" ry="9"/><ellipse cx="18" cy="-24" rx="14" ry="7"/></g>
            </g>

            <!-- Battery: old swollen one swaps out for a new one -->
            <g id="p-battery">
              <g id="bat-old">
                <path d="M-92 -24 Q0 -44 92 -24 L92 24 Q0 44 -92 24Z" fill="#7a6a3a" stroke="#4d4320" stroke-width="3"/>
                <path d="M-40 -4h20M-30 -14v20" stroke="#2b2416" stroke-width="5" stroke-linecap="round"/>
                <path d="M30 -10l-10 14h12l-10 14" stroke="#e2b23c" stroke-width="4" fill="none" stroke-linejoin="round"/>
              </g>
              <g id="bat-new" opacity="0">
                <rect x="-92" y="-26" width="184" height="52" rx="6" fill="#1f2a1a" stroke="#8cc832" stroke-width="3"/>
                <g fill="#8cc832"><rect x="-80" y="-16" width="36" height="32" rx="3"/><rect x="-38" y="-16" width="36" height="32" rx="3"/><rect x="4" y="-16" width="36" height="32" rx="3"/><rect x="46" y="-16" width="36" height="32" rx="3"/></g>
              </g>
            </g>

            <!-- Screws -->
            <g id="p-sc1"><circle r="8" fill="#9aa1aa" stroke="#4b5058" stroke-width="2"/><path d="M-4 0h8M0 -4v8" stroke="#2b2f36" stroke-width="2.5"/></g>
            <g id="p-sc2"><circle r="8" fill="#9aa1aa" stroke="#4b5058" stroke-width="2"/><path d="M-4 0h8M0 -4v8" stroke="#2b2f36" stroke-width="2.5"/></g>
            <g id="p-sc3"><circle r="8" fill="#9aa1aa" stroke="#4b5058" stroke-width="2"/><path d="M-4 0h8M0 -4v8" stroke="#2b2f36" stroke-width="2.5"/></g>
            <g id="p-sc4"><circle r="8" fill="#9aa1aa" stroke="#4b5058" stroke-width="2"/><path d="M-4 0h8M0 -4v8" stroke="#2b2f36" stroke-width="2.5"/></g>

            <!-- ===== shell ===== -->

            <!-- Keyboard deck -->
            <g id="p-deck">
              <g class="old-look">
                <path d="M-232 -20 L232 -20 L262 20 L-262 20Z" fill="#4b5058" stroke="#2b2f36" stroke-width="3" stroke-linejoin="round"/>
                <rect x="-170" y="-15" width="340" height="18" fill="url(#pat-keys)" style="color:#2b2f36"/>
                <path d="M-150 10 L-60 14 M40 -12 L120 -2" stroke="#6b7280" stroke-width="2"/>
              </g>
              <g class="new-look" opacity="0">
                <path d="M-232 -20 L232 -20 L262 20 L-262 20Z" fill="#123a78" stroke="#1c8fd6" stroke-width="3" stroke-linejoin="round"/>
                <rect x="-170" y="-15" width="340" height="18" fill="url(#pat-keys)" style="color:#2d568f"/>
                <rect x="160" y="4" width="54" height="12" rx="6" fill="#8cc832"/>
              </g>
            </g>

            <!-- Screen lid -->
            <g id="p-lid">
              <g class="old-look">
                <rect x="-212" y="-132" width="424" height="264" rx="14" fill="#5b6169" stroke="#2b2f36" stroke-width="3"/>
                <rect x="-196" y="-116" width="392" height="232" rx="4" fill="#1d2025"/>
                <path d="M-120 -116 L-80 -40 L-110 10 L-60 116 M-80 -40 L-20 -70" stroke="#4b5058" stroke-width="2.5" fill="none"/>
                <circle cx="120" cy="-60" r="16" fill="#2b2f36"/>
              </g>
              <g class="new-look" opacity="0">
                <rect x="-212" y="-132" width="424" height="264" rx="14" fill="#0a2a5c" stroke="#1c8fd6" stroke-width="3"/>
                <rect x="-196" y="-116" width="392" height="232" rx="4" fill="url(#g-screen)"/>
                <path d="M-170 70 L-90 0 L-30 40 L40 -40 L170 50" stroke="#fff" stroke-opacity=".35" stroke-width="6" fill="none"/>
                <circle cx="0" cy="-14" r="40" fill="#8cc832"/>
                <path d="M-18 -14 l12 13 l25 -28" stroke="#fff" stroke-width="9" fill="none" stroke-linecap="round" stroke-linejoin="round"/>
                <text class="scr-text" x="0" y="62" font-size="24" fill="#fff" text-anchor="middle">Ready for a new home</text>
              </g>
            </g>

            <!-- ===== effects (driven by the timeline, so they scrub too) ===== -->
            <g id="fx-sparks"></g>
            <g id="fx-dust"></g>

            <!-- ===== part labels (only while taken apart) ===== -->
            <g id="labels"></g>
          </svg>`;

export function UpcycleHero() {
  useEffect(() => initUpcycle(), []);

  return (
    <figure className="tear">
      <div className="stage" id="stage">
        <span className="stage-chip" id="chip">Old device</span>
        <button type="button" className="replay" id="replay" aria-label="Replay the teardown animation">
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2.5} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M3 12a9 9 0 1 0 3-6.7L3 8" /><path d="M3 3v5h5" /></svg>
          Replay
        </button>
        <div dangerouslySetInnerHTML={{ __html: SVG }} />
      </div>

      <div className="scrub" id="scrub">
        <div className="scrub-track" id="track">
          <div className="scrub-rail" />
          <div className="scrub-fill" />
          <span className="scrub-tick" style={{ left: "0%" }} />
          <span className="scrub-tick" style={{ left: "50%" }} />
          <span className="scrub-tick" style={{ left: "100%" }} />
          <div
            className="scrub-knob"
            id="knob"
            role="slider"
            tabIndex={0}
            aria-label="Teardown progress"
            aria-valuemin={0}
            aria-valuemax={100}
            aria-valuenow={0}
            aria-valuetext="Old device"
          />
        </div>
        <div className="scrub-labels" aria-hidden="true">
          <span>Old device</span>
          <span>Taken apart</span>
          <span>Upcycled</span>
        </div>
      </div>
      <figcaption className="tear-caption">
        Drag across the picture or the slider, or use the arrow keys, to take it apart and rebuild it.
      </figcaption>
    </figure>
  );
}
