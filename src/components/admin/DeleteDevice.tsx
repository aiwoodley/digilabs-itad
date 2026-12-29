"use client";

import { useState } from "react";
import { errMsg } from "@/lib/itad/db";
import { voidDevice } from "@/lib/itad/flow";

const REASONS = ["Entered by mistake", "Logged twice", "Wrong job", "Client kept the device", "Other"];

/** Inline confirm for deleting one device. Used on the job, device list and device pages. */
export function DeleteDevice({ device, onDone, onCancel }: {
  device: { id: string; asset_tag: string; device_type: string; serial_number: string | null };
  onDone: () => void; onCancel: () => void;
}) {
  const [reason, setReason] = useState(REASONS[0]);
  const [other, setOther] = useState("");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const final = reason === "Other" ? other.trim() : reason;

  async function go() {
    setBusy(true); setErr("");
    try { await voidDevice(device.id, device.asset_tag, final); onDone(); } catch (e) { setErr(errMsg(e)); setBusy(false); }
  }
  return (
    <div className="adm-warn stack">
      <span>Delete <strong>{device.asset_tag}</strong> ({device.device_type}{device.serial_number ? `, S/N ${device.serial_number}` : ""}) and its drives? It comes off the job and new certificates. The audit log keeps a record. A certificate already issued won&apos;t change, so void and reissue it if this device is on it.</span>
      <div className="adm-actions">
        <select aria-label="Reason" value={reason} onChange={(e) => setReason(e.target.value)} style={{ width: "auto" }}>{REASONS.map((r) => <option key={r}>{r}</option>)}</select>
        {reason === "Other" && <input type="text" aria-label="Other reason" placeholder="Reason" value={other} onChange={(e) => setOther(e.target.value)} style={{ flex: 1, minWidth: 180 }} />}
        <button type="button" className="btn btn-danger" disabled={busy || !final} onClick={go}>Delete device</button>
        <button type="button" className="btn btn-outline" onClick={onCancel}>Cancel</button>
      </div>
      {err && <span className="form-status err">{err}</span>}
    </div>
  );
}
