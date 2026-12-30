import { sb } from "@/lib/itad/db";

/** Device types for logging, grouped for the dropdown. Values are stored as-is, so don't rename one that is already in use. */
export const DEVICE_TYPE_GROUPS: [string, string[]][] = [
  ["Computers", ["Laptop", "Desktop", "Mini PC / thin client", "All-in-one", "Workstation", "Chromebook", "Server"]],
  ["Phones & tablets", ["Phone", "Tablet", "Smartwatch / wearable", "Desk / conference phone"]],
  ["Displays & AV", ["Monitor", "Monitor (CRT)", "TV", "Projector", "Webcam / camera", "Speaker / soundbar", "Video conferencing system"]],
  ["Accessories", ["Docking station", "Keyboard", "Mouse", "Keyboard & mouse set", "Headset / headphones", "Charging base / stand", "Monitor stand / arm", "Power adapter / charger", "Cables & adapters"]],
  ["Networking", ["Switch", "Router/Firewall", "Access point", "Modem / gateway", "Rack / enclosure"]],
  ["Storage", ["Loose drive", "External drive", "USB flash drive / memory card", "NAS / storage array", "Backup tape"]],
  ["Print & scan", ["Printer", "Copier / multifunction", "Scanner", "Label / receipt printer"]],
  ["Power", ["UPS", "Power strip / PDU", "Battery (loose)"]],
  ["Parts", ["Memory (RAM)", "Graphics card", "Motherboard / circuit board", "Power supply", "Other parts"]],
  ["Specialty", ["Point-of-sale terminal", "Barcode scanner / handheld", "Security camera / DVR", "Game console"]],
  ["Not listed", ["Other"]],
];

/** Types that normally hold no data, so "Has a drive or storage inside" starts unchecked. Unsure = leave it out of this list. */
const NO_STORAGE = new Set([
  "Monitor", "Monitor (CRT)", "Projector", "Speaker / soundbar",
  "Docking station", "Keyboard", "Mouse", "Keyboard & mouse set", "Headset / headphones", "Charging base / stand", "Monitor stand / arm", "Power adapter / charger", "Cables & adapters",
  "Rack / enclosure", "UPS", "Power strip / PDU", "Battery (loose)",
  "Memory (RAM)", "Graphics card", "Power supply",
]);
export const usuallyHasStorage = (type: string) => !NO_STORAGE.has(type);

const COMMON_MAKES = ["Acer", "Apple", "APC", "ASUS", "Brother", "Canon", "Cisco", "CyberPower", "Dell", "Epson", "Google", "HP", "HPE", "Jabra", "Lenovo", "LG", "Logitech", "Microsoft", "Netgear", "Plantronics", "Poly", "Samsung", "Tripp Lite", "Ubiquiti", "ViewSonic", "Yealink", "Zebra"];

export const VENDOR_LOCATION = "R2v3 certified vendor";
export const STORAGE_LOCATION = "DigiLabs Storage";
const LOCATIONS = ["Van", STORAGE_LOCATION, "DigiLabs workbench", "Client site", "Upcycler", VENDOR_LOCATION, "Donation recipient", "Shipped to buyer", "In transit"];
/** Where a device normally is when it's first logged with this status. */
export const defaultLocation = (status: string) => (status === "received" ? STORAGE_LOCATION : "Van");

export type PastDevice = { device_type: string; make: string | null; model: string | null; location: string | null; has_storage: boolean };
export type Catalog = { past: PastDevice[]; partners: string[] };
export const EMPTY_CATALOG: Catalog = { past: [], partners: [] };

export async function loadCatalog(): Promise<Catalog> {
  const [a, p] = await Promise.all([
    sb().from("itad_assets").select("device_type, make, model, location, has_storage").neq("status", "void").order("created_at", { ascending: false }).limit(1000),
    sb().from("itad_partners").select("name").order("name"),
  ]);
  return { past: (a.data ?? []) as PastDevice[], partners: (p.data ?? []).map((x) => x.name as string) };
}

export const tidy = (v?: string | null) => (v ?? "").replace(/\s+/g, " ").trim();
const key = (v?: string | null) => tidy(v).toLowerCase();
export const same = (a?: string | null, b?: string | null) => key(a) === key(b);

/** Trim, and reuse the spelling already in the list, so "lenovo " and "Lenovo" stay one value. */
export const matchExisting = (v: string, options: string[]) => options.find((o) => same(o, v)) ?? tidy(v);

/** One entry per value ignoring case and spacing; the first spelling wins. */
function unique(values: (string | null | undefined)[]) {
  const m = new Map<string, string>();
  values.forEach((v) => { if (key(v) && !m.has(key(v))) m.set(key(v), tidy(v)); });
  return [...m.values()];
}
const sorted = (v: string[]) => v.sort((a, b) => a.localeCompare(b, undefined, { sensitivity: "base", numeric: true }));

export function makeOptions(c: Catalog): [string, string[]][] {
  // Standard spelling first, so a known brand logged as "dell" still shows as "Dell".
  const spelled = unique([...COMMON_MAKES, ...c.past.map((d) => d.make)]);
  const used = new Set(c.past.map((d) => key(d.make)));
  return [["Already logged", sorted(spelled.filter((m) => used.has(key(m))))], ["Common brands", sorted(spelled.filter((m) => !used.has(key(m))))]];
}

/** Models logged before for this make; the ones of the chosen type come first. */
export function modelOptions(c: Catalog, make: string, type: string): [string, string[]][] {
  const of = c.past.filter((d) => same(d.make, make));
  const match = unique(of.filter((d) => d.device_type === type).map((d) => d.model));
  const rest = unique(of.map((d) => d.model)).filter((m) => !match.some((x) => same(x, m)));
  return [[`${type}, logged before`, sorted(match)], ["Other types, logged before", sorted(rest)]];
}

export function locationOptions(c: Catalog): [string, string[]][] {
  const std = unique(LOCATIONS), partners = unique(c.partners).filter((p) => !std.some((s) => same(s, p)));
  // Bench stations write their own "Bench …" locations; those aren't for picking by hand.
  const past = unique(c.past.map((d) => d.location)).filter((l) => !/^bench /i.test(l) && ![...std, ...partners].some((s) => same(s, l)));
  return [["Locations", std], ["Your vendors", partners], ["Used before", sorted(past)]];
}

export const isVendorLocation = (c: Catalog, v: string) => same(v, VENDOR_LOCATION) || c.partners.some((p) => same(p, v));

/** The last device logged with this make and model (one with a real type if there is one), to fill in its type and storage. */
export const findPast = (c: Catalog, make: string, model: string) => {
  const hits = c.past.filter((d) => same(d.make, make) && same(d.model, model));
  return hits.find((d) => d.device_type !== "Other") ?? hits[0];
};
