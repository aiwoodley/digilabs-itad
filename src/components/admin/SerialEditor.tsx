"use client";

import { useEffect, useState } from "react";
import { repeated } from "@/lib/itad/serials";

/* eslint-disable @typescript-eslint/no-explicit-any */
type Row = Record<string, any>;
export type SerialDraft = Record<string, string>;
export type SerialChange = { table: "itad_assets" | "itad_storage_media"; id: string; tag: string; value: string | null };

/** Draft edits that differ from what is saved. Asset and drive ids are both uuids, so one map holds both. */
export function serialChanges(draft: SerialDraft, assets: Row[], drives: Row[]): SerialChange[] {
  const diff = (rows: Row[], table: SerialChange["table"], field: string, tag: string) => rows
    .filter((r) => r.id in draft && draft[r.id].trim() !== (r[field] ?? ""))
    .map((r) => ({ table, id: r.id, tag: r[tag], value: draft[r.id].trim() || null }));
  return [...diff(assets, "itad_assets", "serial_number", "asset_tag"), ...diff(drives, "itad_storage_media", "media_serial", "media_tag")];
}

/** Every serial on a job in one grid. Enter (or a scanner) moves down; pasting a column fills down. */
export function SerialEditor({ assets, media, draft, setDraft, busy, onSave, onCancel }: {
  assets: Row[]; media: Row[]; draft: SerialDraft; setDraft: (d: SerialDraft) => void; busy: boolean;
  onSave: (changes: SerialChange[]) => void; onCancel: () => void;
}) {
  const [note, setNote] = useState("");
  const drivesOf = (a: Row) => media.filter((m) => m.asset_id === a.id && m.status !== "void");
  const drives = assets.flatMap(drivesOf);
  const changes = serialChanges(draft, assets, drives);
  const deviceVal = (a: Row) => draft[a.id] ?? a.serial_number ?? "";
  const driveVal = (m: Row) => draft[m.id] ?? m.media_serial ?? "";
  const dupDevices = repeated(assets.map(deviceVal));
  const dupDrives = repeated(drives.map(driveVal));
  const dups = [...new Set([...dupDevices, ...dupDrives])];
  const filled = assets.filter((a) => deviceVal(a).trim()).length;

  const dirty = changes.length > 0;
  useEffect(() => {
    if (!dirty) return;
    const warn = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [dirty]);

  const input = (col: "device" | "drive", rows: Row[], row: Row, value: string, label: string, dup: string[]) => (
    <input key={row.id} type="text" className="mono" data-col={col} aria-label={label} value={value} disabled={busy}
      autoCapitalize="characters" autoCorrect="off" autoComplete="off" spellCheck={false}
      aria-invalid={dup.includes(value.trim().toUpperCase()) || undefined}
      onChange={(e) => setDraft({ ...draft, [row.id]: e.target.value })}
      onKeyDown={(e) => {
        if (e.key !== "Enter") return;
        e.preventDefault();
        const all = [...e.currentTarget.closest("table")!.querySelectorAll<HTMLInputElement>(`input[data-col="${col}"]`)];
        const next = all[all.indexOf(e.currentTarget) + 1];
        next?.focus(); next?.select();
      }}
      onPaste={(e) => {
        const text = e.clipboardData.getData("text").replace(/[\r\n]+$/, "");
        if (!/[\r\n\t]/.test(text)) return;
        e.preventDefault();
        const vals = text.split(/\r\n|\r|\n/).map((l) => l.split("\t")[0].trim());
        const from = rows.findIndex((r) => r.id === row.id);
        const next = { ...draft };
        let placed = 0;
        // A blank line keeps its place in the list and leaves that row as it is.
        vals.forEach((v, i) => { const r = rows[from + i]; if (r && v) { next[r.id] = v; placed++; } });
        setDraft(next);
        const extra = vals.slice(rows.length - from).filter(Boolean).length;
        setNote(`${placed} filled in.${extra ? ` ${extra} didn't fit: there are no more rows below.` : ""}${text.includes("\t") ? " Only the first pasted column was used." : ""} Check them, then save.`);
      }} />
  );

  return (
    <div className="stack">
      <p className="form-note mb0">Click the first box, then scan each device in order, or paste a column from a spreadsheet to fill down. Leave blank any that have no serial.</p>
      {note && <p className="form-status ok mb0" role="status">{note}</p>}
      {dups.length > 0 && <p className="adm-warn" role="status">Entered more than once: <strong>{dups.join(", ")}</strong>. Check for a double scan.</p>}
      <table className="adm-table adm-serials">
        <thead><tr><th>DigiLabs ID</th><th>Device</th><th>Serial</th><th>Drive serial</th></tr></thead>
        <tbody>{assets.map((a) => {
          const ds = drivesOf(a);
          return (
            <tr key={a.id}>
              <td className="mono"><strong>{a.asset_tag}</strong></td>
              <td>{a.device_type} {[a.make, a.model].filter(Boolean).join(" ")}</td>
              <td>{input("device", assets, a, deviceVal(a), `Serial for ${a.asset_tag}`, dupDevices)}</td>
              <td>{ds.length ? ds.map((m) => input("drive", drives, m, driveVal(m), `Drive serial for ${a.asset_tag}, ${m.media_tag}`, dupDrives)) : <span className="form-note">{a.has_storage ? "none logged" : "n/a"}</span>}</td>
            </tr>
          );
        })}</tbody>
      </table>
      <div className="adm-actions adm-savebar">
        <button type="button" className="btn btn-primary" disabled={busy || !dirty} onClick={() => onSave(changes)}>{busy ? "Saving…" : dirty ? `Save ${changes.length} change${changes.length === 1 ? "" : "s"}` : "No changes"}</button>
        <button type="button" className="btn btn-outline" disabled={busy} onClick={onCancel}>{dirty ? "Discard" : "Close"}</button>
        <span className="form-note">{filled} of {assets.length} devices have a serial</span>
      </div>
    </div>
  );
}
