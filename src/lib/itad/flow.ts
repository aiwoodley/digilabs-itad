import { sb } from "./db";

/* eslint-disable @typescript-eslint/no-explicit-any */
type Row = Record<string, any>;
export type StepKey = "job" | "devices" | "data" | "cert";

const passed = (m: Row) => (m.itad_sanitization ?? []).some((s: Row) => s.result === "pass");

/** Where a job stands. Mirrors the database's itad_guard_certificate checks. */
export function jobFlow(job: Row, assets: Row[], media: Row[], certs: Row[]) {
  const live = assets.filter((a) => a.status !== "void");
  const pendingDrives = media.filter((m) => !["void", "to_partner"].includes(m.status) && !passed(m));
  const noDriveLogged = live.filter((a) => a.has_storage && !media.some((m) => m.asset_id === a.id && m.status !== "void"));
  const dataDone = live.length > 0 && !pendingDrives.length && !noDriveLogged.length;
  const issued = certs.some((c) => c.status === "issued");
  const todo = pendingDrives.length + noDriveLogged.length;

  let next: { step: StepKey; label: string };
  if (["closed", "cancelled", "spam"].includes(job.status)) next = { step: "cert", label: "View" };
  else if (!live.length) next = job.status === "new" ? { step: "job", label: "Review request" } : { step: "devices", label: "Log devices" };
  else if (!dataDone) next = { step: "data", label: `Wipe / destroy (${todo})` };
  else if (!issued) next = { step: "cert", label: "Issue certificate" };
  else next = { step: "cert", label: "Close job" };
  return { live, pendingDrives, noDriveLogged, dataDone, issued, next };
}

/** Columns jobFlow needs when listing many jobs at once. */
export const FLOW_SELECT = "itad_assets!itad_assets_job_id_fkey(id,status,has_storage), itad_storage_media!itad_storage_media_job_id_fkey(id,status,asset_id,itad_sanitization(result)), itad_certificates!itad_certificates_job_id_fkey(status)";
export const flowOf = (j: Row) => jobFlow(j, j.itad_assets ?? [], j.itad_storage_media ?? [], j.itad_certificates ?? []);

/**
 * "Delete" a device = void it with a reason. The ledger forbids hard deletes (chain of custody
 * references every device), so it drops out of the job and new certificates but stays in the audit log.
 * Its drives are voided first: a leftover pending drive would block the job's certificate.
 */
export async function voidDevice(id: string, tag: string, reason: string) {
  const m = await sb().from("itad_storage_media").update({ status: "void", void_reason: `Device ${tag} deleted: ${reason}` }).eq("asset_id", id).neq("status", "void");
  if (m.error) throw new Error(m.error.message);
  const a = await sb().from("itad_assets").update({ status: "void", void_reason: reason }).eq("id", id);
  if (a.error) throw new Error(a.error.message);
}
