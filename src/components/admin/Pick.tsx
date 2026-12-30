"use client";

import { useState } from "react";
import { DEVICE_TYPE_GROUPS, matchExisting } from "@/lib/itad/catalog";

type Groups = [string, string[]][];
const NEW = "__new__";

const Options = ({ groups }: { groups: Groups }) => (
  <>{groups.filter(([, o]) => o.length).map(([g, o]) => <optgroup key={g} label={g}>{o.map((v) => <option key={v} value={v}>{v}</option>)}</optgroup>)}</>
);

export function TypePick({ id, value, onChange }: { id: string; value: string; onChange: (v: string) => void }) {
  const known = DEVICE_TYPE_GROUPS.some(([, o]) => o.includes(value));
  return (
    <div className="field"><label htmlFor={id}>Type</label>
      <select id={id} value={value} onChange={(e) => onChange(e.target.value)}>
        {!known && <option value={value}>{value || "—"}</option>}
        <Options groups={DEVICE_TYPE_GROUPS} />
      </select></div>
  );
}

/** Dropdown of known values, with "Add new" to type one that isn't listed. */
export function Pick({ id, label, value, groups, onChange }: { id: string; label: string; value: string; groups: Groups; onChange: (v: string) => void }) {
  const [typing, setTyping] = useState(false);
  const all = groups.flatMap(([, o]) => o);
  const shown = matchExisting(value, all);
  if (typing || !all.length) {
    return (
      <div className="field"><label htmlFor={id}>{label}</label>
        <input id={id} type="text" autoFocus={typing} value={value} placeholder={`Type the ${label.toLowerCase()}`} onChange={(e) => onChange(e.target.value)}
          onBlur={() => { const v = matchExisting(value, all); if (v !== value) onChange(v); }} />
        {all.length > 0 && <button type="button" className="link-btn" onClick={() => { onChange(""); setTyping(false); }}>Back to list</button>}</div>
    );
  }
  return (
    <div className="field"><label htmlFor={id}>{label}</label>
      <select id={id} value={shown} onChange={(e) => { if (e.target.value === NEW) { onChange(""); setTyping(true); } else onChange(e.target.value); }}>
        <option value="">—</option>
        <option value={NEW}>+ Add new…</option>
        {shown && !all.includes(shown) && <option value={shown}>{shown}</option>}
        <Options groups={groups} />
      </select></div>
  );
}
