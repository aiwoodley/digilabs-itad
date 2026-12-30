"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { Fragment, useCallback, useEffect, useState } from "react";
import { sb, fmtDate, fmtDateTime, money, addDocument, signedUrl, sha256Hex, uploadFile, errMsg, toCsv, downloadText } from "@/lib/itad/db";
import { buildCertificatePdf, type CertSnapshot } from "@/lib/itad/certificate";
import { useAdmin, Msg, StatusPill } from "@/components/admin/AdminShell";
import { SignaturePad } from "@/components/admin/SignaturePad";
import { DeleteDevice } from "@/components/admin/DeleteDevice";
import { SerialEditor, type SerialChange, type SerialDraft } from "@/components/admin/SerialEditor";
import { parseSerials, repeated } from "@/lib/itad/serials";
import { Pick, TypePick } from "@/components/admin/Pick";
import { EMPTY_CATALOG, STORAGE_LOCATION, defaultLocation, findPast, isVendorLocation, loadCatalog, locationOptions, makeOptions, matchExisting, modelOptions, same, usuallyHasStorage, type Catalog } from "@/lib/itad/catalog";
import { jobFlow, type StepKey } from "@/lib/itad/flow";

/* eslint-disable @typescript-eslint/no-explicit-any */
type Row = Record<string, any>;
const JOB_STATUSES = ["new", "quoted", "scheduled", "picked_up", "received", "processing", "closed", "cancelled"];
const DOC_TYPES = ["service_agreement", "baa", "work_order", "asset_release", "lease_release", "quote", "invoice", "photo", "wipe_log", "other"];
const TECHNIQUES: Record<string, string[]> = {
  destroy: ["Shred", "Crush / punch", "Disintegrate", "Sent to partner for shredding"],
  purge: ["Cryptographic erase", "ATA Secure Erase (Enhanced)", "NVMe Sanitize (block/crypto)", "Degauss"],
  clear: ["Single-pass overwrite", "ATA/NVMe format (user data)", "Factory reset (mobile, encrypted)"],
};

const CUSTODY_STATEMENT = (job: Row, n: number, who: string) =>
  `I confirm that ${n} device(s) listed on job ${job.job_number} were released by ${job.business_name || job.contact_name} and received into DigiLabs ITAD custody on ${new Date().toLocaleString("en-US")} (collected by ${who}). The client authorizes DigiLabs ITAD to sanitize or destroy all data and to refurbish, resell, donate or recycle the equipment.`;

export default function JobDetail() {
  const { id } = useParams<{ id: string }>();
  const admin = useAdmin();
  const [job, setJob] = useState<Row | null>(null);
  const [lines, setLines] = useState<Row[]>([]);
  const [assets, setAssets] = useState<Row[]>([]);
  const [media, setMedia] = useState<Row[]>([]);
  const [docs, setDocs] = useState<Row[]>([]);
  const [sigs, setSigs] = useState<Row[]>([]);
  const [events, setEvents] = useState<Row[]>([]);
  const [certs, setCerts] = useState<Row[]>([]);
  const [msg, setMsg] = useState<{ ok: boolean; t: string } | null>(null);
  const [edit, setEdit] = useState<Row>({});
  const [sigFor, setSigFor] = useState<null | "client" | "digilabs">(null);
  const [signerName, setSignerName] = useState("");
  const [busy, setBusy] = useState(false);
  const [delFor, setDelFor] = useState<string | null>(null);
  const [delLine, setDelLine] = useState<string | null>(null);
  const [voidCert, setVoidCert] = useState<string | null>(null);
  const [voidReason, setVoidReason] = useState("");
  const [tab, setTab] = useState<StepKey | "files" | null>(null);
  const [showVoid, setShowVoid] = useState(false);
  const [drSel, setDrSel] = useState<string[]>([]);
  const [dr, setDr] = useState({ nist_method: "", technique: "", tool: "", result: "pass", verification: "" });

  const blankAsset = { device_type: "Laptop", make: "", model: "", serial_number: "", client_asset_tag: "", has_storage: true, lock_status: "none", third_party_config: false, grade: "", condition_notes: "", location: "Van", status: "collected", drive_serial: "", drive_type: "ssd", drive_gb: "", qty: "1", serials: "" };
  const [na, setNa] = useState<Row>(blankAsset);
  const [formKey, setFormKey] = useState(0); // resets the "Add new" boxes after each save
  const [catalog, setCatalog] = useState<Catalog>(EMPTY_CATALOG);
  const [serialDraft, setSerialDraft] = useState<SerialDraft | null>(null); // null = editor closed

  const load = useCallback(async () => {
    const [j, l, a, m, d, s, e, c] = await Promise.all([
      sb().from("itad_jobs").select("*").eq("id", id).single(),
      sb().from("itad_job_lines").select("*").eq("job_id", id).order("line_number"),
      sb().from("itad_assets").select("*").eq("job_id", id).order("created_at").order("asset_tag"),
      sb().from("itad_storage_media").select("*, itad_sanitization(*)").eq("job_id", id).order("created_at").order("media_tag"),
      sb().from("itad_documents").select("*").eq("job_id", id).order("created_at", { ascending: false }),
      sb().from("itad_signatures").select("*").eq("job_id", id).order("signed_at"),
      sb().from("itad_custody_events").select("*").eq("job_id", id).order("occurred_at", { ascending: false }),
      sb().from("itad_certificates").select("*").eq("job_id", id).order("issued_at", { ascending: false }),
    ]);
    setJob(j.data); setEdit(j.data ?? {});
    setLines(l.data ?? []); setAssets(a.data ?? []); setMedia(m.data ?? []); setDocs(d.data ?? []);
    setSigs(s.data ?? []); setEvents(e.data ?? []); setCerts(c.data ?? []);
    if (j.data) {
      const f = jobFlow(j.data, a.data ?? [], m.data ?? [], c.data ?? []);
      setDrSel(f.pendingDrives.map((x) => x.id));
      setTab((t) => t ?? f.next.step);
    }
  }, [id]);
  useEffect(() => { load(); }, [load]);
  const refreshCatalog = useCallback(() => { loadCatalog().then(setCatalog).catch(() => {}); }, []);
  useEffect(() => { refreshCatalog(); }, [refreshCatalog]);

  const act = async (fn: () => Promise<unknown>, ok: string) => {
    setBusy(true); setMsg(null);
    try { const t = await fn(); setMsg({ ok: true, t: typeof t === "string" ? t : ok }); await load(); } catch (e) { setMsg({ ok: false, t: errMsg(e) }); }
    setBusy(false);
  };
  const must = <T,>(r: { data: T; error: any }) => { if (r.error) throw new Error(r.error.message); return r.data; };

  if (!job) return <p>Loading…</p>;

  const saveJob = () => act(async () => {
    const fields = ["status", "quote_amount", "trip_fee", "per_drive_fee", "payout_pct", "scheduled_for", "assigned_to", "internal_notes", "baa_required", "equipment_leased", "lessor_name", "po_number"];
    const patch: Row = {};
    fields.forEach((f) => { patch[f] = edit[f] === "" ? null : edit[f]; });
    must(await sb().from("itad_jobs").update(patch).eq("id", id));
  }, "Job saved.");

  const addAsset = (e: React.FormEvent) => {
    e.preventDefault();
    act(async () => {
      const qty = Math.max(1, Math.min(100, Math.floor(Number(na.qty)) || 1));
      const serials = qty > 1 ? parseSerials(na.serials) : [];
      if (serials.length > qty) throw new Error(`You entered ${serials.length} serial numbers for ${qty} devices. Change the quantity or remove the extras.`);
      const flat = (g: [string, string[]][]) => g.flatMap(([, o]) => o);
      const make = matchExisting(na.make, flat(makeOptions(catalog)));
      const model = matchExisting(na.model, flat(modelOptions(catalog, make, na.device_type)));
      const location = matchExisting(na.location, flat(locationOptions(catalog)));
      const one = {
        job_id: id, device_type: na.device_type, make: make || null, model: model || null,
        serial_number: qty === 1 ? na.serial_number.trim() || null : null, client_asset_tag: qty === 1 ? na.client_asset_tag || null : null, has_storage: na.has_storage,
        lock_status: na.lock_status, third_party_config: na.third_party_config,
        condition_notes: na.condition_notes || null, location: location || null, status: na.status, created_by: admin.name,
      };
      const added = must(await sb().from("itad_assets").insert(Array.from({ length: qty }, (_, i) => (qty === 1 ? one : { ...one, serial_number: serials[i] ?? null }))).select()) as Row[];
      if (na.has_storage) {
        must(await sb().from("itad_storage_media").insert(added.map((a) => ({ job_id: id, asset_id: a.id, media_serial: qty === 1 ? na.drive_serial.trim() || null : null, media_type: na.drive_type, capacity_gb: na.drive_gb || null }))));
      }
      setNa({ ...blankAsset, device_type: na.device_type, has_storage: na.has_storage, make, location, status: na.status });
      setFormKey((k) => k + 1);
      refreshCatalog();
      const tags = added.map((a) => a.asset_tag).sort();
      return `Logged. DigiLabs ID: ${tags.length > 1 ? `${tags[0]} to ${tags[tags.length - 1]} (${tags.length} devices)` : tags[0]}. ${serials.length ? `${serials.length} of ${qty} serials saved. Match each ID to its serial in the list below.` : "Mark it on the device."}`;
    }, "Device logged.");
  };

  const saveSerials = (changes: SerialChange[]) => act(async () => {
    const errs: string[] = [];
    for (let i = 0; i < changes.length; i += 10) {
      await Promise.all(changes.slice(i, i + 10).map(async (c) => {
        const patch = c.table === "itad_assets" ? { serial_number: c.value } : { media_serial: c.value };
        const { data, error } = await sb().from(c.table).update(patch).eq("id", c.id).select("id");
        if (error || !data?.length) errs.push(`${c.tag}: ${error?.message ?? "not saved"}`);
      }));
    }
    // Saved rows reload as saved; the failed ones stay in the editor as unsaved changes.
    if (errs.length) { await load(); throw new Error(`${changes.length - errs.length} saved, ${errs.length} not saved. ${errs.join(" · ")}`); }
    setSerialDraft(null);
  }, `${changes.length} serial number${changes.length === 1 ? "" : "s"} saved.`);

  const uploadDoc = (file: File, docType: string) =>
    act(async () => { await addDocument({ file, fileName: file.name, docType, jobId: id, uploadedBy: admin.name }); }, "Document uploaded.");
  const openDoc = async (path: string) => { try { window.open(await signedUrl(path), "_blank"); } catch (e) { setMsg({ ok: false, t: errMsg(e) }); } };

  const saveSignature = (png: Blob) => act(async () => {
    const role = sigFor!;
    const statement = role === "client"
      ? CUSTODY_STATEMENT(job, liveAssets.length, admin.name)
      : `DigiLabs ITAD representative ${signerName} accepts custody of the devices listed on job ${job.job_number}.`;
    const path = `jobs/${id}/signatures/${Date.now()}-${role}.png`;
    await uploadFile(path, png, "image/png");
    const sig = must(await sb().from("itad_signatures").insert({
      job_id: id, signer_name: signerName, signer_role: role, purpose: "custody_release", statement,
      statement_sha256: await sha256Hex(statement + "|" + liveAssets.map((a) => a.asset_tag + ":" + (a.serial_number ?? "")).join(",")),
      image_path: path, user_agent: navigator.userAgent, collected_by: admin.name,
    }).select().single()) as Row;
    must(await sb().from("itad_custody_events").insert({ job_id: id, event_type: "collected", actor: admin.name, counterparty: signerName, signature_id: sig.id, notes: `${role === "client" ? "Client" : "DigiLabs"} signed custody release for ${liveAssets.length} device(s).` }));
    setSigFor(null); setSignerName("");
  }, "Signature saved.");

  const markAll = (from: string, to: string, location: string) => act(async () => {
    const ids = assets.filter((a) => a.status === from).map((a) => a.id);
    if (!ids.length) throw new Error(`No devices in "${from}" status.`);
    must(await sb().from("itad_assets").update({ status: to, location }).in("id", ids));
    if (to === "received" && ["new", "quoted", "scheduled", "picked_up"].includes(job.status)) must(await sb().from("itad_jobs").update({ status: "received" }).eq("id", id));
  }, `Updated ${from} → ${to}.`);

  const issueCert = () => act(async () => {
    const live = assets.filter((a) => a.status !== "void");
    const byId = Object.fromEntries(assets.map((a) => [a.id, a]));
    const tr = must(await sb().from("itad_transfer_items").select("itad_transfers(transfer_number, transfer_date, partner_cert_number, status, itad_partners(name, r2_cert_number))").in("asset_id", live.map((a) => a.id).concat(["00000000-0000-0000-0000-000000000000"]))) as Row[];
    const trMap: Record<string, Row> = {};
    tr.forEach((t) => { const x = t.itad_transfers; if (x && x.status !== "void") trMap[x.transfer_number] = x; });
    const snapshot: Omit<CertSnapshot, "certificate_number" | "issued_at"> = {
      issued_by: admin.name,
      job: { job_number: job.job_number, client_type: job.client_type, business_name: job.business_name, contact_name: job.contact_name, address: job.address, city: job.city, state: job.state, zip: job.zip, po_number: job.po_number },
      assets: live.map((a) => ({ asset_tag: a.asset_tag, device_type: a.device_type, make: a.make, model: a.model, serial_number: a.serial_number, client_asset_tag: a.client_asset_tag, disposition: a.disposition, status: a.status })),
      media: media.filter((m) => m.status !== "void").map((m) => {
        const s = (m.itad_sanitization ?? []).filter((x: Row) => x.result === "pass").sort((a: Row, b: Row) => b.performed_at.localeCompare(a.performed_at))[0] ?? {};
        return { media_tag: m.media_tag, asset_tag: byId[m.asset_id]?.asset_tag ?? null, media_serial: m.media_serial, media_type: m.media_type, nist_method: s.nist_method ?? "pending", technique: s.technique ?? "", tool: s.tool ?? null, result: s.result ?? "pending", performed_at: s.performed_at ?? new Date().toISOString(), technician: s.technician ?? "" };
      }),
      transfers: Object.values(trMap).map((t) => ({ transfer_number: t.transfer_number, partner: t.itad_partners?.name ?? "", r2_cert_number: t.itad_partners?.r2_cert_number ?? null, partner_cert_number: t.partner_cert_number, transfer_date: t.transfer_date })),
    };
    const hash = await sha256Hex(JSON.stringify(snapshot));
    const cert = must(await sb().from("itad_certificates").insert({ job_id: id, issued_by: admin.name, snapshot, snapshot_sha256: hash }).select().single()) as Row;
    const full: CertSnapshot = { ...snapshot, certificate_number: cert.certificate_number, issued_at: cert.issued_at };
    const dlSig = [...sigs].reverse().find((s) => s.signer_role === "digilabs");
    let sigPng: ArrayBuffer | null = null;
    if (dlSig) { try { sigPng = await (await fetch(await signedUrl(dlSig.image_path))).arrayBuffer(); } catch { sigPng = null; } }
    const bytes = await buildCertificatePdf(full, hash, sigPng);
    const blob = new Blob([bytes as BlobPart], { type: "application/pdf" });
    await addDocument({ file: blob, fileName: `${cert.certificate_number}.pdf`, docType: "certificate", title: `Certificate of Destruction ${cert.certificate_number}`, jobId: id, uploadedBy: admin.name });
    must(await sb().from("itad_custody_events").insert({ job_id: id, event_type: "note", actor: admin.name, notes: `Certificate ${cert.certificate_number} issued (${live.length} devices, ${snapshot.media.length} drives).` }));
    const url = URL.createObjectURL(blob); window.open(url, "_blank");
  }, "Certificate issued and saved to documents.");

  const deleteLine = (l: Row) => act(async () => {
    const gone = must(await sb().from("itad_job_lines").delete().eq("id", l.id).select("id")) as Row[];
    if (!gone.length) throw new Error("That item could not be deleted.");
    setDelLine(null);
  }, `${l.device_type} removed from the job.`);

  const addMissingDrives = () => act(async () => {
    must(await sb().from("itad_storage_media").insert(noDriveLogged.map((a) => ({ job_id: id, asset_id: a.id, media_type: "other" }))));
  }, "Drive records added.");

  const doVoidCert = (c: Row) => act(async () => {
    must(await sb().from("itad_certificates").update({ status: "void", void_reason: voidReason.trim() }).eq("id", c.id));
    must(await sb().from("itad_custody_events").insert({ job_id: id, event_type: "note", actor: admin.name, notes: `Certificate ${c.certificate_number} voided: ${voidReason.trim()}` }));
    setVoidCert(null); setVoidReason("");
  }, `${c.certificate_number} voided.`);

  const closeJob = () => act(async () => {
    must(await sb().from("itad_jobs").update({ status: "closed" }).eq("id", id));
  }, "Job closed.");

  const markNoDrive = (a: Row) => act(async () => {
    must(await sb().from("itad_assets").update({ has_storage: false }).eq("id", a.id));
  }, `${a.asset_tag} marked as having no storage.`);

  const recordDestruction = () => act(async () => {
    if (!drSel.length) throw new Error("Select at least one drive.");
    if (!dr.nist_method) throw new Error("Choose how the data was destroyed.");
    const errs: string[] = [];
    for (const mid of drSel) {
      const { error } = await sb().from("itad_sanitization").insert({
        media_id: mid, nist_method: dr.nist_method, technique: dr.technique, tool: dr.tool || null,
        result: dr.result, verification: dr.verification || null, technician: admin.name,
      });
      if (error) errs.push(`${media.find((m) => m.id === mid)?.media_tag}: ${error.message}`);
    }
    if (errs.length) { await load(); throw new Error(errs.join(" · ")); }
  }, `${drSel.length} drive(s) recorded.`);

  const flags: string[] = job.regulatory_flags ?? [];
  const hasBaa = docs.some((d) => d.doc_type === "baa" && !d.voided);
  const declared = lines.reduce((t, l) => t + (l.quantity ?? 0), 0);
  const clientSigned = sigs.some((s) => s.signer_role === "client");
  const { live: liveAssets, pendingDrives, noDriveLogged, dataDone: certReady, issued } = jobFlow(job, assets, media, certs);
  const voidAssets = assets.filter((a) => a.status === "void");
  const activeCert = certs.find((c) => c.status === "issued");
  const listed = (rows: Row[], tag: string, serial: string) => rows.map((r) => `${r[tag]}:${r[serial] ?? ""}`).sort().join();
  const certStale = !!activeCert && (
    listed(activeCert.snapshot?.assets ?? [], "asset_tag", "serial_number") !== listed(liveAssets, "asset_tag", "serial_number") ||
    listed(activeCert.snapshot?.media ?? [], "media_tag", "media_serial") !== listed(media.filter((m) => m.status !== "void"), "media_tag", "media_serial"));
  // Picking a model we've logged before fills in its type and storage.
  const pickModel = (model: string) => {
    const d = model ? findPast(catalog, na.make, model) : undefined;
    setNa({ ...na, model, ...(d && d.device_type !== "Other" ? { device_type: d.device_type, has_storage: d.has_storage } : {}) });
  };
  const manySerials = Number(na.qty) > 1 ? parseSerials(na.serials) : [];
  const manyDups = repeated([...new Set(liveAssets.map((a) => (a.serial_number ?? "").toUpperCase())), ...manySerials]);
  const closed = ["closed", "cancelled", "spam"].includes(job.status);
  const STEPS: { k: StepKey; label: string; note: string; done: boolean }[] = [
    { k: "job", label: "Job", note: String(job.status).replace(/_/g, " "), done: job.status !== "new" },
    { k: "devices", label: "Devices", note: `${liveAssets.length} logged`, done: liveAssets.length > 0 },
    { k: "data", label: "Data destruction", note: !liveAssets.length ? "no devices yet" : certReady ? "complete" : `${pendingDrives.length + noDriveLogged.length} to do`, done: certReady },
    { k: "cert", label: "Certificate", note: certStale ? "needs reissue" : issued ? "issued" : "not issued", done: issued && !certStale },
  ];
  const certDoc = (num: string) => docs.find((d) => d.doc_type === "certificate" && (d.file_name ?? "").startsWith(num));
  const shownAssets = showVoid ? assets : liveAssets;

  return (
    <div className="stack">
      <p className="form-note mb0"><Link href="/admin/jobs">← Jobs</Link></p>
      <div className="adm-row-head">
        <h1 className="adm-h1">{job.job_number} · {job.business_name || job.contact_name}</h1>
        <StatusPill s={job.status} />
      </div>
      <Msg m={msg} />
      <nav className="adm-steps" aria-label="Job steps">
        {STEPS.map((x, i) => (
          <button key={x.k} type="button" className={`${tab === x.k ? "on" : ""}${x.done ? " done" : ""}`} aria-current={tab === x.k ? "step" : undefined} onClick={() => setTab(x.k)}>
            <span className="n" aria-hidden="true">{x.done ? "✓" : i + 1}</span><span><strong>{x.label}</strong><small>{x.note}</small></span>
          </button>
        ))}
        <button type="button" className={tab === "files" ? "on" : ""} onClick={() => setTab("files")}><span><strong>Files &amp; history</strong><small>{docs.length} file(s)</small></span></button>
      </nav>
      {flags.length > 0 && <p className="adm-warn">Regulatory flags: <strong>{flags.join(", ")}</strong>{job.baa_required && !hasBaa ? " — BAA required before scheduling. Upload it under Files & history." : ""}</p>}
      {job.equipment_leased && !docs.some((d) => d.doc_type === "lease_release") && <p className="adm-warn">Leased equipment ({job.lessor_name || "lessor not named"}): upload the lessor&apos;s written release before scheduling.</p>}

      {tab === "job" && <><div className="grid grid-2">
        <div className="panel">
          <h2 className="mt0">Client</h2>
          <dl className="adm-dl">
            <dt>Type</dt><dd>{job.client_type}{job.industry ? ` · ${job.industry}` : ""}</dd>
            <dt>Contact</dt><dd>{job.contact_name}{job.contact_title ? `, ${job.contact_title}` : ""}</dd>
            <dt>Phone</dt><dd>{job.phone ? <a href={`tel:${job.phone}`}>{job.phone}</a> : "—"}</dd>
            <dt>Email</dt><dd>{job.email ? <a href={`mailto:${job.email}`}>{job.email}</a> : "—"}</dd>
            <dt>Address</dt><dd>{[job.address, job.city, job.state, job.zip].filter(Boolean).join(", ") || "—"}</dd>
            <dt>Service</dt><dd>{job.service_type} · wants {fmtDate(job.preferred_date)} · deadline {fmtDate(job.deadline)}</dd>
            <dt>Site</dt><dd>{[job.site_access, job.pallet_estimate, job.onsite_contact].filter(Boolean).join(" · ") || "—"}</dd>
            <dt>Data</dt><dd>{(job.data_types ?? []).join(", ") || "—"} · drives: {job.destruction_preference ?? "—"}</dd>
            <dt>Wants</dt><dd>{[job.needs_partner_certs && "partner certs", job.resale_share_interest && "resale share", job.wants_serialized_cert && "serialized cert"].filter(Boolean).join(", ") || "—"}</dd>
            <dt>Attested</dt><dd>{job.attested_at ? fmtDateTime(job.attested_at) : job.source === "admin" ? "entered by admin" : "—"}</dd>
            <dt>Notes</dt><dd>{job.customer_notes || "—"}</dd>
            <dt>Source</dt><dd>{job.source}{job.legacy_ref ? ` (${job.legacy_ref})` : ""}</dd>
          </dl>
          <h3>Declared by client ({declared} items)</h3>
          <table className="adm-table">
            <thead><tr><th>Type</th><th>Qty</th><th>Model</th><th>Power</th><th>Storage</th><th>Locks</th><th></th></tr></thead>
            <tbody>{lines.map((l) => (
              <tr key={l.id}><td>{l.device_type}{l.battery_issue ? " ⚠ battery" : ""}{l.crt ? " · CRT" : ""}</td><td>{l.quantity}</td><td>{l.brand_model || "—"}{l.approx_age ? ` · ${l.approx_age}y` : ""}</td><td>{l.powers_on ?? "—"}</td><td>{l.storage_inside ?? "—"}</td><td>{l.lock_status ?? "—"}</td>
                <td>{delLine === l.id
                  ? <span className="adm-actions"><button className="link-btn danger" disabled={busy} onClick={() => deleteLine(l)}>Confirm delete</button><button className="link-btn" onClick={() => setDelLine(null)}>Keep</button></span>
                  : <button className="link-btn danger" onClick={() => setDelLine(l.id)}>Delete</button>}</td></tr>
            ))}{!lines.length && <tr><td colSpan={7} className="form-note">Nothing declared.</td></tr>}</tbody>
          </table>
        </div>

        <div className="panel stack">
          <h2 className="mt0">Status, quote &amp; internal</h2>
          <div className="row2">
            <div className="field"><label>Status</label>
              <select value={edit.status} onChange={(e) => setEdit({ ...edit, status: e.target.value })}>{JOB_STATUSES.map((s) => <option key={s}>{s}</option>)}</select></div>
            <div className="field"><label>Scheduled for</label>
              <input type="datetime-local" value={edit.scheduled_for ? String(edit.scheduled_for).slice(0, 16) : ""} onChange={(e) => setEdit({ ...edit, scheduled_for: e.target.value })} /></div>
          </div>
          <div className="row2">
            <div className="field"><label>Quote total ($)</label><input type="number" step="0.01" value={edit.quote_amount ?? ""} onChange={(e) => setEdit({ ...edit, quote_amount: e.target.value })} /></div>
            <div className="field"><label>Trip fee ($)</label><input type="number" step="0.01" value={edit.trip_fee ?? ""} onChange={(e) => setEdit({ ...edit, trip_fee: e.target.value })} /></div>
          </div>
          <div className="row2">
            <div className="field"><label>Per-drive fee ($)</label><input type="number" step="0.01" value={edit.per_drive_fee ?? ""} onChange={(e) => setEdit({ ...edit, per_drive_fee: e.target.value })} /></div>
            <div className="field"><label>Client resale share (%)</label><input type="number" step="1" value={edit.payout_pct ?? ""} onChange={(e) => setEdit({ ...edit, payout_pct: e.target.value })} /></div>
          </div>
          <div className="row2">
            <div className="field"><label>PO number</label><input type="text" value={edit.po_number ?? ""} onChange={(e) => setEdit({ ...edit, po_number: e.target.value })} /></div>
            <div className="field"><label>Assigned to</label><input type="text" value={edit.assigned_to ?? ""} onChange={(e) => setEdit({ ...edit, assigned_to: e.target.value })} /></div>
          </div>
          <label className="checkline"><input type="checkbox" checked={!!edit.baa_required} onChange={(e) => setEdit({ ...edit, baa_required: e.target.checked })} />BAA required (health data)</label>
          <label className="checkline"><input type="checkbox" checked={!!edit.equipment_leased} onChange={(e) => setEdit({ ...edit, equipment_leased: e.target.checked })} />Includes leased equipment</label>
          {edit.equipment_leased && <div className="field"><label>Lessor</label><input type="text" value={edit.lessor_name ?? ""} onChange={(e) => setEdit({ ...edit, lessor_name: e.target.value })} /></div>}
          <div className="field"><label>Internal notes</label><textarea value={edit.internal_notes ?? ""} onChange={(e) => setEdit({ ...edit, internal_notes: e.target.value })} /></div>
          <button className="btn btn-primary" disabled={busy} onClick={saveJob}>Save job</button>
          <p className="form-note mb0">Quote: {money(job.quote_amount)} · Trip {money(job.trip_fee)} · {money(job.per_drive_fee)}/drive · client share {job.payout_pct ?? "—"}%</p>
        </div>
      </div>

      <NextStep label="Next: log devices" onClick={() => setTab("devices")} /></>}

      {tab === "devices" && <><div className="panel stack">
        <div className="adm-row-head"><h2 className="mt0">Log a device</h2><span className="form-note">{liveAssets.length} logged of {declared} declared</span></div>
        <form className="stack" onSubmit={addAsset}>
          <div className="adm-grid4">
            <TypePick id="d-type" value={na.device_type} onChange={(v) => setNa({ ...na, device_type: v, has_storage: usuallyHasStorage(v) })} />
            <Pick key={`make-${formKey}`} id="d-make" label="Make" value={na.make} groups={makeOptions(catalog)} onChange={(v) => setNa({ ...na, make: v, model: same(v, na.make) ? na.model : "" })} />
            <Pick key={`model-${formKey}-${na.make ? "m" : ""}`} id="d-model" label="Model" value={na.model} groups={modelOptions(catalog, na.make, na.device_type)} onChange={pickModel} />
            <div className="field"><label htmlFor="d-qty">Quantity</label><input id="d-qty" type="number" min={1} max={100} value={na.qty} onChange={(e) => setNa({ ...na, qty: e.target.value })} /></div>
            {!(Number(na.qty) > 1) && <div className="field"><label htmlFor="d-serial">Serial # (optional)</label><input id="d-serial" type="text" autoCapitalize="characters" value={na.serial_number} onChange={(e) => setNa({ ...na, serial_number: e.target.value })} /></div>}
            <div className="field"><label htmlFor="d-status">Status now</label><select id="d-status" value={na.status} onChange={(e) => setNa({ ...na, status: e.target.value, location: same(na.location, defaultLocation(na.status)) ? defaultLocation(e.target.value) : na.location })}><option value="collected">Collected (on site/in van)</option><option value="received">Received at facility</option></select></div>
            <Pick key={`loc-${formKey}`} id="d-loc" label="Location" value={na.location} groups={locationOptions(catalog)} onChange={(v) => setNa({ ...na, location: v })} />
            <div className="field"><label htmlFor="d-lock">Locks</label><select id="d-lock" value={na.lock_status} onChange={(e) => setNa({ ...na, lock_status: e.target.value })}><option value="none">None</option><option value="locked">Locked (MDM/Apple/Google)</option><option value="released">Released</option></select></div>
          </div>
          <div className="adm-grid4">
            <label className="checkline"><input type="checkbox" checked={na.has_storage} onChange={(e) => setNa({ ...na, has_storage: e.target.checked })} />Has a drive or storage inside</label>
            {na.has_storage && <>
              <div className="field"><label htmlFor="d-dtype">Drive type</label><select id="d-dtype" value={na.drive_type} onChange={(e) => setNa({ ...na, drive_type: e.target.value })}>{["ssd", "nvme", "hdd", "emmc", "flash", "other"].map((t) => <option key={t}>{t}</option>)}</select></div>
              {!(Number(na.qty) > 1) && <div className="field"><label htmlFor="d-dserial">Drive serial (optional)</label><input id="d-dserial" type="text" value={na.drive_serial} onChange={(e) => setNa({ ...na, drive_serial: e.target.value })} /></div>}
              <div className="field"><label htmlFor="d-gb">GB (optional)</label><input id="d-gb" type="number" value={na.drive_gb} onChange={(e) => setNa({ ...na, drive_gb: e.target.value })} /></div>
            </>}
          </div>
          {Number(na.qty) > 1 && <div className="field">
            <label htmlFor="d-serials">Serial numbers (optional)</label>
            <textarea id="d-serials" className="mono" rows={6} autoCapitalize="characters" autoCorrect="off" spellCheck={false} placeholder="Scan or paste one per line" value={na.serials} onChange={(e) => setNa({ ...na, serials: e.target.value })} />
            <p className="form-note mb0" role="status">{manySerials.length} of {na.qty} entered. {manySerials.length > Number(na.qty)
              ? <button type="button" className="link-btn" onClick={() => setNa({ ...na, qty: String(Math.min(100, manySerials.length)) })}>Set quantity to {Math.min(100, manySerials.length)}</button>
              : "You can add the rest, and drive serials, after logging."}</p>
            {manyDups.length > 0 && <p className="adm-warn">Entered more than once, or already on this job: <strong>{manyDups.join(", ")}</strong>. Check for a double scan.</p>}
          </div>}
          <details className="adm-more"><summary>More details</summary>
            <div className="stack">
              <div className="adm-grid4">
                {!(Number(na.qty) > 1) && <div className="field"><label htmlFor="d-ctag">Client asset tag</label><input id="d-ctag" type="text" value={na.client_asset_tag} onChange={(e) => setNa({ ...na, client_asset_tag: e.target.value })} /></div>}
                <div className="field"><label htmlFor="d-cond">Condition notes</label><input id="d-cond" type="text" value={na.condition_notes} onChange={(e) => setNa({ ...na, condition_notes: e.target.value })} /></div>
              </div>
              <label className="checkline"><input type="checkbox" checked={na.third_party_config} onChange={(e) => setNa({ ...na, third_party_config: e.target.checked })} />Carries another organization&apos;s config (needs asset-release letter before wipe)</label>
            </div>
          </details>
          {isVendorLocation(catalog, na.location) && <p className="form-note mb0">Going to a vendor? Record it under <Link href="/admin/transfers">Transfers</Link> too, so their certificate is on file.</p>}
          <p className="form-note mb0">Each device gets its own DigiLabs ID automatically.</p>
          <button className="btn btn-primary" disabled={busy}>{Number(na.qty) > 1 ? `Log ${na.qty} devices` : "Log device"}</button>
        </form>
      </div>

      <div className="panel">
        <div className="adm-row-head"><h2 className="mt0">Devices ({liveAssets.length})</h2>
          <div className="adm-actions">
            {voidAssets.length > 0 && <button className="link-btn" onClick={() => setShowVoid(!showVoid)}>{showVoid ? "Hide" : "Show"} deleted ({voidAssets.length})</button>}
            {liveAssets.length > 0 && !serialDraft && <button className="btn btn-outline" onClick={() => setSerialDraft({})}>Edit serial numbers</button>}
            <button className="btn btn-outline" onClick={() => downloadText(`${job.job_number}-devices.csv`, toCsv(assets))}>Export CSV</button>
          </div></div>
        {serialDraft ? <SerialEditor assets={liveAssets} media={media} draft={serialDraft} setDraft={setSerialDraft} busy={busy} onSave={saveSerials} onCancel={() => setSerialDraft(null)} /> :
        <table className="adm-table">
          <thead><tr><th>DigiLabs ID</th><th>Device</th><th>Serial</th><th>Drives</th><th>Locks</th><th>Status</th><th>Location</th><th></th></tr></thead>
          <tbody>{shownAssets.map((a) => {
            const ms = media.filter((m) => m.asset_id === a.id && (a.status === "void" || m.status !== "void"));
            const isVoid = a.status === "void";
            return (
              <Fragment key={a.id}>
                <tr style={isVoid ? { opacity: 0.55 } : undefined}>
                  <td className="mono"><Link href={`/admin/assets/${a.id}`}><strong>{a.asset_tag}</strong></Link></td>
                  <td>{a.device_type} {[a.make, a.model].filter(Boolean).join(" ")}</td>
                  <td className="mono">{a.serial_number || "—"}</td>
                  <td>{a.has_storage ? (ms.length ? ms.map((m) => `${m.media_tag} ${m.status}`).join(", ") : "⚠ none logged") : "n/a"}</td>
                  <td>{a.lock_status}{a.third_party_config ? " · 3rd-party cfg" : ""}</td>
                  <td><StatusPill s={a.status} />{isVoid && a.void_reason ? <div className="form-note">{a.void_reason}</div> : null}</td>
                  <td>{a.location || "—"}</td>
                  <td>{!isVoid && <button className="link-btn danger" disabled={busy} onClick={() => setDelFor(delFor === a.id ? null : a.id)}>Delete</button>}</td>
                </tr>
                {delFor === a.id && (
                  <tr><td colSpan={8}><DeleteDevice device={a as any} onCancel={() => setDelFor(null)} onDone={() => { setDelFor(null); setMsg({ ok: true, t: `${a.asset_tag} deleted.` }); load(); }} /></td></tr>
                )}
              </Fragment>
            );
          })}{!shownAssets.length && <tr><td colSpan={8} className="form-note">No devices logged yet.</td></tr>}</tbody>
        </table>}
      </div>

      <div className="panel stack">
        <h2 className="mt0">Hand-off</h2>
        <div className="adm-actions">
          <button className="btn btn-outline" onClick={() => { setSigFor("client"); setSignerName(job.onsite_contact || job.contact_name); }}>Client signs release</button>
          <button className="btn btn-outline" onClick={() => { setSigFor("digilabs"); setSignerName(admin.name); }}>DigiLabs signs</button>
          <button className="btn btn-outline" disabled={busy} onClick={() => markAll("collected", "received", STORAGE_LOCATION)}>Mark all collected → received</button>
        </div>
        {!clientSigned && assets.length > 0 && <p className="form-note mb0">No client signature yet for this pickup.</p>}
        {sigFor && (
          <div className="panel">
            <div className="field"><label>Signer name</label><input type="text" value={signerName} onChange={(e) => setSignerName(e.target.value)} /></div>
            <p className="form-note">{sigFor === "client" ? CUSTODY_STATEMENT(job, liveAssets.length, admin.name) : `DigiLabs ITAD representative accepts custody of the devices listed on job ${job.job_number}.`}</p>
            <SignaturePad label={`${sigFor === "client" ? "Client" : "DigiLabs"} signature`} onCancel={() => setSigFor(null)} onDone={(b) => signerName.trim() ? saveSignature(b) : setMsg({ ok: false, t: "Enter the signer's name." })} />
          </div>
        )}
      </div>
      <NextStep label="Next: data destruction" disabled={!liveAssets.length} onClick={() => setTab("data")} /></>}

      {tab === "data" && <><div className="panel stack">
          <h2 className="mt0">Data destruction</h2>
          {!liveAssets.length && <p className="form-note mb0">Log the devices first.</p>}
          {certReady && <p className="form-status ok mb0">All drives on this job are wiped, destroyed or with a partner.</p>}

          {noDriveLogged.length > 0 && (
            <div className="stack">
              <h3 className="mb0">Devices marked “has storage” with no drive logged</h3>
              <ul className="adm-list">{noDriveLogged.map((a) => (
                <li key={a.id}><Link href={`/admin/assets/${a.id}`}>{a.asset_tag}</Link> {a.device_type} {a.serial_number || ""} · <Link href={`/admin/assets/${a.id}`}>add drive</Link> · <button className="link-btn" disabled={busy} onClick={() => markNoDrive(a)}>no storage inside</button></li>
              ))}</ul>
              <button className="btn btn-outline" disabled={busy} onClick={addMissingDrives}>Add a drive record to all {noDriveLogged.length}</button>
            </div>
          )}

          {pendingDrives.length > 0 && (
            <div className="stack">
              <h3 className="mb0">Drives still to wipe or destroy</h3>
              <table className="adm-table">
                <thead><tr><th><input type="checkbox" checked={drSel.length === pendingDrives.length} onChange={(e) => setDrSel(e.target.checked ? pendingDrives.map((m) => m.id) : [])} /></th><th>Drive</th><th>In device</th><th>Serial</th><th>Status</th></tr></thead>
                <tbody>{pendingDrives.map((m) => (
                  <tr key={m.id}>
                    <td><input type="checkbox" checked={drSel.includes(m.id)} onChange={(e) => setDrSel(e.target.checked ? [...drSel, m.id] : drSel.filter((x) => x !== m.id))} /></td>
                    <td>{m.media_tag} {(m.media_type ?? "").toUpperCase()}</td>
                    <td>{assets.find((a) => a.id === m.asset_id)?.asset_tag ?? "loose"}</td>
                    <td className="mono">{m.media_serial || "—"}</td>
                    <td>{m.status}</td>
                  </tr>
                ))}</tbody>
              </table>
              <div className="row2">
                <div className="field"><label>How was the data destroyed?</label>
                  <select value={dr.nist_method} onChange={(e) => setDr({ ...dr, nist_method: e.target.value, technique: TECHNIQUES[e.target.value]?.[0] ?? "" })}><option value="">Choose…</option><option value="destroy">Destroy</option><option value="purge">Purge</option><option value="clear">Clear</option></select></div>
                <div className="field"><label>Technique</label>
                  <select value={dr.technique} onChange={(e) => setDr({ ...dr, technique: e.target.value })}>{(TECHNIQUES[dr.nist_method] ?? []).map((t) => <option key={t}>{t}</option>)}</select></div>
              </div>
              <div className="row2">
                <div className="field"><label>Tool / equipment</label><input type="text" placeholder="e.g. drive shredder, Blancco" value={dr.tool} onChange={(e) => setDr({ ...dr, tool: e.target.value })} /></div>
                <div className="field"><label>Result</label>
                  <select value={dr.result} onChange={(e) => setDr({ ...dr, result: e.target.value })}><option value="pass">Pass</option><option value="fail">Fail</option></select></div>
              </div>
              <div className="field"><label>Verification</label><input type="text" placeholder="e.g. checked shredded drives, tool report" value={dr.verification} onChange={(e) => setDr({ ...dr, verification: e.target.value })} /></div>
              <button className="btn btn-primary" disabled={busy || !drSel.length || !dr.nist_method} onClick={recordDestruction}>Record for {drSel.length} drive(s)</button>
              <p className="form-note mb0">All pending drives are selected; untick any that aren’t done yet. Records are permanent and logged under your name. To attach a wipe report file, use the <Link href="/admin/sanitize">Wipe queue</Link>.</p>
            </div>
          )}
      </div>
      <NextStep label="Next: certificate" disabled={!certReady} onClick={() => setTab("cert")} /></>}

      {tab === "cert" && <div className="panel stack">
          <h2 className="mt0">Certificate of Destruction</h2>
          <p className="form-note mb0">One certificate covers all {liveAssets.length} device(s) on this job, listed by DigiLabs ID.</p>
          {!certReady && <p className="adm-warn">{liveAssets.length ? <>{pendingDrives.length + noDriveLogged.length} device or drive record(s) still need work. <button className="link-btn" onClick={() => setTab("data")}>Finish data destruction</button></> : <>No devices logged yet. <button className="link-btn" onClick={() => setTab("devices")}>Log devices</button></>}</p>}
          {certStale && <p className="adm-warn">Devices, drives or serial numbers changed after {activeCert?.certificate_number} was issued. Void it below, then issue a new one.</p>}
          {!issued && <button className="btn btn-primary" disabled={busy || !certReady} onClick={issueCert}>Issue certificate for {liveAssets.length} device(s)</button>}
          {issued && !certStale && !closed && <button className="btn btn-primary" disabled={busy} onClick={closeJob}>Close job</button>}
          <ul className="adm-list">{certs.map((c) => {
            const d = certDoc(c.certificate_number);
            return <li key={c.id}>{c.certificate_number} · {c.status} · {fmtDateTime(c.issued_at)} · {c.issued_by}{d ? <> · <button className="link-btn" onClick={() => openDoc(d.storage_path)}>download PDF</button></> : null}
              {c.status === "issued" && <> · <button className="link-btn danger" onClick={() => { setVoidCert(voidCert === c.id ? null : c.id); setVoidReason(""); }}>void</button></>}
              {voidCert === c.id && <div className="adm-actions"><input type="text" aria-label="Reason for voiding" placeholder="Reason for voiding" value={voidReason} onChange={(e) => setVoidReason(e.target.value)} style={{ flex: 1, minWidth: 180 }} /><button className="btn btn-danger" disabled={busy || !voidReason.trim()} onClick={() => doVoidCert(c)}>Void certificate</button></div>}
            </li>;
          })}{!certs.length && <li className="form-note">None issued.</li>}</ul>
      </div>}

      {tab === "files" && <>
        <div className="panel stack">
          <h2 className="mt0">Documents</h2>
          <DocUpload onUpload={uploadDoc} types={DOC_TYPES} />
          <table className="adm-table">
            <thead><tr><th>Type</th><th>File</th><th>Added</th></tr></thead>
            <tbody>{docs.map((d) => (
              <tr key={d.id}><td>{d.doc_type.replace(/_/g, " ")}</td><td><button className="link-btn" onClick={() => openDoc(d.storage_path)}>{d.title || d.file_name}</button><div className="form-note mono">sha256 {String(d.sha256 ?? "").slice(0, 12)}…</div></td><td>{fmtDate(d.created_at)}<div className="form-note">{d.uploaded_by}</div></td></tr>
            ))}{!docs.length && <tr><td colSpan={3} className="form-note">None yet. Upload the signed service agreement{job.baa_required ? " and BAA" : ""}.</td></tr>}</tbody>
          </table>
          <h3>Signatures</h3>
          <ul className="adm-list">{sigs.map((s) => <li key={s.id}>{s.signer_role}: {s.signer_name} · {fmtDateTime(s.signed_at)} · <button className="link-btn" onClick={() => openDoc(s.image_path)}>view</button></li>)}{!sigs.length && <li className="form-note">None yet.</li>}</ul>
        </div>

      <div className="panel">
        <h2 className="mt0">Chain of custody</h2>
        <ul className="adm-timeline">{events.map((e) => (
          <li key={e.id}><span className="mono">{fmtDateTime(e.occurred_at)}</span> <strong>{e.event_type.replace(/_/g, " ")}</strong> · {e.actor || "—"}{e.counterparty ? ` ↔ ${e.counterparty}` : ""}{e.location ? ` @ ${e.location}` : ""}<div className="form-note">{e.notes}</div></li>
        ))}</ul>
      </div></>}
    </div>
  );
}

function NextStep({ label, onClick, disabled }: { label: string; onClick: () => void; disabled?: boolean }) {
  return <div className="adm-next"><button type="button" className="btn btn-primary" disabled={disabled} onClick={onClick}>{label} →</button></div>;
}

function DocUpload({ onUpload, types }: { onUpload: (f: File, t: string) => void; types: string[] }) {
  const [t, setT] = useState(types[0]);
  return (
    <div className="adm-actions">
      <select value={t} onChange={(e) => setT(e.target.value)} style={{ maxWidth: 200 }}>{types.map((x) => <option key={x} value={x}>{x.replace(/_/g, " ")}</option>)}</select>
      <label className="btn btn-outline">Upload file<input type="file" hidden accept="image/*,application/pdf,.doc,.docx,.csv,.xlsx,.txt,.log" capture={undefined} onChange={(e) => { const f = e.target.files?.[0]; if (f) onUpload(f, t); e.target.value = ""; }} /></label>
    </div>
  );
}
