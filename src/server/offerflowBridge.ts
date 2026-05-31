import { readFile, writeFile } from "node:fs/promises";
import type { IncomingMessage, ServerResponse } from "node:http";
import type { Plugin } from "vite";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";

const localGhlSettingsFile = new URL("../../offerflow-ghl.local", import.meta.url);
const localVaultFile = new URL("../../offerflow-local-vault.json", import.meta.url);
const REQUIRED_SUPABASE_SCHEMA_VERSION = "2026-05-09-cloud-search-performance";
const SUPABASE_PRODUCTION_TABLES = [
  "offerflow_listings",
  "offerflow_buyers",
  "offerflow_offers",
  "offerflow_offer_memory",
  "offerflow_contract_templates",
  "offerflow_email_templates",
  "offerflow_generated_documents",
  "offerflow_send_events",
] as const;

type GhlSettings = {
  apiToken?: string;
  locationId?: string;
  pipelineName?: string;
  stageName?: string;
};

type GhlOfferRequest = {
  settings?: GhlSettings;
  controlledTest?: boolean;
  safetyCheckOnly?: boolean;
  payload?: {
    offergunContactShape?: Record<string, unknown>;
    sender?: {
      name?: string;
      email?: string;
      replyTo?: string;
      phone?: string;
      title?: string;
      brokerage?: string;
      tagline?: string;
    };
    contact?: {
      name?: string;
      email?: string;
      phone?: string;
      company?: string;
    };
    buyer?: {
      id?: string;
      type?: string;
      name?: string;
      signer?: string;
      email?: string;
    };
    property?: {
      id?: string;
      mlsId?: string;
      fullAddress?: string;
      address?: string;
      unit?: string;
      city?: string;
      county?: string;
      state?: string;
      zip?: string;
      apn?: string;
      legalDescription?: string;
      hoaName?: string;
      hoaDetected?: boolean;
      brokerage?: string;
      listPrice?: number;
      arv?: number;
      mao?: number;
      analysisNotes?: string;
      beds?: number;
      baths?: number;
      sqft?: number;
      status?: string;
      dom?: number;
      remarks?: string;
    };
    offer?: {
      id?: string;
      price?: number;
      priceFormatted?: string;
      emd?: number;
      emdFormatted?: string;
      closingDays?: number;
      inspectionDays?: number;
      template?: string;
      templateName?: string;
      notes?: string;
      createdAt?: string;
      expiresAt?: string;
      closingDate?: string;
      inspectionEndDate?: string;
    };
    message?: {
      subject?: string;
      emailBody?: string;
      smsBody?: string;
    };
    contract?: {
      fileName?: string;
      mimeType?: string;
      base64?: string;
    };
  };
};

type GhlOfferPayload = NonNullable<GhlOfferRequest["payload"]>;

type ListingLookupRequest = {
  url?: string;
  query?: string;
};

type GhlTestRequest = {
  settings?: GhlSettings;
};

type GhlDryRunRequest = GhlOfferRequest;

type LocalSettingsRequest = {
  settings?: GhlSettings;
};

type LocalVaultRequest = {
  reason?: string;
  snapshot?: Record<string, unknown>;
};

type SupabaseProductionBridgeRequest = {
  action?: "status" | "sync" | "sync_chunk" | "prune_listings" | "pull" | "search" | "upsert_listing" | "duplicate_check" | "clear_send_locks";
  ownerEmail?: string;
  chunkKey?: string;
  items?: Record<string, unknown>[];
  listingIds?: string[];
  snapshot?: Record<string, unknown>;
  property?: Record<string, unknown>;
  payload?: GhlOfferPayload;
};

async function readJsonBody<T = GhlOfferRequest>(request: import("node:http").IncomingMessage) {
  const chunks: Buffer[] = [];
  let size = 0;
  for await (const chunk of request) {
    const buffer = Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk);
    size += buffer.byteLength;
    if (size > 60 * 1024 * 1024) throw new Error("Request is too large for the OfferFlow bridge.");
    chunks.push(buffer);
  }
  return JSON.parse(Buffer.concat(chunks).toString("utf8")) as T;
}

async function readLocalGhlSettings(): Promise<GhlSettings> {
  try {
    return JSON.parse(await readFile(localGhlSettingsFile, "utf8")) as GhlSettings;
  } catch {
    return {};
  }
}

async function writeLocalGhlSettings(settings: GhlSettings) {
  await writeFile(
    localGhlSettingsFile,
    JSON.stringify(
      {
        apiToken: settings.apiToken?.trim() ?? "",
        locationId: settings.locationId?.trim() ?? "",
        pipelineName: settings.pipelineName?.trim() ?? "",
        stageName: settings.stageName?.trim() ?? "",
      },
      null,
      2,
    ),
  );
}

async function readLocalVaultBackup() {
  try {
    return JSON.parse(await readFile(localVaultFile, "utf8")) as Record<string, unknown>;
  } catch {
    return null;
  }
}

async function writeLocalVaultBackup(snapshot: Record<string, unknown>, reason = "manual") {
  const backedUpAt = new Date().toISOString();
  const wrapped: Record<string, unknown> & { backedUpAt: string; backupReason: string; note: string } = {
    ...snapshot,
    backedUpAt,
    backupReason: reason,
    note: "Shared local OfferFlow backend backup. Private tokens are intentionally excluded.",
  };
  await writeFile(localVaultFile, JSON.stringify(wrapped, null, 2), "utf8");
  return wrapped;
}

function isCloudRuntime() {
  return Boolean(process.env.VERCEL || process.env.AWS_REGION || process.env.NETLIFY || process.env.RENDER);
}

async function resolveGhlSettings(incoming?: GhlSettings) {
  const local = await readLocalGhlSettings();
  const env = {
    apiToken: process.env.OFFERFLOW_GHL_TOKEN?.trim() || process.env.GHL_PRIVATE_TOKEN?.trim() || "",
    locationId: process.env.OFFERFLOW_GHL_LOCATION_ID?.trim() || process.env.GHL_LOCATION_ID?.trim() || "",
    pipelineName: process.env.OFFERFLOW_GHL_PIPELINE?.trim() || process.env.GHL_PIPELINE?.trim() || "",
    stageName: process.env.OFFERFLOW_GHL_STAGE?.trim() || process.env.GHL_STAGE?.trim() || "",
  };
  return {
    apiToken: incoming?.apiToken?.trim() || local.apiToken?.trim() || env.apiToken,
    locationId: incoming?.locationId?.trim() || local.locationId?.trim() || env.locationId,
    pipelineName: incoming?.pipelineName?.trim() || local.pipelineName?.trim() || env.pipelineName,
    stageName: incoming?.stageName?.trim() || local.stageName?.trim() || env.stageName,
  };
}

function splitName(name = "") {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  return {
    firstName: parts[0] ?? "Listing",
    lastName: parts.slice(1).join(" ") || "Agent",
  };
}

async function ghlFetch(path: string, token: string, init: RequestInit = {}) {
  const response = await fetch(`https://services.leadconnectorhq.com${path}`, {
    ...init,
    headers: {
      Authorization: `Bearer ${token}`,
      Version: "2021-07-28",
      Accept: "application/json",
      "Content-Type": "application/json",
      ...(init.headers ?? {}),
    },
  }).catch((error) => {
    throw new Error(`GHL network request failed on ${path}: ${error instanceof Error ? error.message : "fetch failed"}`);
  });
  const data = (await response.json().catch(() => ({}))) as Record<string, unknown>;
  if (!response.ok) {
    const detail = typeof data.message === "string" ? data.message : JSON.stringify(data.message ?? data.error ?? data).slice(0, 700);
    const message = detail ? `GHL request failed on ${path} with ${response.status}: ${detail}` : `GHL request failed on ${path} with ${response.status}`;
    throw new Error(message);
  }
  return data;
}

async function ghlFormFetch(path: string, token: string, form: FormData) {
  const response = await fetch(`https://services.leadconnectorhq.com${path}`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${token}`,
      Version: "2021-07-28",
      Accept: "application/json",
    },
    body: form,
  }).catch((error) => {
    throw new Error(`GHL file upload failed on ${path}: ${error instanceof Error ? error.message : "fetch failed"}`);
  });
  const data = (await response.json().catch(() => ({}))) as Record<string, unknown>;
  if (!response.ok) {
    const detail = typeof data.message === "string" ? data.message : JSON.stringify(data.message ?? data.error ?? data).slice(0, 700);
    const message = detail ? `GHL upload failed on ${path} with ${response.status}: ${detail}` : `GHL upload failed on ${path} with ${response.status}`;
    throw new Error(message);
  }
  return data;
}

function findPipeline(data: Record<string, unknown>, pipelineName: string, stageName: string) {
  const pipelines = Array.isArray(data.pipelines) ? data.pipelines : [];
  const pipeline = pipelines.find((item) => {
    const row = item as { name?: string };
    return row.name?.trim().toLowerCase() === pipelineName.trim().toLowerCase();
  }) as { id?: string; name?: string; stages?: Array<{ id?: string; name?: string }> } | undefined;
  const stage = pipeline?.stages?.find((item) => item.name?.trim().toLowerCase() === stageName.trim().toLowerCase());
  if (!pipeline?.id) throw new Error(`Could not find GHL pipeline "${pipelineName}".`);
  if (!stage?.id) throw new Error(`Could not find GHL stage "${stageName}" in pipeline "${pipeline.name ?? pipelineName}".`);
  return { pipeline, stage };
}

function asRecord(value: unknown) {
  return value && typeof value === "object" ? (value as Record<string, unknown>) : {};
}

function pickId(data: unknown, keys: string[]) {
  const row = asRecord(data);
  for (const key of keys) {
    const candidate = asRecord(row[key]);
    if (typeof candidate.id === "string") return candidate.id;
  }
  return typeof row.id === "string" ? row.id : "";
}

function pickString(data: unknown, keys: string[]) {
  const row = asRecord(data);
  for (const key of keys) {
    if (typeof row[key] === "string") return row[key] as string;
  }
  return "";
}

function normalizeFieldName(name: string) {
  return name.toLowerCase().replace(/[^a-z0-9]+/g, "_").replace(/^_+|_+$/g, "");
}

function offergunFieldEntries(shape: Record<string, unknown>) {
  return [
    ["offer_pipeline_listing_agent_firm", shape.listing_agent_firm],
    ["offer_pipeline_listing_agent_phone", shape.listing_agent_phone],
    ["offer_pipeline_county", shape.county],
    ["offer_pipeline_template_name", shape.template_name],
    ["offer_pipeline_mls_id", shape.mls_id],
    ["offer_pipeline_listing_agent_name", shape.listing_agent_name],
    ["offer_pipeline_list_price", shape.list_price],
    ["offer_pipeline_buyer_name", shape.buyer_name],
    ["offer_pipeline_list_price_formatted", shape.list_price_formatted],
    ["offer_pipeline_listing_agent_email", shape.listing_agent_email],
    ["offer_pipeline_zip", shape.zip],
    ["offer_pipeline_unit", shape.unit],
    ["offer_pipeline_state", shape.state],
    ["offer_pipeline_address", shape.address],
    ["offer_pipeline_full_address", shape.full_address],
    ["offer_pipeline_city", shape.city],
    ["offer_pipeline_offer_price_formatted", shape.offer_price_formatted],
    ["offer_pipeline_offer_price", shape.offer_price],
  ] as const;
}

function compactFieldEntries(entries: Array<readonly [string, unknown]>) {
  return entries.filter(([, value]) => value !== undefined && value !== null && String(value).trim() !== "");
}

function offerAdditionalTermsSummary(payload?: GhlOfferPayload) {
  const emd = money(payload?.offer?.emdFormatted || payload?.offer?.emd, "$1,000");
  const inspectionDays = payload?.offer?.inspectionDays ?? "";
  return [
    "Buyer waives appraisal contingency.",
    `Earnest Money Timing: Buyer's Initial Deposit of ${emd} is due within three (3) business days after the inspection period expires${inspectionDays ? ` (${inspectionDays} days)` : ""}, unless Buyer timely terminates during inspection.`,
  ].join("\n");
}

function opportunityDetailFieldEntries(payload?: GhlOfferPayload) {
  const property = payload?.property;
  const offer = payload?.offer;
  const contact = payload?.contact;
  const message = payload?.message;
  const shape = payload?.offergunContactShape ?? {};
  return compactFieldEntries([
    ["property_address", propertyAddress(payload) || shape.full_address],
    ["property_street_address", property?.address ?? shape.address],
    ["property_city", property?.city ?? shape.city],
    ["property_state", property?.state ?? shape.state],
    ["property_zip", property?.zip ?? shape.zip],
    ["property_county", property?.county ?? shape.county],
    ["apn_folio", property?.apn],
    ["legal_description", property?.legalDescription],
    ["listing_status", property?.status],
    ["days_on_market", property?.dom],
    ["hoa_status", property?.hoaDetected ? "HOA detected" : "No HOA detected"],
    ["hoa_name", property?.hoaName],
    ["listing_agent", contact?.name ?? shape.listing_agent_name],
    ["listing_agent_email", contact?.email ?? shape.listing_agent_email],
    ["listing_agent_phone", contact?.phone ?? shape.listing_agent_phone],
    ["listing_brokerage", contact?.company ?? property?.brokerage ?? shape.listing_agent_firm],
    ["offer_price", offer?.price ?? shape.offer_price],
    ["list_price", property?.listPrice ?? shape.list_price],
    ["arv", property?.arv],
    ["mao", property?.mao],
    ["analysis_notes", property?.analysisNotes],
    ["earnest_deposit", offer?.emd ?? shape.emd],
    ["offer_expiration_date", offer?.expiresAt ?? shape.offer_expires_at],
    ["close_of_escrow", offer?.closingDate ?? shape.closing_date],
    ["inspection_period_end_date", offer?.inspectionEndDate ?? shape.inspection_period_end_date],
    ["inspection_days", offer?.inspectionDays ?? shape.inspection_days],
    ["closing_days", offer?.closingDays ?? shape.closing_days],
    ["bedrooms", property?.beds],
    ["bathrooms", property?.baths],
    ["square_footage", property?.sqft],
    ["buyer_name", payload?.buyer?.name ?? shape.buyer_name],
    ["email_subject", message?.subject ?? shape.email_subject],
    ["additional_terms", offerAdditionalTermsSummary(payload)],
  ]);
}

function opportunityFieldEntries(payload?: GhlOfferPayload) {
  return [
    ...offergunFieldEntries(payload?.offergunContactShape ?? {}),
    ...opportunityDetailFieldEntries(payload),
  ];
}

function requestedOpportunityFields(payload?: GhlOfferPayload) {
  return compactFieldEntries(opportunityFieldEntries(payload)).map(([name, value]) => ({ key: normalizeFieldName(name), name, value }));
}

function coerceGhlCustomFieldValue(value: unknown, field: { dataType?: string }) {
  const type = String(field.dataType ?? "").toUpperCase();
  if (type === "NUMERICAL" || type === "MONETORY") {
    const numberValue = typeof value === "number" ? value : Number(String(value ?? "").replace(/[$,]/g, ""));
    return Number.isFinite(numberValue) ? numberValue : 0;
  }
  return value == null ? "" : String(value);
}

async function matchingCustomFields(locationId: string, token: string, payload?: GhlOfferPayload) {
  const data = await ghlFetch(`/locations/${encodeURIComponent(locationId)}/customFields?model=opportunity`, token);
  const fields = Array.isArray(data.customFields) ? data.customFields : [];
  const requested = requestedOpportunityFields(payload);
  const matched = requested
    .map(({ key, value }) => {
      const field = fields.find((item) => {
        const row = item as { id?: string; name?: string; fieldKey?: string; dataType?: string };
        const fieldKey = normalizeFieldName(row.fieldKey ?? "");
        return row.id && (normalizeFieldName(row.name ?? "") === key || fieldKey === `opportunity_${key}` || fieldKey.endsWith(`_${key}`));
      }) as { id?: string; dataType?: string } | undefined;
      if (!field?.id) return undefined;
      const coerced = coerceGhlCustomFieldValue(value, field);
      return { id: field.id, field_value: coerced, fieldValue: coerced, key };
    })
    .filter((field): field is { id: string; field_value: string | number; fieldValue: string | number; key: string } => Boolean(field));
  return {
    customFields: matched.map((field) => ({ id: field.id, field_value: field.field_value, fieldValue: field.field_value })),
    matchedFields: matched,
    matchedKeys: matched.map((field) => field.key),
    requestedKeys: requested.map((field) => field.key),
    missingKeys: requested.map((field) => field.key).filter((key) => !matched.some((field) => field.key === key)),
  };
}

async function ensureOpportunityCustomFields(locationId: string, token: string, payload?: GhlOfferPayload) {
  const firstPass = await matchingCustomFields(locationId, token, payload);
  if (!firstPass.missingKeys.length) return { ...firstPass, createdFieldKeys: [] as string[], failedFieldKeys: [] as string[] };

  const requested = requestedOpportunityFields(payload);
  const requestedByKey = new Map(requested.map((field) => [field.key, field]));
  const createdFieldKeys: string[] = [];
  const failedFieldKeys: string[] = [];

  for (const key of firstPass.missingKeys) {
    const field = requestedByKey.get(key);
    if (!field) continue;
    try {
      await ghlFetch(`/locations/${encodeURIComponent(locationId)}/customFields`, token, {
        method: "POST",
        body: JSON.stringify({
          name: field.name,
          dataType: "TEXT",
          model: "opportunity",
          placeholder: field.name.replace(/_/g, " "),
        }),
      });
      createdFieldKeys.push(key);
    } catch {
      failedFieldKeys.push(key);
    }
  }

  const secondPass = await matchingCustomFields(locationId, token, payload);
  return { ...secondPass, createdFieldKeys, failedFieldKeys };
}

function plainTextToHtml(text = "") {
  const escaped = escapeHtml(text);
  return escaped
    .split(/\n{2,}/)
    .map((paragraph) => `<p>${paragraph.replace(/\n/g, "<br>")}</p>`)
    .join("");
}

function escapeHtml(text = "") {
  return text
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;");
}

function money(value: unknown, fallback = "") {
  if (typeof value === "string" && value.trim()) return value;
  if (typeof value === "number" && Number.isFinite(value)) {
    return new Intl.NumberFormat("en-US", { style: "currency", currency: "USD", maximumFractionDigits: 0 }).format(value);
  }
  return fallback;
}

const STREET_SUFFIX_CANONICAL: Record<string, string> = {
  alley: "alley",
  aly: "alley",
  avenue: "avenue",
  ave: "avenue",
  boulevard: "boulevard",
  blvd: "boulevard",
  circle: "circle",
  cir: "circle",
  court: "court",
  ct: "court",
  drive: "drive",
  dr: "drive",
  highway: "highway",
  hwy: "highway",
  lane: "lane",
  ln: "lane",
  parkway: "parkway",
  pkwy: "parkway",
  place: "place",
  pl: "place",
  road: "road",
  rd: "road",
  street: "street",
  st: "street",
  terrace: "terrace",
  ter: "terrace",
  trail: "trail",
  trl: "trail",
  way: "way",
};

function cleanBridgeAddressText(value: unknown) {
  const tokens = String(value ?? "")
    .replace(/\u00a0/g, " ")
    .replace(/\s+/g, " ")
    .replace(/\s+,/g, ",")
    .replace(/,+/g, ",")
    .replace(/[,\s;:]+$/g, "")
    .trim()
    .split(" ");
  const cleaned: string[] = [];
  for (const token of tokens) {
    const plain = token.toLowerCase().replace(/[^a-z]/g, "");
    const previousPlain = (cleaned[cleaned.length - 1] ?? "").toLowerCase().replace(/[^a-z]/g, "");
    if (STREET_SUFFIX_CANONICAL[plain] && STREET_SUFFIX_CANONICAL[plain] === STREET_SUFFIX_CANONICAL[previousPlain]) continue;
    cleaned.push(token);
  }
  return cleaned.join(" ").trim();
}

function propertyAddress(payload?: GhlOfferPayload) {
  const property = payload?.property;
  const shape = payload?.offergunContactShape ?? {};
  const fullAddress = cleanBridgeAddressText(property?.fullAddress ?? shape.full_address);
  if (fullAddress) return fullAddress;
  return [property?.address ?? shape.address, property?.unit ?? shape.unit, property?.city ?? shape.city, property?.state ?? shape.state, property?.zip ?? shape.zip]
    .map(cleanBridgeAddressText)
    .filter(Boolean)
    .join(", ");
}

function ghlOfferSubject(payload?: GhlOfferPayload) {
  const subject = payload?.message?.subject?.trim();
  if (subject) return subject.replace(/[,\s;:]+$/g, "").trim();
  const address = cleanBridgeAddressText(payload?.property?.address) || propertyAddress(payload) || "your listing";
  return `Offer for ${address}`;
}

function senderInitials(name = "") {
  return (
    name
      .split(/\s+/)
      .filter(Boolean)
      .map((part) => part[0]?.toUpperCase())
      .join("")
      .slice(0, 2) || "SV"
  );
}

function stripPlainSignature(text: string, payload?: GhlOfferPayload) {
  const senderName = payload?.sender?.name?.trim() || "Offer Sender";
  const markers = [`\n\n${senderInitials(senderName)}\n`, `\n\n${senderName}\n`, "\n\nCONFIDENTIALITY NOTICE:"];
  const markerIndexes = markers.map((marker) => text.indexOf(marker)).filter((index) => index >= 0);
  if (!markerIndexes.length) return text.trim();
  return text.slice(0, Math.min(...markerIndexes)).trim();
}

function sabrinaSignatureHtml(payload?: GhlOfferPayload) {
  const name = payload?.sender?.name?.trim() || "Offer Sender";
  const email = payload?.sender?.email?.trim() || "sender@example.com";
  const phone = payload?.sender?.phone?.trim() || "(555) 010-0000";
  const title = payload?.sender?.title?.trim() || "LICENSED REAL ESTATE AGENT";
  const brokerage = payload?.sender?.brokerage?.trim() || "PRESTIGE GLOBAL REALTY";
  const tagline = (payload?.sender?.tagline?.trim() || "\"Your trusted partner in South Florida real estate.\"").replace(/^"+|"+$/g, "");
  const initials = senderInitials(name);
  return `
<table role="presentation" cellpadding="0" cellspacing="0" style="width:370px;max-width:100%;border-collapse:collapse;font-family:Arial,Helvetica,sans-serif;margin-top:12px;color:#f5f5f5;">
  <tr><td colspan="2" style="height:2px;background:#d8b326;line-height:2px;font-size:0;">&nbsp;</td></tr>
  <tr>
    <td style="width:52px;background:#0c0c0c;padding:5px 7px 5px 0;vertical-align:top;">
      <div style="width:43px;height:43px;border-radius:50%;background:#d6b334;color:#101010;text-align:center;line-height:43px;font-family:Georgia,serif;font-size:15px;font-weight:700;">${escapeHtml(initials)}</div>
    </td>
    <td style="background:#0c0c0c;padding:4px 6px 4px 5px;vertical-align:top;">
      <div style="font-family:Georgia,serif;font-size:15px;line-height:16px;font-weight:700;color:#ffffff;">${escapeHtml(name)}</div>
      <div style="font-size:8px;letter-spacing:2.6px;font-weight:700;color:#d8b326;margin-top:4px;">${escapeHtml(title)}</div>
      <div style="font-size:9.5px;letter-spacing:.6px;color:#b8b8b8;margin-top:5px;">${escapeHtml(brokerage)}</div>
      <table role="presentation" cellpadding="0" cellspacing="0" style="width:100%;border-collapse:collapse;margin-top:6px;font-size:8.5px;color:#d7d7d7;">
        <tr>
          <td style="width:50%;white-space:nowrap;"><strong style="color:#d8b326;">M</strong>&nbsp; ${escapeHtml(phone)}</td>
          <td style="white-space:nowrap;"><strong style="color:#d8b326;">E</strong>&nbsp; ${escapeHtml(email)}</td>
        </tr>
      </table>
    </td>
  </tr>
  <tr><td colspan="2" style="background:#d8b326;color:#101010;font-family:Georgia,serif;font-size:9.5px;font-style:italic;font-weight:700;padding:1px 2px;">"${escapeHtml(tagline)}"</td></tr>
  <tr><td colspan="2" style="background:#eeeeee;color:#b6b6b6;font-size:6px;line-height:7px;padding:1px 2px;">CONFIDENTIALITY NOTICE: This email and any attachments are for the exclusive and confidential use of the intended recipient. If you are not the intended recipient, please do not read, distribute, or take action in reliance upon this message.</td></tr>
</table>`;
}

function ghlOfferEmailHtml(payload?: GhlOfferPayload) {
  const text = ghlOfferEmailText(payload);
  const bodyWithoutSignature = stripPlainSignature(text, payload);
  return `${plainTextToHtml(bodyWithoutSignature)}${sabrinaSignatureHtml(payload)}`;
}

function ghlOfferEmailText(payload?: GhlOfferPayload) {
  const existing = payload?.message?.emailBody?.trim();
  if (existing) return existing;
  const contactName = payload?.contact?.name?.trim() || "there";
  const address = propertyAddress(payload) || payload?.property?.address || "the property";
  const senderName = payload?.sender?.name?.trim() || "Sender";
  return [
    `Hi ${contactName},`,
    "",
    `Attached is my client's offer for ${address}. I know this offer is pretty far from list price and we don't want to waste anyone's time. I completely understand if it's not something your seller is open to. I have done many transactions with this investor and they are extremely easy to work with. We'd love to work together and see if we can find a solution that works for everyone.`,
    "",
    "If you have any questions, please don't hesitate to reach out.",
    "",
    "Thank you!",
    "",
    senderName,
  ].join("\n");
}

function ghlOpportunityName(payload?: GhlOfferPayload) {
  const property = payload?.property;
  return propertyAddress(payload) || property?.address || "MLS offer";
}

function offerNoteBody(payload?: GhlOfferPayload) {
  const property = payload?.property;
  const offer = payload?.offer;
  const contact = payload?.contact;
  const shape = payload?.offergunContactShape ?? {};
  return [
    "OfferFlow offer sent",
    "",
    `Property: ${property?.fullAddress || property?.address || ""}`,
    `MLS ID: ${property?.mlsId || ""}`,
    `Listing agent: ${contact?.name || ""}`,
    `Agent email: ${contact?.email || ""}`,
    `Agent phone: ${contact?.phone || ""}`,
    `Brokerage: ${contact?.company || ""}`,
    `List price: ${shape.list_price_formatted || shape.list_price || property?.listPrice || ""}`,
    `Offer price: ${shape.offer_price_formatted || shape.offer_price || money(offer?.priceFormatted || offer?.price)}`,
    `EMD: ${shape.emd_formatted || shape.emd || money(offer?.emdFormatted || offer?.emd)}`,
    `Inspection: ${offer?.inspectionDays || shape.inspection_days || ""} days`,
    `Closing: ${offer?.closingDays || shape.closing_days || ""} days`,
    `Expiration: ${offer?.expiresAt || shape.offer_expires_at || ""}`,
    `Closing date: ${offer?.closingDate || shape.closing_date || ""}`,
    `Inspection end date: ${offer?.inspectionEndDate || shape.inspection_period_end_date || ""}`,
    `Subject: ${ghlOfferSubject(payload)}`,
    `Template: ${offer?.templateName || offer?.template || ""}`,
    `Offer ID: ${offer?.id || ""}`,
    `Created: ${offer?.createdAt || shape.created_at || ""}`,
    "",
    "Opportunity details populated",
    `Property Address: ${propertyAddress(payload) || ""}`,
    `Offer Price: ${money(offer?.priceFormatted || offer?.price)}`,
    `List Price: ${money(shape.list_price_formatted || shape.list_price || property?.listPrice)}`,
    `Earnest Deposit: ${money(offer?.emdFormatted || offer?.emd)}`,
    `Close of Escrow: ${offer?.closingDate || ""}`,
    `Inspection Period End Date: ${offer?.inspectionEndDate || ""}`,
  ].join("\n");
}

function collectUrls(value: unknown, urls: string[] = []) {
  if (typeof value === "string" && /^https?:\/\//i.test(value)) urls.push(value);
  if (Array.isArray(value)) value.forEach((item) => collectUrls(item, urls));
  if (value && typeof value === "object") Object.values(value).forEach((item) => collectUrls(item, urls));
  return [...new Set(urls)];
}

function stripHtml(value = "") {
  return value
    .replace(/<script[\s\S]*?<\/script>/gi, " ")
    .replace(/<style[\s\S]*?<\/style>/gi, " ")
    .replace(/<[^>]+>/g, " ")
    .replace(/&nbsp;/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/\s+/g, " ")
    .trim();
}

function decodeHtml(value = "") {
  return value
    .replace(/&amp;/g, "&")
    .replace(/&quot;/g, "\"")
    .replace(/&#39;/g, "'")
    .replace(/&#x27;/g, "'")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&nbsp;/g, " ");
}

function textBetween(html: string, regex: RegExp) {
  return html.match(regex)?.[1]?.trim() ?? "";
}

function numberFromListingText(value = "") {
  return Number(value.replaceAll(",", "").match(/-?\d+(?:\.\d+)?/)?.[0] ?? "") || 0;
}

function normalizeLookup(value = "") {
  return value.toLowerCase().replace(/[^a-z0-9]+/g, " ").trim().replace(/\s+/g, " ");
}

function safePostgrestLikeTerm(value = "") {
  return value.replace(/[%,()]/g, " ").trim().replace(/\s+/g, " ");
}

function streetSignature(value = "") {
  const normalized = normalizeLookup(value);
  const houseNumber = normalized.match(/\b\d{2,6}\b/)?.[0] ?? "";
  const afterHouse = houseNumber ? normalized.slice(normalized.indexOf(houseNumber) + houseNumber.length) : normalized;
  const direction = afterHouse.match(/\b(?:nw|ne|sw|se|north|south|east|west|n|s|e|w)\b/)?.[0] ?? "";
  const streetNumber = afterHouse.match(/\b(\d+)(?:st|nd|rd|th)?\b/)?.[1] ?? "";
  const streetType = afterHouse.match(/\b(street|st|avenue|ave|road|rd|drive|dr|court|ct|place|pl|lane|ln|path|terrace|ter|boulevard|blvd)\b/)?.[1] ?? "";
  return { normalized, houseNumber, direction, streetNumber, streetType };
}

function listingMatchesQuery(query: string, address: string) {
  const querySig = streetSignature(query);
  const addressSig = streetSignature(address);
  if (!querySig.houseNumber || !addressSig.houseNumber) return true;
  if (querySig.houseNumber !== addressSig.houseNumber) return false;
  if (querySig.streetNumber && addressSig.streetNumber && querySig.streetNumber !== addressSig.streetNumber) return false;
  if (querySig.direction && addressSig.direction && querySig.direction[0] !== addressSig.direction[0]) return false;
  if (querySig.streetType && addressSig.streetType && querySig.streetType[0] !== addressSig.streetType[0]) return false;
  return true;
}

function numericPayloadValue(...values: unknown[]) {
  for (const value of values) {
    const parsed = typeof value === "number" ? value : Number(String(value ?? "").replace(/[$,\s]/g, ""));
    if (Number.isFinite(parsed) && parsed > 0) return parsed;
  }
  return 0;
}

function controlledTestRequest(body: GhlOfferRequest) {
  const subject = body.payload?.message?.subject ?? "";
  const emailBody = body.payload?.message?.emailBody ?? "";
  return Boolean(
    body.controlledTest ||
    body.payload?.contact?.name === "OfferFlow Safe Test" ||
    /^\[TEST\]/i.test(subject) ||
    /^CONTROLLED TEST/i.test(emailBody),
  );
}

function assertOfferBelowList(payload?: GhlOfferPayload) {
  const shape = payload?.offergunContactShape ?? {};
  const listPrice = numericPayloadValue(payload?.property?.listPrice, shape.list_price);
  const offerPrice = numericPayloadValue(payload?.offer?.price, shape.offer_price);
  if (listPrice > 0 && offerPrice >= listPrice) {
    throw new Error(`Offer blocked: ${money(offerPrice)} is at or above the ${money(listPrice)} list price. Maintainer rule is no offers at 100% of asking or higher.`);
  }
}

function opportunitySearchTerms(payload?: GhlOfferPayload) {
  const property = payload?.property;
  const address = propertyAddress(payload);
  const addressSig = streetSignature(address || textValue(property?.address));
  const addressVariants = [
    address,
    [addressSig.houseNumber, addressSig.direction, addressSig.streetNumber, addressSig.streetType].filter(Boolean).join(" "),
    [addressSig.houseNumber, addressSig.direction, addressSig.streetNumber].filter(Boolean).join(" "),
  ];
  const terms = [
    ...addressVariants,
    [property?.address, property?.city, property?.state, property?.zip].filter(Boolean).join(" "),
    property?.address,
    property?.mlsId,
    property?.apn,
  ];
  return [...new Set(terms.map((term) => cleanBridgeAddressText(term)).filter((term) => term.length >= 5))].slice(0, 8);
}

function opportunityText(opportunity: Record<string, unknown>) {
  const contact = asRecord(opportunity.contact);
  const customFields = asArray(opportunity.customFields)
    .flatMap((field) => [field.fieldValueString, field.fieldValue, field.value, field.name])
    .map(textValue)
    .filter(Boolean);
  return [
    opportunity.name,
    opportunity.id,
    opportunity.status,
    contact.name,
    contact.email,
    contact.phone,
    ...customFields,
  ].map(textValue).filter(Boolean).join(" ");
}

function addressSignatureMatches(query: string, candidate: string) {
  const querySig = streetSignature(query);
  const candidateSig = streetSignature(candidate);
  if (!querySig.houseNumber || !candidateSig.houseNumber) return false;
  if (querySig.houseNumber !== candidateSig.houseNumber) return false;
  if (querySig.streetNumber && candidateSig.streetNumber && querySig.streetNumber !== candidateSig.streetNumber) return false;
  if (querySig.direction && candidateSig.direction && directionKey(querySig.direction) !== directionKey(candidateSig.direction)) return false;
  if (querySig.streetType && candidateSig.streetType && querySig.streetType[0] !== candidateSig.streetType[0]) return false;
  return true;
}

function directionKey(direction: string) {
  const normalized = normalizeLookup(direction);
  if (["north", "n"].includes(normalized)) return "n";
  if (["south", "s"].includes(normalized)) return "s";
  if (["east", "e"].includes(normalized)) return "e";
  if (["west", "w"].includes(normalized)) return "w";
  return normalized;
}

function opportunityMatchesPayload(payload: GhlOfferPayload | undefined, opportunity: Record<string, unknown>) {
  const text = opportunityText(opportunity);
  const normalizedText = normalizeLookup(text);
  const address = propertyAddress(payload);
  const mlsKey = normalizeLookup(textValue(payload?.property?.mlsId ?? payload?.offergunContactShape?.mls_id));
  const apnKey = normalizeLookup(textValue(payload?.property?.apn ?? payload?.offergunContactShape?.apn_folio));
  return Boolean(
    (address && addressSignatureMatches(address, text)) ||
    (mlsKey && normalizedText.includes(mlsKey)) ||
    (apnKey && normalizedText.includes(apnKey)),
  );
}

type SupabaseOfferMemoryRow = {
  id?: string;
  mls_id?: string;
  address_key?: string;
  mls_key?: string;
  apn_key?: string;
  full_address?: string;
  agent_email?: string;
  channel?: string;
  sent_at?: string;
  data?: unknown;
};

type SupabaseDuplicateSafetyContext = {
  client: SupabaseClient;
  userId: string;
};

const DUPLICATE_SAFETY_CHANNELS = ["gmail", "gohighlevel", "gohighlevel-lock", "gmail-lock", "send-lock"];

function supabaseDuplicateSafetyConfigured() {
  const config = supabaseAdminConfig();
  return Boolean(config.url && config.serviceRoleKey && (config.ownerUserId || config.ownerEmail));
}

async function supabaseDuplicateSafetyContext() {
  if (!supabaseDuplicateSafetyConfigured()) return undefined;
  const { client } = createSupabaseAdminClient();
  const userId = await ensureSupabaseOwnerUserId(client);
  return { client, userId };
}

function payloadMemoryKeys(payload?: GhlOfferPayload) {
  const property = payload?.property;
  const shape = payload?.offergunContactShape ?? {};
  const address = propertyAddress(payload);
  return {
    address,
    addressKey: normalizeLookup(address),
    mlsKey: normalizeLookup(textValue(property?.mlsId ?? shape.mls_id)),
    apnKey: normalizeLookup(textValue(property?.apn ?? shape.apn_folio)),
    cityKey: normalizeLookup(textValue(property?.city ?? shape.city)),
    zipKey: normalizeLookup(textValue(property?.zip ?? shape.zip)),
  };
}

function memoryRowData(row: SupabaseOfferMemoryRow) {
  return asRecord(row.data);
}

function memoryRowValue(row: SupabaseOfferMemoryRow, column: keyof SupabaseOfferMemoryRow, dataKey: string) {
  return textValue(row[column] ?? memoryRowData(row)[dataKey]);
}

function memoryRowChannel(row: SupabaseOfferMemoryRow) {
  return memoryRowValue(row, "channel", "channel");
}

function memoryRowIsLock(row: SupabaseOfferMemoryRow) {
  return /(?:^|-)lock$/.test(memoryRowChannel(row));
}

function memoryAddressLocationMatches(candidate: string, keys: ReturnType<typeof payloadMemoryKeys>) {
  const normalizedCandidate = normalizeLookup(candidate);
  if (!normalizedCandidate) return false;
  if (keys.zipKey && /\b\d{5}\b/.test(normalizedCandidate) && !normalizedCandidate.includes(keys.zipKey)) return false;
  if (keys.cityKey && normalizedCandidate.includes(" fl ") && !normalizedCandidate.includes(keys.cityKey)) return false;
  return true;
}

function memoryRowMatchesPayload(row: SupabaseOfferMemoryRow, payload?: GhlOfferPayload) {
  const keys = payloadMemoryKeys(payload);
  const rowMlsKey = normalizeLookup(memoryRowValue(row, "mls_key", "mlsKey") || memoryRowValue(row, "mls_id", "mlsId"));
  const rowApnKey = normalizeLookup(memoryRowValue(row, "apn_key", "apnKey"));
  if (keys.mlsKey && rowMlsKey && keys.mlsKey === rowMlsKey) return true;
  if (keys.apnKey && rowApnKey && keys.apnKey === rowApnKey) return true;

  const addressCandidates = [
    memoryRowValue(row, "full_address", "fullAddress"),
    memoryRowValue(row, "address_key", "addressKey"),
  ].filter(Boolean);
  return Boolean(
    keys.address &&
    addressCandidates.some((candidate) => addressSignatureMatches(keys.address, candidate) && memoryAddressLocationMatches(candidate, keys)),
  );
}

async function findExistingSupabaseOfferMemoryMatchesForPayload(payload?: GhlOfferPayload, context?: SupabaseDuplicateSafetyContext) {
  const safetyContext = context ?? await supabaseDuplicateSafetyContext();
  if (!safetyContext) return [];
  const { client, userId } = safetyContext;
  const rows = await selectAllSupabaseRows<Record<string, unknown>>(
    client,
    "offerflow_offer_memory",
    "id,mls_id,address_key,mls_key,apn_key,full_address,agent_email,channel,sent_at,data,updated_at",
    userId,
  );
  return (rows as SupabaseOfferMemoryRow[])
    .filter((row) => DUPLICATE_SAFETY_CHANNELS.includes(memoryRowChannel(row)))
    .filter((row) => memoryRowMatchesPayload(row, payload))
    .sort((a, b) => memoryRowValue(b, "sent_at", "sentAt").localeCompare(memoryRowValue(a, "sent_at", "sentAt")));
}

async function findExistingSupabaseOfferMemoryForPayload(payload?: GhlOfferPayload, context?: SupabaseDuplicateSafetyContext) {
  return (await findExistingSupabaseOfferMemoryMatchesForPayload(payload, context))[0];
}

function summarizeSupabaseOfferMemory(row: SupabaseOfferMemoryRow) {
  const data = memoryRowData(row);
  return {
    id: memoryRowValue(row, "id", "id"),
    channel: memoryRowChannel(row),
    sentAt: memoryRowValue(row, "sent_at", "sentAt"),
    fullAddress: memoryRowValue(row, "full_address", "fullAddress") || memoryRowValue(row, "address_key", "addressKey"),
    mlsId: memoryRowValue(row, "mls_id", "mlsId"),
    mlsKey: memoryRowValue(row, "mls_key", "mlsKey"),
    apnKey: memoryRowValue(row, "apn_key", "apnKey"),
    agentEmail: memoryRowValue(row, "agent_email", "agentEmail"),
    offerPrice: numberValue(data.offerPrice ?? data.offer_price),
    lock: memoryRowIsLock(row),
  };
}

function duplicateSupabaseBlockMessage(existing: SupabaseOfferMemoryRow) {
  const sentAt = memoryRowValue(existing, "sent_at", "sentAt");
  const fullAddress = memoryRowValue(existing, "full_address", "fullAddress") || memoryRowValue(existing, "address_key", "addressKey");
  const channel = memoryRowChannel(existing) || "live";
  const startedOrSent = sentAt ? `${memoryRowIsLock(existing) ? "Started" : "Sent"} ${new Date(sentAt).toLocaleString()}.` : "";
  return [
    memoryRowIsLock(existing)
      ? `Duplicate offer blocked: OfferFlow already has a live send lock for ${fullAddress || "this property"}.`
      : `Duplicate offer blocked: Supabase already remembers a prior ${channel} send for ${fullAddress || "this property"}.`,
    startedOrSent,
    memoryRowIsLock(existing)
      ? "Review GHL/OfferFlow before clearing the lock; this prevents retries from accidentally sending twice."
      : "Do not resend unless the maintainer manually clears the prior GHL opportunity/memory first.",
  ].filter(Boolean).join(" ");
}

async function assertNoExistingSupabaseOfferMemory(body: GhlOfferRequest, context?: SupabaseDuplicateSafetyContext) {
  if (controlledTestRequest(body)) return;
  const existing = await findExistingSupabaseOfferMemoryForPayload(body.payload, context);
  if (!existing) return;
  throw new Error(duplicateSupabaseBlockMessage(existing));
}

function shortStableHash(value: string) {
  let hash = 2166136261;
  for (let index = 0; index < value.length; index += 1) {
    hash ^= value.charCodeAt(index);
    hash = Math.imul(hash, 16777619);
  }
  return (hash >>> 0).toString(36);
}

function safeDuplicateLockIdPart(value: string) {
  const normalized = normalizeLookup(value);
  const slug = normalized.replace(/\s+/g, "-").slice(0, 90) || "unknown";
  return `${slug}-${shortStableHash(normalized)}`;
}

function duplicateLockRowsForPayload(payload: GhlOfferPayload | undefined, userId: string, channel: "gmail" | "gohighlevel") {
  const keys = payloadMemoryKeys(payload);
  const now = new Date().toISOString();
  const property = payload?.property;
  const contact = payload?.contact;
  const offer = payload?.offer;
  const lockTargets = [
    ["address", keys.addressKey],
    ["mls", keys.mlsKey],
    ["apn", keys.apnKey],
  ].filter((target): target is [string, string] => Boolean(target[1]));
  return lockTargets.map(([lockType, lockKey]) => {
    const id = `offer-lock:${lockType}:${safeDuplicateLockIdPart(lockKey)}`;
    const data = {
      id,
      offerId: textValue(offer?.id),
      propertyId: textValue(property?.id),
      mlsId: textValue(property?.mlsId ?? payload?.offergunContactShape?.mls_id),
      addressKey: keys.addressKey,
      mlsKey: keys.mlsKey,
      apnKey: keys.apnKey,
      fullAddress: keys.address,
      agentName: textValue(contact?.name),
      agentEmail: textValue(contact?.email),
      buyerName: textValue(payload?.buyer?.name),
      offerPrice: numberValue(offer?.price),
      channel: `${channel}-lock`,
      lockType,
      lockKey,
      sentAt: now,
      note: "Production duplicate safety lock created before a live send.",
    };
    return {
      user_id: userId,
      id,
      offer_id: data.offerId,
      property_id: data.propertyId,
      mls_id: data.mlsId,
      address_key: data.addressKey,
      mls_key: data.mlsKey,
      apn_key: data.apnKey,
      full_address: data.fullAddress,
      agent_email: data.agentEmail,
      channel: data.channel,
      sent_at: now,
      data,
      updated_at: now,
    };
  });
}

async function acquireSupabaseDuplicateSendLocks(body: GhlOfferRequest, context: SupabaseDuplicateSafetyContext | undefined, channel: "gmail" | "gohighlevel") {
  if (controlledTestRequest(body) || !context) return [];
  const rows = duplicateLockRowsForPayload(body.payload, context.userId, channel);
  if (!rows.length) return [];
  const result = await context.client.from("offerflow_offer_memory").insert(rows);
  if (!result.error) return rows;
  const message = textValue(result.error.message);
  if (/duplicate key|already exists|23505/i.test(message) || textValue(asRecord(result.error).code) === "23505") {
    throw new Error("Duplicate offer blocked: a live send lock already exists for this address, MLS ID, or APN. Review GHL/OfferFlow before trying again.");
  }
  throw result.error;
}

function serverOfferMemoryRowForPayload(payload: GhlOfferPayload | undefined, userId: string, receipt: Record<string, unknown>) {
  const keys = payloadMemoryKeys(payload);
  const now = new Date().toISOString();
  const property = payload?.property;
  const contact = payload?.contact;
  const buyer = payload?.buyer;
  const offer = payload?.offer;
  const offerId = textValue(offer?.id) || `server-ghl-${shortStableHash(`${keys.addressKey}:${keys.mlsKey}:${keys.apnKey}:${now}`)}`;
  const id = `${offerId}-gohighlevel`;
  const data = {
    id,
    offerId,
    propertyId: textValue(property?.id),
    mlsId: textValue(property?.mlsId ?? payload?.offergunContactShape?.mls_id),
    addressKey: keys.addressKey,
    mlsKey: keys.mlsKey,
    apnKey: keys.apnKey,
    fullAddress: keys.address,
    agentName: textValue(contact?.name),
    agentEmail: textValue(contact?.email),
    buyerName: textValue(buyer?.name),
    offerPrice: numberValue(offer?.price),
    channel: "gohighlevel",
    templateName: textValue(offer?.templateName ?? offer?.template),
    sentAt: now,
    serverRecorded: true,
    ghlContactId: textValue(receipt.contactId),
    ghlOpportunityId: textValue(receipt.opportunityId),
    ghlConversationId: textValue(receipt.conversationId),
    ghlMessageId: textValue(receipt.messageId),
  };
  return {
    user_id: userId,
    id,
    offer_id: data.offerId,
    property_id: data.propertyId,
    mls_id: data.mlsId,
    address_key: data.addressKey,
    mls_key: data.mlsKey,
    apn_key: data.apnKey,
    full_address: data.fullAddress,
    agent_email: data.agentEmail,
    channel: "gohighlevel",
    sent_at: now,
    data,
    updated_at: now,
  };
}

async function upsertSupabaseOfferMemoryFromGhlSend(body: GhlOfferRequest, receipt: Record<string, unknown>, context?: SupabaseDuplicateSafetyContext) {
  if (controlledTestRequest(body) || !context) return undefined;
  const row = serverOfferMemoryRowForPayload(body.payload, context.userId, receipt);
  const { error } = await context.client.from("offerflow_offer_memory").upsert(row, { onConflict: "user_id,id" });
  if (error) throw error;
  return row;
}

async function findExistingGhlOpportunityForPayload(locationId: string, apiToken: string, payload?: GhlOfferPayload) {
  const terms = opportunitySearchTerms(payload);
  const seen = new Set<string>();
  for (const term of terms) {
    const data = await ghlFetch(`/opportunities/search?location_id=${encodeURIComponent(locationId)}&q=${encodeURIComponent(term)}&limit=25`, apiToken);
    const opportunities = Array.isArray(data.opportunities)
      ? data.opportunities
      : Array.isArray(data.data)
        ? data.data
        : [];
    for (const item of opportunities) {
      const opportunity = asRecord(item);
      const id = textValue(opportunity.id);
      if (id && seen.has(id)) continue;
      if (id) seen.add(id);
      if (opportunityMatchesPayload(payload, opportunity)) return opportunity;
    }
  }
  return undefined;
}

async function assertNoExistingGhlOpportunity(body: GhlOfferRequest, locationId: string, apiToken: string) {
  if (controlledTestRequest(body)) return;
  const existing = await findExistingGhlOpportunityForPayload(locationId, apiToken, body.payload);
  if (!existing) return;
  const createdAt = textValue(existing.createdAt);
  const updatedAt = textValue(existing.updatedAt);
  const value = numericPayloadValue(existing.monetaryValue);
  throw new Error(
    [
      `Duplicate offer blocked: GHL already has opportunity "${textValue(existing.name) || textValue(existing.id)}" for this property.`,
      createdAt ? `Created ${new Date(createdAt).toLocaleString()}.` : "",
      updatedAt ? `Last updated ${new Date(updatedAt).toLocaleString()}.` : "",
      value ? `GHL value ${money(value)}.` : "",
      "Do not resend unless the maintainer manually clears the prior GHL opportunity/memory first.",
    ].filter(Boolean).join(" "),
  );
}

function envText(name: string) {
  return process.env[name]?.trim() ?? "";
}

function supabaseAdminConfig() {
  return {
    url: envText("OFFERFLOW_SUPABASE_URL") || envText("SUPABASE_URL"),
    serviceRoleKey: envText("OFFERFLOW_SUPABASE_SERVICE_ROLE_KEY") || envText("SUPABASE_SERVICE_ROLE_KEY"),
    ownerEmail: envText("OFFERFLOW_SUPABASE_OWNER_EMAIL"),
    ownerUserId: envText("OFFERFLOW_SUPABASE_OWNER_ID") || envText("OFFERFLOW_SUPABASE_USER_ID"),
  };
}

function createSupabaseAdminClient() {
  const config = supabaseAdminConfig();
  if (!config.url || !config.serviceRoleKey) {
    throw new Error("Add OFFERFLOW_SUPABASE_URL and OFFERFLOW_SUPABASE_SERVICE_ROLE_KEY to use the no-login production database bridge.");
  }
  return {
    client: createClient(config.url, config.serviceRoleKey, {
      auth: { persistSession: false, autoRefreshToken: false },
    }),
    config,
  };
}

function asArray(value: unknown): Record<string, unknown>[] {
  return Array.isArray(value) ? value.map(asRecord) : [];
}

function textValue(value: unknown) {
  return typeof value === "string" ? value : value == null ? "" : String(value);
}

function numberValue(value: unknown) {
  return typeof value === "number" && Number.isFinite(value) ? value : Number(textValue(value).replaceAll(",", "")) || null;
}

function fullAddressFromProperty(property: Record<string, unknown>) {
  return [
    textValue(property.address),
    textValue(property.unit),
    textValue(property.city),
    textValue(property.state) || "FL",
    textValue(property.zip),
  ].filter(Boolean).join(", ");
}

function propertySearchTextFromProperty(property: Record<string, unknown>) {
  return [
    textValue(property.mlsId),
    textValue(property.address),
    textValue(property.unit),
    textValue(property.city),
    textValue(property.county),
    textValue(property.zip),
    textValue(property.apn),
    textValue(property.status),
    textValue(property.agentName),
    textValue(property.agentEmail),
    textValue(property.agentPhone),
    textValue(property.brokerage),
    textValue(property.legalDescription),
    textValue(property.remarks),
    textValue(property.sourceRawRow),
  ].join(" ").toLowerCase();
}

async function ensureSupabaseOwnerUserId(client: SupabaseClient, ownerEmail?: string) {
  const config = supabaseAdminConfig();
  if (config.ownerUserId) return config.ownerUserId;
  const email = (ownerEmail || config.ownerEmail).trim().toLowerCase();
  if (!email) throw new Error("Add OFFERFLOW_SUPABASE_OWNER_EMAIL or OFFERFLOW_SUPABASE_OWNER_ID for the no-login production database bridge.");
  const listResult = await client.auth.admin.listUsers({ page: 1, perPage: 1000 });
  if (listResult.error) throw listResult.error;
  const users = (listResult.data.users ?? []) as Array<{ id: string; email?: string }>;
  const existingUser = users.find((user) => user.email?.toLowerCase() === email);
  if (existingUser) return existingUser.id;
  const createResult = await client.auth.admin.createUser({ email, email_confirm: true });
  if (createResult.error) throw createResult.error;
  if (!createResult.data.user?.id) throw new Error("Supabase owner user could not be created.");
  return createResult.data.user.id;
}

function rowsForProductionSnapshot(snapshot: Record<string, unknown>, userId: string) {
  const now = new Date().toISOString();
  const properties = asArray(snapshot.properties);
  const buyers = asArray(snapshot.buyers);
  const offers = asArray(snapshot.offers);
  const offerMemory = asArray(snapshot.offerMemory);
  const templates = asArray(snapshot.templates);
  const emailTemplates = asArray(snapshot.emailTemplates);
  const documents = asArray(snapshot.generatedDocuments);
  const sendEvents = asArray(snapshot.sendEvents);
  const settings = asRecord(snapshot.settings);
  const buyBox = asRecord(snapshot.buyBox);
  return {
    offerflow_listings: properties.map((property) => ({
      user_id: userId,
      id: textValue(property.id),
      mls_id: textValue(property.mlsId),
      address_key: normalizeLookup(fullAddressFromProperty(property)),
      apn: textValue(property.apn),
      full_address: fullAddressFromProperty(property),
      city: textValue(property.city),
      county: textValue(property.county),
      zip: textValue(property.zip),
      status: textValue(property.status),
      list_price: numberValue(property.listPrice),
      arv: numberValue(property.arv),
      mao: numberValue(property.mao),
      analysis_notes: textValue(property.analysisNotes),
      agent_name: textValue(property.agentName),
      agent_email: textValue(property.agentEmail),
      agent_phone: textValue(property.agentPhone),
      brokerage: textValue(property.brokerage),
      legal_description: textValue(property.legalDescription),
      search_text: propertySearchTextFromProperty(property),
      data: property,
      updated_at: now,
    })),
    offerflow_buyers: buyers.map((buyer) => ({
      user_id: userId,
      id: textValue(buyer.id),
      entity_name: textValue(buyer.entityName),
      signer: textValue(buyer.signer),
      email: textValue(buyer.email),
      data: buyer,
      updated_at: now,
    })),
    offerflow_offers: offers.map((offer) => ({
      user_id: userId,
      id: textValue(offer.id),
      property_id: textValue(offer.propertyId),
      buyer_id: textValue(offer.buyerId),
      offer_price: numberValue(offer.price),
      status: textValue(offer.status),
      delivery_channel: textValue(offer.deliveryChannel),
      sent_at: textValue(offer.sentAt) || null,
      follow_up_at: textValue(offer.followUpAt) || null,
      data: offer,
      updated_at: now,
    })),
    offerflow_offer_memory: offerMemory.map((memory) => ({
      user_id: userId,
      id: textValue(memory.id),
      offer_id: textValue(memory.offerId),
      property_id: textValue(memory.propertyId),
      mls_id: textValue(memory.mlsId),
      address_key: textValue(memory.addressKey),
      mls_key: textValue(memory.mlsKey),
      apn_key: textValue(memory.apnKey),
      full_address: textValue(memory.fullAddress),
      agent_email: textValue(memory.agentEmail),
      channel: textValue(memory.channel),
      sent_at: textValue(memory.sentAt) || null,
      data: memory,
      updated_at: now,
    })),
    offerflow_contract_templates: templates.map((template) => ({
      user_id: userId,
      id: textValue(template.id),
      name: textValue(template.name),
      form_type: textValue(template.formType),
      field_count: Array.isArray(template.fields) ? template.fields.length : 0,
      data: template,
      updated_at: now,
    })),
    offerflow_email_templates: emailTemplates.map((template) => ({
      user_id: userId,
      id: textValue(template.id),
      name: textValue(template.name),
      subject: textValue(template.subject),
      data: template,
      updated_at: now,
    })),
    offerflow_generated_documents: documents.map((document) => ({
      user_id: userId,
      id: textValue(document.id),
      offer_id: textValue(document.offerId),
      property_id: textValue(document.propertyId),
      buyer_id: textValue(document.buyerId),
      file_name: textValue(document.fileName),
      storage_bucket: textValue(document.storageBucket),
      storage_path: textValue(document.storagePath),
      mime_type: textValue(document.mimeType),
      byte_size: numberValue(document.byteSize),
      generated_at: textValue(document.generatedAt) || null,
      channel: textValue(document.channel),
      data: document,
      updated_at: now,
    })),
    offerflow_send_events: sendEvents.map((event) => ({
      user_id: userId,
      id: textValue(event.id),
      offer_id: textValue(event.offerId),
      property_id: textValue(event.propertyId),
      buyer_id: textValue(event.buyerId),
      channel: textValue(event.channel),
      status: textValue(event.status),
      recipient_email: textValue(event.recipientEmail),
      occurred_at: textValue(event.occurredAt) || null,
      data: event,
      updated_at: now,
    })),
    offerflow_settings: [
      { user_id: userId, id: "settings", data: { ...settings, ghlApiToken: "", supabasePublishableKey: "" }, updated_at: now },
      { user_id: userId, id: "buy_box", data: buyBox, updated_at: now },
      { user_id: userId, id: "queue_decisions", data: snapshot.queueDecisions ?? [], updated_at: now },
      { user_id: userId, id: "agent_suppressions", data: snapshot.agentSuppressions ?? [], updated_at: now },
      { user_id: userId, id: "import_batches", data: snapshot.importBatches ?? [], updated_at: now },
      { user_id: userId, id: "cloud_sync_audits", data: snapshot.cloudSyncAudits ?? [], updated_at: now },
      { user_id: userId, id: "pdf_visual_review", data: snapshot.pdfVisualReview ?? {}, updated_at: now },
    ],
  };
}

function parseAddressParts(rawAddress: string) {
  const value = rawAddress.replace(/\s+/g, " ").trim();
  if (!value) return { address: "", city: "", state: "", zip: "" };
  const commaParts = value.split(",").map((part) => part.trim()).filter(Boolean);
  if (commaParts.length >= 3) {
    const stateZip = commaParts[2].match(/\b([A-Z]{2}|Florida)\b\s*(\d{5}(?:-\d{4})?)?/i);
    return {
      address: commaParts[0],
      city: commaParts[1] ?? "",
      state: stateZip?.[1]?.toUpperCase().replace("FLORIDA", "FL") ?? "",
      zip: stateZip?.[2] ?? "",
    };
  }
  const inline = value.match(/^(.+?)\s+([A-Za-z][A-Za-z .'-]+?)\s+(FL|Florida)\s+(\d{5}(?:-\d{4})?)$/i);
  if (inline) {
    return {
      address: inline[1].trim(),
      city: inline[2].trim(),
      state: inline[3].toUpperCase().replace("FLORIDA", "FL"),
      zip: inline[4],
    };
  }
  return { address: value, city: "", state: "", zip: "" };
}

function countyFromSouthFlorida(city = "", zip = "") {
  const cityKey = normalizeLookup(city);
  const cityCounty: Record<string, string> = {
    aventura: "Miami-Dade",
    "coral gables": "Miami-Dade",
    "cutler bay": "Miami-Dade",
    doral: "Miami-Dade",
    homestead: "Miami-Dade",
    hialeah: "Miami-Dade",
    kendall: "Miami-Dade",
    miami: "Miami-Dade",
    "miami beach": "Miami-Dade",
    "miami gardens": "Miami-Dade",
    "north miami": "Miami-Dade",
    "north miami beach": "Miami-Dade",
    "palmetto bay": "Miami-Dade",
    pinecrest: "Miami-Dade",
    sunrise: "Broward",
    "coconut creek": "Broward",
    "coral springs": "Broward",
    davie: "Broward",
    "deerfield beach": "Broward",
    "fort lauderdale": "Broward",
    hallandale: "Broward",
    "hallandale beach": "Broward",
    hollywood: "Broward",
    lauderhill: "Broward",
    margate: "Broward",
    miramar: "Broward",
    "pembroke pines": "Broward",
    plantation: "Broward",
    "pompano beach": "Broward",
    tamarac: "Broward",
    weston: "Broward",
    "boca raton": "Palm Beach",
    "boynton beach": "Palm Beach",
    "delray beach": "Palm Beach",
    jupiter: "Palm Beach",
    "lake worth": "Palm Beach",
    "palm beach": "Palm Beach",
    "palm beach gardens": "Palm Beach",
    "royal palm beach": "Palm Beach",
    wellington: "Palm Beach",
    "west palm beach": "Palm Beach",
  };
  if (cityCounty[cityKey]) return cityCounty[cityKey];
  if (zip.startsWith("331")) return "Miami-Dade";
  if (zip.startsWith("333")) return "Broward";
  if (zip.startsWith("334")) return "Palm Beach";
  return "";
}

function cleanCountyName(value = "") {
  return value.replace(/\s+county$/i, "").trim();
}

function cleanHoaName(value = "") {
  const clean = value.replace(/\s+/g, " ").trim();
  if (!clean || /^(?:n\/?a|none|null|no|0|-|--|not applicable)$/i.test(clean)) return "";
  if (clean.length > 70 || /(?:^dues\b|enjoy|nearby|attractions|minutes|features|bed|bath|sqft|home|property|kitchen|yard|parking|listed by)/i.test(clean)) return "";
  return clean;
}

function cleanApn(value = "") {
  const clean = value.replace(/\s+/g, " ").trim();
  if (!clean || !/\d/.test(clean)) return "";
  if (/^(?:latitude|longitude|associationfeefrequency|association fee frequency|parcel|folio|apn|tax id)$/i.test(clean)) return "";
  if (/[{}[\]!:]/.test(clean) || clean.length > 45) return "";
  return clean;
}

function cleanBrokerageName(value = "") {
  return decodeHtml(value)
    .replace(/\s+/g, " ")
    .replace(/\b(?:last updated|updated)\b[\s\S]*$/i, "")
    .replace(/\b(?:\+?1[\s.-]?)?(?:\(?\d{3}\)?[\s.-]?)\d{3}[\s.-]?\d{4}\b/g, "")
    .trim()
    .slice(0, 90);
}

function splitAgentBrokerage(value = "") {
  const clean = cleanBrokerageName(value);
  const parts = clean.split(/\s*[•|]\s*/).map((part) => part.trim()).filter(Boolean);
  if (parts.length < 2) return { agentName: "", brokerage: clean };
  const [possibleAgent, ...brokerageParts] = parts;
  const agentLooksValid = /^[A-Z][A-Za-z.'-]+(?:\s+[A-Z][A-Za-z.'-]+){1,4}$/.test(possibleAgent) && !/(?:realty|properties|group|llc|inc|corp)/i.test(possibleAgent);
  return {
    agentName: agentLooksValid ? possibleAgent : "",
    brokerage: brokerageParts.join(" ").trim() || clean,
  };
}

function nestedValues(value: unknown, results: Record<string, unknown>[] = []) {
  if (Array.isArray(value)) value.forEach((item) => nestedValues(item, results));
  if (value && typeof value === "object") {
    const row = value as Record<string, unknown>;
    results.push(row);
    Object.values(row).forEach((item) => nestedValues(item, results));
  }
  return results;
}

function titleOrMeta(html: string) {
  return decodeHtml(textBetween(html, /<title[^>]*>([\s\S]*?)<\/title>/i) || textBetween(html, /<meta[^>]+property=["']og:title["'][^>]+content=["']([^"']+)["']/i));
}

function descriptionOrMeta(html: string) {
  return decodeHtml(textBetween(html, /<meta[^>]+name=["']description["'][^>]+content=["']([^"']+)["']/i) || textBetween(html, /<meta[^>]+property=["']og:description["'][^>]+content=["']([^"']+)["']/i));
}

function markdownToText(markdown = "") {
  return decodeHtml(markdown)
    .replace(/\[([^\]]+)\]\([^)]+\)/g, "$1")
    .replace(/!\[[^\]]*\]\([^)]+\)/g, " ")
    .replace(/[#*_`>]+/g, " ")
    .replace(/\r/g, "\n")
    .replace(/[ \t]+/g, " ")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

function firstMatch(text: string, patterns: RegExp[]) {
  for (const pattern of patterns) {
    const value = text.match(pattern)?.[1]?.trim();
    if (value) return value;
  }
  return "";
}

function extractProvidedBy(text: string) {
  const redfinAgentContact = text.match(
    /Listed\s+by\s*([A-Z][A-Za-z.'-]+(?:\s+[A-Z][A-Za-z.'-]+){1,4})\s*[•|]\s*([^•\n]{3,90})\s*[•|]\s*((?:\+?1[\s.-]?)?(?:\(?\d{3}\)?[\s.-]?)\d{3}[\s.-]?\d{4})\s*\(agent\)\s*[•|]\s*([A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,})\s*\(agent\)/i,
  );
  if (redfinAgentContact) {
    return {
      agentName: redfinAgentContact[1].trim(),
      agentEmail: redfinAgentContact[4].trim(),
      agentPhone: redfinAgentContact[3].trim(),
      brokerage: cleanBrokerageName(redfinAgentContact[2]),
    };
  }
  const listingByLine = text.match(
    /Listing\s+By:\s*([A-Z][A-Za-z.'-]+(?:\s+[A-Z][A-Za-z.'-]+){1,4})\s*-\s*([A-Z0-9&.,' -]{3,90})\s*((?:\+?1[\s.-]?)?(?:\(?\d{3}\)?[\s.-]?)\d{3}[\s.-]?\d{4})?/i,
  );
  if (listingByLine) {
    return {
      agentName: listingByLine[1].trim(),
      agentEmail: "",
      agentPhone: listingByLine[3]?.trim() ?? "",
      brokerage: cleanBrokerageName(listingByLine[2]),
    };
  }
  const listingAgentLine = text.match(
    /Listing\s+agent:\s*([A-Z][A-Za-z.'-]+(?:\s+[A-Z][A-Za-z.'-]+){1,4})(?:\s*\([^)]*\))?/i,
  );
  const listingCourtesyLine = text.match(
    /Listing\s+(?:provided\s+courtesy\s+of|provided\s+by)\s*:?\s*([A-Z0-9&.,' -]{3,90})(?:\s*\(tel:\s*((?:\+?1[\s.-]?)?(?:\(?\d{3}\)?[\s.-]?)\d{3}[\s.-]?\d{4})\))?/i,
  );
  if (listingAgentLine || listingCourtesyLine) {
    return {
      agentName: listingAgentLine?.[1]?.trim() ?? "",
      agentEmail: "",
      agentPhone: listingCourtesyLine?.[2]?.trim() ?? "",
      brokerage: cleanBrokerageName(listingCourtesyLine?.[1] ?? ""),
    };
  }
  const bulletContact = text.match(
    /([A-Z][A-Za-z.'-]+(?:\s+[A-Z][A-Za-z.'-]+){1,3})\s*•\s*([^•\n]{3,80})\s*•\s*((?:\+?1[\s.-]?)?(?:\(?\d{3}\)?[\s.-]?)\d{3}[\s.-]?\d{4})\s*\(agent\)\s*•\s*([A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,})\s*\(agent\)/i,
  );
  if (bulletContact) {
    return {
      agentName: bulletContact[1].replace(/^Listed by\s+/i, "").trim(),
      agentEmail: bulletContact[4].trim(),
      agentPhone: bulletContact[3].trim(),
      brokerage: bulletContact[2].trim(),
    };
  }
  const providedWindow = text.match(/(?:Provided By|Listing provided by|Listing courtesy of|Listed by)([\s\S]{0,900})/i)?.[0] ?? text;
  const agentName = firstMatch(providedWindow, [
    /Listing Agent\s*:\s*([^\n(#]+?)(?=\s*(?:\(#|\n|Listing Office|Office|Broker|$))/i,
    /(?:Listing provided by|Listing courtesy of)\s*:?\s*([^\n|,]+?)(?=\s*(?:with|at|,|\n|$))/i,
  ]);
  const officeName = firstMatch(providedWindow, [
    /Listing Office\s*:?\s*([^\n(#]+?)(?=\s*(?:\(#|\n|Listing Agent|Agent|$))/i,
    /Listed by\s+([^\n]+?)(?=\s*(?:\n|\[|Quickly|Contact|$))/i,
    /(?:Office|Brokerage|Broker)\s*:?\s*([^\n|]+?)(?=\s*(?:\n|Agent|Phone|Email|$))/i,
    /(?:with|at)\s+([A-Z][^\n|]+?)(?=\s*(?:\n|Phone|Email|$))/i,
  ]);
  const email = firstMatch(providedWindow, [
    /(?:Listing Agent Email|Agent Email|Email)\s*:?\s*([A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,})/i,
  ]);
  const phone = firstMatch(providedWindow, [
    /(?:Listing Agent Phone|Agent Phone|Phone|Mobile|Cell|Office)\s*:?\s*((?:\+?1[\s.-]?)?(?:\(?\d{3}\)?[\s.-]?)\d{3}[\s.-]?\d{4})/i,
  ]);
  const badEmail = /(?:title|escrow|closing)/i.test(email);
  const cleanAgent = agentName.replace(/\s+/g, " ").trim();
  const cleanOffice = officeName.replace(/\s+/g, " ").replace(/&#x27;/g, "'").trim().slice(0, 90);
  const agentLooksLikeOffice = /(?:realty|real estate|corp|corporation|llc|inc|brokerage|group|properties)/i.test(cleanAgent) || cleanAgent.length > 70 || /listing agent/i.test(cleanAgent);
  return {
    agentName: agentLooksLikeOffice ? "" : cleanAgent,
    agentEmail: badEmail ? "" : email,
    agentPhone: phone,
    brokerage: cleanOffice || (agentLooksLikeOffice ? cleanAgent : ""),
  };
}

function parseListingDocument(raw: string, sourceUrl: string, query = "", isMarkdown = false) {
  const title = isMarkdown ? firstMatch(raw, [/^Title:\s*(.+)$/im, /^#\s+(.+)$/m]) : titleOrMeta(raw);
  const description = isMarkdown ? "" : descriptionOrMeta(raw);
  const readable = isMarkdown ? markdownToText(raw) : stripHtml(`${title} ${description} ${raw.slice(0, 350000)}`);
  const text = `${title} ${description} ${readable}`.replace(/\s+/g, " ").trim();
  const providedBy = extractProvidedBy(isMarkdown ? markdownToText(raw) : stripHtml(raw));
  const scripts = isMarkdown ? [] : [...raw.matchAll(/<script[^>]+type=["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi)].map((match) => match[1]);
  const jsonRows = scripts.flatMap((script) => {
    try {
      return nestedValues(JSON.parse(script));
    } catch {
      return [];
    }
  });
  const addressRow = jsonRows.find((row) => row.address);
  const address = typeof addressRow?.address === "object" ? (addressRow.address as Record<string, unknown>) : {};
  const price = firstMatch(text, [/\$([\d,]{3,})/, /Price\s*:?\s*\$?([\d,]{3,})/]);
  const beds = text.match(/(\d+(?:\.\d+)?)\s*(?:beds?|bd)\b/i)?.[1] ?? "";
  const baths = text.match(/(\d+(?:\.\d+)?)\s*(?:baths?|ba)\b/i)?.[1] ?? "";
  const sqft = text.match(/([\d,]+)\s*(?:sqft|sq ft|square feet|square feet)\b/i)?.[1] ?? "";
  const yearBuilt = text.match(/(?:built|year built)\s*(?:in)?\s*(19\d{2}|20\d{2})/i)?.[1] ?? "";
  const dom = firstMatch(text, [/Days on Market\s*:?\s*(\d+)/i, /\b(\d+)\s*DOM\b/i]);
  const mlsId = text.match(/\b[A-Z]{1,3}\d{6,9}\b/)?.[0] ?? firstMatch(text, [/MLS\s*#?\s*:?\s*([A-Z]{1,3}\d{6,9})/i]);
  const fallbackAddress = title.split("|")[0]?.replace(/\$[\d,]+/g, "").trim() || query;
  const parsedFallback = parseAddressParts(fallbackAddress || query);
  const city = String(address.addressLocality ?? parsedFallback.city ?? "");
  const zip = String(address.postalCode ?? parsedFallback.zip ?? "");
  const county = cleanCountyName(firstMatch(text, [/(?:County|County Or Parish)\s*:?\s*([A-Za-z -]+?)(?=\s+(?:Property|MLS|APN|Folio|Tax|Beds?|Baths?)|$)/i]) || countyFromSouthFlorida(city, zip));
  const apn = cleanApn(firstMatch(text, [/(?:APN|Parcel(?: Number| ID)?|Folio(?: Number)?|Tax ID(?: Number)?)\s*:?\s*([A-Z0-9-]{5,})/i]));
  const legalDescription = firstMatch(text, [/(?:Legal Description|Tax Legal Description)\s*:?\s*(.{15,260}?)(?=\s+(?:APN|Parcel|Folio|List Price|Price|Bedrooms?|Bathrooms?|HOA|Association|Remarks)|$)/i]);
  const hoaFee = firstMatch(text, [/(?:HOA Fee|Association Fee|Maintenance Fee)\s*:?\s*\$?([\d,]+)/i]);
  const hoaName = firstMatch(text, [/(?:HOA|Association Name)\s*:?\s*([^|,\n]{3,80})/i]);
  const splitContact = !providedBy.agentName && providedBy.brokerage ? splitAgentBrokerage(providedBy.brokerage) : { agentName: "", brokerage: "" };
  const property = {
    id: crypto.randomUUID(),
    mlsId,
    address: String(address.streetAddress ?? parsedFallback.address ?? query),
    unit: "",
    city,
    county,
    state: String(address.addressRegion ?? parsedFallback.state ?? "FL"),
    zip,
    apn,
    listPrice: numberFromListingText(price),
    beds: numberFromListingText(beds),
    baths: numberFromListingText(baths),
    sqft: numberFromListingText(sqft),
    yearBuilt: numberFromListingText(yearBuilt),
    agentName: providedBy.agentName || splitContact.agentName,
    agentEmail: providedBy.agentEmail,
    agentPhone: providedBy.agentPhone,
    brokerage: cleanBrokerageName(splitContact.brokerage || providedBy.brokerage),
    legalDescription,
    hoaName: cleanHoaName(hoaName),
    hoaFee: numberFromListingText(hoaFee) || undefined,
    remarks: description || `Parsed from ${sourceUrl}`,
    status: "active",
    dom: numberFromListingText(dom),
  };
  const rawConfidence = [property.address, property.listPrice, property.beds, property.baths, property.sqft, property.mlsId, property.agentName, property.agentEmail, property.agentPhone, property.brokerage].filter(Boolean).length * 10;
  const confidenceCap = !property.agentName || !property.agentEmail ? 68 : !property.mlsId ? 76 : 94;
  const confidence = Math.min(rawConfidence, confidenceCap);
  const missingRequired = [
    !property.address ? "address" : "",
    !property.listPrice ? "list price" : "",
    !property.mlsId ? "MLS ID" : "",
    !property.agentName ? "listing agent name" : "",
    !property.agentEmail ? "listing agent email" : "",
  ].filter(Boolean);
  return {
    property,
    confidence,
    notes: [
      `Parsed from ${sourceUrl}.`,
      property.agentName ? "Listing agent came from a Provided By / listing-agent section." : "Listing agent was not found on the readable page.",
      missingRequired.length ? `Not send-ready yet. Missing: ${missingRequired.join(", ")}.` : "Send-ready fields are present.",
      "Review before sending.",
    ],
  };
}

type ListingLookupResult = ReturnType<typeof parseListingDocument>;

function mergeLookupResults(primary: ListingLookupResult, enrichment: ListingLookupResult): ListingLookupResult {
  const mergedProperty = {
    ...primary.property,
    ...Object.fromEntries(
      Object.entries(enrichment.property).filter(([, value]) => {
        if (value == null) return false;
        if (typeof value === "string") return value.trim().length > 0;
        if (typeof value === "number") return value > 0;
        return true;
      }),
    ),
    id: primary.property.id,
    address: primary.property.address || enrichment.property.address,
    city: primary.property.city || enrichment.property.city,
    state: primary.property.state || enrichment.property.state,
    zip: primary.property.zip || enrichment.property.zip,
    county: cleanCountyName(primary.property.county || enrichment.property.county),
    hoaName: cleanHoaName(primary.property.hoaName || enrichment.property.hoaName),
    remarks: primary.property.remarks || enrichment.property.remarks,
  };
  const rawConfidence = [mergedProperty.address, mergedProperty.listPrice, mergedProperty.beds, mergedProperty.baths, mergedProperty.sqft, mergedProperty.mlsId, mergedProperty.agentName, mergedProperty.agentEmail, mergedProperty.agentPhone, mergedProperty.brokerage].filter(Boolean).length * 10;
  const confidenceCap = !mergedProperty.agentName || !mergedProperty.agentEmail ? 68 : !mergedProperty.mlsId ? 76 : 94;
  return {
    property: mergedProperty,
    confidence: Math.min(Math.max(primary.confidence, enrichment.confidence, rawConfidence), confidenceCap),
    notes: [
      ...primary.notes,
      "Incomplete URL lookup was enriched with a second public search result.",
      ...enrichment.notes,
    ],
  };
}

async function enrichIncompleteListingResult(result: ListingLookupResult, query: string) {
  const needsAgent = !result.property.agentName || !result.property.agentEmail;
  const needsCore = !result.property.mlsId || !result.property.listPrice;
  if (!query || (!needsAgent && !needsCore)) return result;
  try {
    const enrichment = await lookupListingFromWeb([result.property.address, result.property.city, result.property.state, result.property.zip].filter(Boolean).join(", ") || query);
    if (result.property.address && enrichment.property.address && !listingMatchesQuery(result.property.address, enrichment.property.address)) return result;
    return mergeLookupResults(result, enrichment);
  } catch {
    return result;
  }
}

function unwrapDuckDuckGoUrl(href: string) {
  const decoded = decodeHtml(href);
  const absolute = decoded.startsWith("//") ? `https:${decoded}` : decoded;
  try {
    const url = new URL(absolute);
    return url.searchParams.get("uddg") ?? absolute;
  } catch {
    return absolute;
  }
}

function scoreCandidateUrl(url: string) {
  const host = new URL(url).hostname.replace(/^www\./, "");
  if (/realty\.com/.test(host)) return 36;
  if (/lpthomesearch|roxysdreamhouses/.test(host)) return 34;
  if (/redfin/.test(host)) return 30;
  if (/lisarealty|stessa|xome/.test(host)) return 27;
  if (/coldwellbanker/.test(host)) return 22;
  if (/homes\.com|century21|agenthonore/.test(host)) return 20;
  if (/zillow|realtor/.test(host)) return 10;
  if (/agent|realty|realestate|homes|property|idx|listing|mls/.test(host)) return 16;
  return 4;
}

async function searchListingCandidates(query: string) {
  const searchUrl = `https://duckduckgo.com/html/?q=${encodeURIComponent(`${query} MLS listing agent`)}`;
  const html = await fetch(searchUrl, {
    headers: {
      Accept: "text/html",
      "User-Agent": "Mozilla/5.0 OfferFlow local listing lookup",
    },
  }).then((response) => response.text());
  return [...html.matchAll(/<a[^>]+class=["']result__a["'][^>]+href=["']([^"']+)["'][^>]*>([\s\S]*?)<\/a>/gi)]
    .map((match) => ({
      url: unwrapDuckDuckGoUrl(match[1]),
      title: stripHtml(match[2]),
    }))
    .filter((item) => /^https?:\/\//i.test(item.url))
    .sort((a, b) => scoreCandidateUrl(b.url) - scoreCandidateUrl(a.url))
    .slice(0, 12);
}

async function searchAgentCandidates(agentName: string, brokerage = "") {
  const searchUrl = `https://duckduckgo.com/html/?q=${encodeURIComponent(`${agentName} ${brokerage} real estate agent email phone`)}`;
  const html = await fetch(searchUrl, {
    headers: {
      Accept: "text/html",
      "User-Agent": "Mozilla/5.0 OfferFlow local listing lookup",
    },
  }).then((response) => response.text());
  return [...html.matchAll(/<a[^>]+class=["']result__a["'][^>]+href=["']([^"']+)["'][^>]*>([\s\S]*?)<\/a>/gi)]
    .map((match) => ({
      url: unwrapDuckDuckGoUrl(match[1]),
      title: stripHtml(match[2]),
    }))
    .filter((item) => /^https?:\/\//i.test(item.url))
    .sort((a, b) => scoreCandidateUrl(b.url) - scoreCandidateUrl(a.url))
    .slice(0, 8);
}

function agentNameMatches(candidate = "", expected = "") {
  const candidateTokens = normalizeLookup(candidate).split(" ").filter((token) => token.length > 2);
  const expectedTokens = normalizeLookup(expected).split(" ").filter((token) => token.length > 2);
  if (!candidateTokens.length || !expectedTokens.length) return false;
  return expectedTokens.every((token) => candidateTokens.includes(token));
}

function extractAgentContactDocument(raw: string, agentName: string, brokerage = "", isMarkdown = false) {
  const text = isMarkdown ? markdownToText(raw) : stripHtml(raw);
  const normalized = text.replace(/\s+/g, " ").trim();
  if (!agentNameMatches(normalized, agentName)) return { email: "", phone: "", brokerage: "" };
  const emails = [...normalized.matchAll(/[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/gi)]
    .map((match) => match[0])
    .filter((email) => !/(?:example|sentry|wixpress|schema|domain|email\.com|privacy|abuse)/i.test(email));
  const phones = [...normalized.matchAll(/(?:\+?1[\s.-]?)?(?:\(?\d{3}\)?[\s.-]?)\d{3}[\s.-]?\d{4}/g)].map((match) => match[0]);
  const agentIndex = normalized.toLowerCase().indexOf(agentName.toLowerCase());
  const contactWindow = agentIndex >= 0 ? normalized.slice(Math.max(0, agentIndex - 650), agentIndex + 1500) : normalized;
  const windowEmail = emails.find((email) => contactWindow.includes(email)) ?? emails[0] ?? "";
  const windowPhone = phones.find((phone) => contactWindow.includes(phone)) ?? phones[0] ?? "";
  const profileBrokerage = firstMatch(contactWindow, [
    /(?:Brokerage|Office|Company)\s*:?\s*([A-Z0-9&.,' -]{3,90})(?=\s+(?:Phone|Email|License|Agent|$))/i,
    new RegExp(`(${brokerage.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")})`, "i"),
  ]);
  return {
    email: windowEmail,
    phone: windowPhone,
    brokerage: cleanBrokerageName(profileBrokerage || brokerage),
  };
}

async function enrichAgentContact(result: ListingLookupResult) {
  if (!result.property.agentName || result.property.agentEmail) return result;
  const candidates = await searchAgentCandidates(result.property.agentName, result.property.brokerage);
  for (const candidate of candidates) {
    try {
      const readable = await fetchReadableListing(candidate.url);
      let contact = extractAgentContactDocument(readable.body, result.property.agentName, result.property.brokerage, readable.markdown);
      if (!contact.email) {
        const parsedUrl = new URL(candidate.url);
        const readerUrl = `https://r.jina.ai/http://${parsedUrl.host}${parsedUrl.pathname}${parsedUrl.search}`;
        const reader = await fetch(readerUrl, {
          headers: { Accept: "text/plain" },
          signal: AbortSignal.timeout(12000),
        }).catch(() => undefined);
        if (reader?.ok) {
          contact = extractAgentContactDocument(await reader.text(), result.property.agentName, result.property.brokerage, true);
        }
      }
      if (!contact.email) continue;
      const property = {
        ...result.property,
        agentEmail: contact.email,
        agentPhone: result.property.agentPhone || contact.phone,
        brokerage: cleanBrokerageName(result.property.brokerage || contact.brokerage),
      };
      const rawConfidence = [property.address, property.listPrice, property.beds, property.baths, property.sqft, property.mlsId, property.agentName, property.agentEmail, property.agentPhone, property.brokerage].filter(Boolean).length * 10;
      return {
        property,
        confidence: Math.min(Math.max(result.confidence, rawConfidence), 94),
        notes: [
          ...result.notes.filter((note) => !/Not send-ready yet|Missing: listing agent email/i.test(note)),
          "Send-ready fields are present after agent-contact enrichment.",
          `Listing-agent email was enriched from public agent profile: ${candidate.title}.`,
        ],
      };
    } catch {
      // Try the next public agent profile.
    }
  }
  return result;
}

async function fetchReadableListing(url: string) {
  const parsedUrl = new URL(url);
  const host = parsedUrl.hostname.replace(/^www\./, "");
  const preferReader = /(?:redfin|homes\.com|nestfully|weichert|realty\.com|langrealty|xome|remax|coldwellbanker|zfc)/i.test(host);
  const readerCandidates = [
    `https://r.jina.ai/http://${parsedUrl.host}${parsedUrl.pathname}${parsedUrl.search}`,
    `https://r.jina.ai/http://${url.replace(/^https?:\/\//i, "")}`,
  ];
  const readViaReader = async () => {
    for (const readerUrl of readerCandidates) {
      const reader = await fetch(readerUrl, {
        headers: { Accept: "text/plain" },
        signal: AbortSignal.timeout(12000),
      }).catch(() => undefined);
      if (!reader?.ok) continue;
      const markdown = await reader.text();
      if (/captcha|human verification|access denied|too many requests|press & hold/i.test(markdown.slice(0, 2500))) {
        continue;
      }
      if (markdown.trim()) return { body: markdown, markdown: true };
    }
    return undefined;
  };
  if (preferReader) {
    const readable = await readViaReader();
    if (readable) return readable;
  }

  const direct = await fetch(url, {
    headers: {
      Accept: "text/html,application/xhtml+xml",
      "User-Agent": "Mozilla/5.0 OfferFlow local listing lookup",
    },
    signal: AbortSignal.timeout(12000),
  }).catch(() => undefined);
  if (direct?.ok) {
    const html = await direct.text();
    if (!/captcha|human verification|access denied|forbidden/i.test(html.slice(0, 4000))) {
      return { body: html, markdown: false };
    }
  }

  for (const readerUrl of readerCandidates) {
    const reader = await fetch(readerUrl, {
      headers: { Accept: "text/plain" },
      signal: AbortSignal.timeout(12000),
    }).catch(() => undefined);
    if (!reader?.ok) continue;
    const markdown = await reader.text();
    if (/captcha|human verification|access denied|too many requests|press & hold/i.test(markdown.slice(0, 2500))) {
      continue;
    }
    if (markdown.trim()) return { body: markdown, markdown: true };
  }
  throw new Error("That page blocks background lookup.");
}

async function lookupListingFromWeb(query: string): Promise<ListingLookupResult> {
  const candidates = await searchListingCandidates(query);
  const errors: string[] = [];
  let best: (ListingLookupResult & { rankScore: number }) | undefined;
  for (const candidate of candidates) {
    try {
      const readable = await fetchReadableListing(candidate.url);
      const result = parseListingDocument(readable.body, candidate.url, query, readable.markdown);
      if (result.property.mlsId || result.property.address) {
        if (query && result.property.address && !listingMatchesQuery(query, result.property.address)) {
          errors.push(`${candidate.url}: address mismatch (${result.property.address})`);
          continue;
        }
        const rankScore = result.confidence + (result.property.agentName ? 35 : 0) + (result.property.brokerage ? 8 : 0);
        const ranked = {
          ...result,
          rankScore,
          notes: [`Found online result: ${candidate.title}.`, ...result.notes],
        };
        if (!best || rankScore > (best.rankScore ?? 0)) best = ranked;
      }
      errors.push(`${candidate.url}: low confidence`);
    } catch (error) {
      errors.push(`${candidate.url}: ${error instanceof Error ? error.message : "failed"}`);
    }
  }
  if (best && best.confidence >= 45 && (best.property.agentEmail || best.property.agentName || candidates.length <= errors.length)) {
    const result: ListingLookupResult = {
      property: best.property,
      confidence: best.confidence,
      notes: best.notes,
    };
    return enrichAgentContact(result);
  }
  throw new Error(`No readable listing page found. Tried ${candidates.length} result${candidates.length === 1 ? "" : "s"}. ${errors.slice(0, 2).join(" ")}`);
}

async function uploadContractPdf(locationId: string, contactId: string, conversationId: string, token: string, contract?: GhlOfferPayload["contract"]) {
  if (!contract?.base64) return [];
  const base64 = contract.base64.replace(/^data:.*?;base64,/, "");
  const buffer = Buffer.from(base64, "base64");
  if (buffer.byteLength > 5 * 1024 * 1024) {
    throw new Error("GHL accepts a maximum 5 MB PDF attachment. Compress the contract or send through Gmail.");
  }
  const form = new FormData();
  form.append("locationId", locationId);
  if (conversationId) form.append("conversationId", conversationId);
  form.append("contactId", contactId);
  form.append("fileAttachment", new Blob([buffer], { type: contract.mimeType || "application/pdf" }), contract.fileName || "offerflow-contract.pdf");
  return collectUrls(await ghlFormFetch("/conversations/messages/upload", token, form));
}

export async function handleListingLookup(request: IncomingMessage, response: ServerResponse) {
          if (request.method !== "POST") {
            response.statusCode = 405;
            response.end(JSON.stringify({ message: "Method not allowed" }));
            return;
          }

          try {
            const body = await readJsonBody<ListingLookupRequest>(request);
            const url = body.url?.trim();
            const query = body.query?.trim() ?? "";
            let result: ListingLookupResult;
            if (url) {
              const parsedUrl = new URL(url);
              if (!["http:", "https:"].includes(parsedUrl.protocol)) throw new Error("Only http/https listing URLs are supported.");
              try {
                const readable = await fetchReadableListing(parsedUrl.toString());
                result = parseListingDocument(readable.body, parsedUrl.toString(), query, readable.markdown);
                if (query && result.property.address && !listingMatchesQuery(query, result.property.address)) {
                  throw new Error(`Online lookup found a different address (${result.property.address}). Paste the listing text or use the MLS CSV row for this property.`);
                }
              } catch (error) {
                if (!query) throw error;
                result = await lookupListingFromWeb(query);
                result = {
                  ...result,
                  notes: [
                    `The pasted URL was blocked or incomplete: ${error instanceof Error ? error.message : "lookup failed"}.`,
                    "OfferFlow used a second public listing search for the same address instead.",
                    ...result.notes,
                  ],
                };
              }
              result = await enrichAgentContact(await enrichIncompleteListingResult(result, query || result.property.address));
            } else {
              if (!query) throw new Error("Enter an address or MLS ID first.");
              result = await lookupListingFromWeb(query);
            }
            response.setHeader("Content-Type", "application/json");
            response.end(JSON.stringify(result));
          } catch (error) {
            response.statusCode = 400;
            response.setHeader("Content-Type", "application/json");
            response.end(JSON.stringify({ message: error instanceof Error ? error.message : "Listing lookup failed." }));
          }
}

export async function handleLocalSettings(request: IncomingMessage, response: ServerResponse) {
          if (request.method !== "POST") {
            response.statusCode = 405;
            response.end(JSON.stringify({ message: "Method not allowed" }));
            return;
          }

          try {
            if (isCloudRuntime()) {
              response.statusCode = 409;
              response.setHeader("Content-Type", "application/json");
              response.end(JSON.stringify({ message: "Production uses server environment variables for GHL. Add OFFERFLOW_GHL_TOKEN, OFFERFLOW_GHL_LOCATION_ID, OFFERFLOW_GHL_PIPELINE, and OFFERFLOW_GHL_STAGE in the hosting dashboard." }));
              return;
            }
            const body = await readJsonBody<LocalSettingsRequest>(request);
            const settings = await resolveGhlSettings(body.settings);
            if (!settings.apiToken || !settings.locationId || !settings.pipelineName || !settings.stageName) {
              throw new Error("Missing GHL token, location ID, pipeline, or stage.");
            }
            await writeLocalGhlSettings(settings);
            response.setHeader("Content-Type", "application/json");
            response.end(JSON.stringify({ ok: true, message: "GHL setup saved to this local backend." }));
          } catch (error) {
            response.statusCode = 400;
            response.setHeader("Content-Type", "application/json");
            response.end(JSON.stringify({ message: error instanceof Error ? error.message : "Could not save local settings." }));
          }
}

export async function handleLocalVault(request: IncomingMessage, response: ServerResponse) {
          response.setHeader("Content-Type", "application/json");
          if (isCloudRuntime()) {
            response.statusCode = 409;
            response.end(JSON.stringify({ message: "The shared local vault is only available while running OfferFlow on this computer. Use Supabase for production." }));
            return;
          }

          try {
            if (request.method === "GET") {
              const snapshot = await readLocalVaultBackup();
              response.end(JSON.stringify({
                ok: true,
                snapshot,
                backedUpAt: typeof snapshot?.backedUpAt === "string" ? snapshot.backedUpAt : null,
                listingCount: Array.isArray(snapshot?.properties) ? snapshot.properties.length : 0,
              }));
              return;
            }
            if (request.method !== "POST") {
              response.statusCode = 405;
              response.end(JSON.stringify({ message: "Method not allowed" }));
              return;
            }
            const body = await readJsonBody<LocalVaultRequest>(request);
            if (!body.snapshot || typeof body.snapshot !== "object") throw new Error("Missing vault snapshot.");
            const incomingListingCount = Array.isArray(body.snapshot.properties) ? body.snapshot.properties.length : 0;
            const existingSnapshot = await readLocalVaultBackup();
            const existingListingCount = Array.isArray(existingSnapshot?.properties) ? existingSnapshot.properties.length : 0;
            if (existingListingCount >= 100 && incomingListingCount < 100) {
              response.end(JSON.stringify({
                ok: true,
                message: "Skipped tiny local vault backup because a larger shared local vault already exists.",
                backedUpAt: typeof existingSnapshot?.backedUpAt === "string" ? existingSnapshot.backedUpAt : null,
                listingCount: existingListingCount,
                skippedTinyBackup: true,
              }));
              return;
            }
            const saved = await writeLocalVaultBackup(body.snapshot, body.reason || "manual");
            response.end(JSON.stringify({
              ok: true,
              message: "Shared local vault backup saved.",
              backedUpAt: saved.backedUpAt,
              listingCount: Array.isArray(saved.properties) ? saved.properties.length : 0,
            }));
          } catch (error) {
            response.statusCode = 400;
            response.end(JSON.stringify({ message: error instanceof Error ? error.message : "Could not use local vault backup." }));
          }
}

async function upsertSupabaseBridgeRows(client: SupabaseClient, tableName: string, rows: Record<string, unknown>[]) {
  const dedupedRows = Array.from(
    rows.reduce((map, row) => {
      const userId = textValue(row.user_id);
      const id = textValue(row.id);
      if (!userId || !id) return map;
      map.set(`${userId}:${id}`, row);
      return map;
    }, new Map<string, Record<string, unknown>>()).values(),
  );
  const batchSize = tableName === "offerflow_listings" ? 75 : 150;
  for (let index = 0; index < dedupedRows.length; index += batchSize) {
    const batch = dedupedRows.slice(index, index + batchSize);
    if (!batch.length) continue;
    let lastError = "";
    for (let attempt = 1; attempt <= 3; attempt += 1) {
      let error: Error | { message: string } | null = null;
      try {
        const result = await client.from(tableName).upsert(batch, { onConflict: "user_id,id" });
        error = result.error;
      } catch (caught) {
        error = caught instanceof Error ? caught : new Error("fetch failed");
      }
      if (!error) {
        lastError = "";
        break;
      }
      lastError = error.message;
      await new Promise((resolve) => setTimeout(resolve, attempt * 400));
    }
    if (lastError) throw new Error(`${tableName} sync failed: ${lastError}`);
  }
}

async function pruneSupabaseBridgeListings(client: SupabaseClient, userId: string, currentListingIds: Set<string>) {
  if (!currentListingIds.size) return 0;
  const existingIds: string[] = [];
  const pageSize = 1000;
  for (let from = 0; ; from += pageSize) {
    const { data, error } = await client
      .from("offerflow_listings")
      .select("id")
      .eq("user_id", userId)
      .order("id", { ascending: true })
      .range(from, from + pageSize - 1);
    if (error) throw error;
    const page = (data ?? []) as Array<{ id?: string }>;
    existingIds.push(...page.map((row) => textValue(row.id)).filter(Boolean));
    if (page.length < pageSize) break;
  }

  const staleIds = existingIds.filter((id) => !currentListingIds.has(id));
  let deletedListings = 0;
  for (let index = 0; index < staleIds.length; index += 200) {
    const batch = staleIds.slice(index, index + 200);
    if (!batch.length) continue;
    const { error } = await client.from("offerflow_listings").delete().eq("user_id", userId).in("id", batch);
    if (error) throw error;
    deletedListings += batch.length;
  }
  return deletedListings;
}

function rowsForProductionChunk(chunkKey: string, items: Record<string, unknown>[], userId: string) {
  const snapshotKeyByChunk: Record<string, string> = {
    properties: "properties",
    buyers: "buyers",
    offers: "offers",
    offerMemory: "offerMemory",
    templates: "templates",
    emailTemplates: "emailTemplates",
    generatedDocuments: "generatedDocuments",
    sendEvents: "sendEvents",
  };
  const tableNameByChunk: Record<string, keyof ReturnType<typeof rowsForProductionSnapshot>> = {
    properties: "offerflow_listings",
    buyers: "offerflow_buyers",
    offers: "offerflow_offers",
    offerMemory: "offerflow_offer_memory",
    templates: "offerflow_contract_templates",
    emailTemplates: "offerflow_email_templates",
    generatedDocuments: "offerflow_generated_documents",
    sendEvents: "offerflow_send_events",
  };
  const snapshotKey = snapshotKeyByChunk[chunkKey];
  const tableName = tableNameByChunk[chunkKey];
  if (!snapshotKey || !tableName) throw new Error(`Unsupported production sync chunk: ${chunkKey}.`);
  const rows = rowsForProductionSnapshot({ [snapshotKey]: items }, userId);
  return { tableName, rows: rows[tableName] ?? [] };
}

async function selectAllSupabaseRows<T extends Record<string, unknown>>(
  client: SupabaseClient,
  tableName: string,
  selectColumns: string,
  userId: string,
): Promise<T[]> {
  const rows: T[] = [];
  const pageSize = 1000;
  for (let from = 0; ; from += pageSize) {
    const { data, error } = await client
      .from(tableName)
      .select(selectColumns)
      .eq("user_id", userId)
      .order("updated_at", { ascending: false })
      .range(from, from + pageSize - 1);
    if (error) throw error;
    const page = (data ?? []) as unknown as T[];
    rows.push(...page);
    if (page.length < pageSize) break;
  }
  return rows;
}

async function pullSupabaseBridgeSnapshot(client: SupabaseClient, userId: string) {
  const [
    listingRows,
    buyerRows,
    offerRows,
    memoryRows,
    templateRows,
    emailTemplateRows,
    documentRows,
    sendEventRows,
    settingsRows,
  ] = await Promise.all([
    selectAllSupabaseRows<{ data: unknown }>(client, "offerflow_listings", "data,updated_at", userId),
    selectAllSupabaseRows<{ data: unknown }>(client, "offerflow_buyers", "data,updated_at", userId),
    selectAllSupabaseRows<{ data: unknown }>(client, "offerflow_offers", "data,updated_at", userId),
    selectAllSupabaseRows<{ data: unknown }>(client, "offerflow_offer_memory", "data,updated_at", userId),
    selectAllSupabaseRows<{ data: unknown }>(client, "offerflow_contract_templates", "data,updated_at", userId),
    selectAllSupabaseRows<{ data: unknown }>(client, "offerflow_email_templates", "data,updated_at", userId),
    selectAllSupabaseRows<{ data: unknown }>(client, "offerflow_generated_documents", "data,updated_at", userId),
    selectAllSupabaseRows<{ data: unknown }>(client, "offerflow_send_events", "data,updated_at", userId),
    selectAllSupabaseRows<{ id: string; data: unknown }>(client, "offerflow_settings", "id,data,updated_at", userId),
  ]);
  const setting = (id: string, fallback: unknown) => settingsRows.find((row) => row.id === id)?.data ?? fallback;
  return {
    exportedAt: new Date().toISOString(),
    app: "OfferFlow",
    version: 3,
    properties: asArray(listingRows.map((row) => row.data)),
    buyers: asArray(buyerRows.map((row) => row.data)),
    offers: asArray(offerRows.map((row) => row.data)),
    offerMemory: asArray(memoryRows.map((row) => row.data)),
    generatedDocuments: asArray(documentRows.map((row) => row.data)),
    sendEvents: asArray(sendEventRows.map((row) => row.data)),
    queueDecisions: setting("queue_decisions", []),
    agentSuppressions: setting("agent_suppressions", []),
    importBatches: setting("import_batches", []),
    cloudSyncAudits: setting("cloud_sync_audits", []),
    pdfVisualReview: setting("pdf_visual_review", null),
    settings: setting("settings", {}),
    templates: asArray(templateRows.map((row) => row.data)),
    emailTemplates: asArray(emailTemplateRows.map((row) => row.data)),
    buyBox: setting("buy_box", {}),
  };
}

async function searchSupabaseBridgeListings(client: SupabaseClient, userId: string, query = "", limit = 50) {
  const safeLimit = Math.min(Math.max(Number(limit) || 50, 1), 1000);
  let request = client
    .from("offerflow_listings")
    .select("data", { count: "exact" })
    .eq("user_id", userId)
    .order("updated_at", { ascending: false })
    .limit(safeLimit);
  const trimmed = query.trim();
  if (trimmed) {
    const normalized = normalizeLookup(trimmed);
    const like = `%${safePostgrestLikeTerm(normalized)}%`;
    const rawLike = `%${safePostgrestLikeTerm(trimmed)}%`;
    request = request.or(`search_text.ilike.${like},mls_id.ilike.${rawLike},apn.ilike.${rawLike},full_address.ilike.${rawLike},agent_email.ilike.${rawLike},brokerage.ilike.${rawLike}`);
  }
  const { data, count, error } = await request;
  if (error) throw error;
  return {
    rows: asArray(data?.map((row: { data: unknown }) => row.data)),
    total: count ?? 0,
  };
}

export async function handleSupabaseProductionBridge(request: IncomingMessage, response: ServerResponse) {
  response.setHeader("Content-Type", "application/json");
  try {
    const { client } = createSupabaseAdminClient();
    const parsedUrl = new URL(request.url ?? "/api/supabase/production", "http://offerflow.local");
    const body = request.method === "POST"
      ? await readJsonBody<SupabaseProductionBridgeRequest>(request)
      : { action: "status" as const, ownerEmail: "" };
    const action = request.method === "POST"
      ? body.action || parsedUrl.searchParams.get("action") || "status"
      : parsedUrl.searchParams.get("action") || body.action || "status";
    const ownerEmail = body.ownerEmail || parsedUrl.searchParams.get("ownerEmail") || "";
    const userId = await ensureSupabaseOwnerUserId(client, ownerEmail);
    const schemaVersion = await client.from("offerflow_schema_versions").select("version").eq("version", REQUIRED_SUPABASE_SCHEMA_VERSION).maybeSingle();
    const schemaReady = !schemaVersion.error && schemaVersion.data?.version === REQUIRED_SUPABASE_SCHEMA_VERSION;
    if (action === "status") {
      const listingCount = await client.from("offerflow_listings").select("id", { count: "exact", head: true }).eq("user_id", userId);
      response.end(JSON.stringify({
        ok: true,
        mode: "service-role",
        schemaReady,
        schemaVersion: REQUIRED_SUPABASE_SCHEMA_VERSION,
        ownerUserId: userId,
        listingCount: listingCount.count ?? 0,
        message: schemaReady ? "Backend production database bridge is ready." : "Run the latest Supabase SQL before syncing production rows.",
      }));
      return;
    }
    if (!schemaReady) throw new Error(`Run the latest Supabase SQL before using backend sync. Required schema: ${REQUIRED_SUPABASE_SCHEMA_VERSION}.`);
    if (action === "pull") {
      const snapshot = await pullSupabaseBridgeSnapshot(client, userId);
      response.end(JSON.stringify({
        ok: true,
        snapshot,
        listingCount: Array.isArray(snapshot.properties) ? snapshot.properties.length : 0,
        message: `Backend production pull complete: ${Array.isArray(snapshot.properties) ? snapshot.properties.length : 0} listings.`,
      }));
      return;
    }
    if (action === "search") {
      const search = await searchSupabaseBridgeListings(client, userId, parsedUrl.searchParams.get("q") || "", Number(parsedUrl.searchParams.get("limit") || 50));
      response.end(JSON.stringify({ ok: true, ...search, message: `Backend search returned ${search.rows.length} listing rows.` }));
      return;
    }
    if (action === "duplicate_check") {
      const matches = await findExistingSupabaseOfferMemoryMatchesForPayload(body.payload, { client, userId });
      const duplicate = matches.length > 0;
      if (duplicate) response.statusCode = 409;
      response.end(JSON.stringify({
        ok: !duplicate,
        duplicate,
        matches: matches.slice(0, 10).map(summarizeSupabaseOfferMemory),
        message: duplicate
          ? duplicateSupabaseBlockMessage(matches[0])
          : "No production duplicate memory or live send lock found for this address, MLS ID, or APN.",
      }));
      return;
    }
    if (action === "clear_send_locks") {
      const matches = await findExistingSupabaseOfferMemoryMatchesForPayload(body.payload, { client, userId });
      const lockIds = matches
        .filter((row) => memoryRowIsLock(row))
        .map((row) => memoryRowValue(row, "id", "id"))
        .filter(Boolean);
      if (lockIds.length) {
        const { error } = await client
          .from("offerflow_offer_memory")
          .delete()
          .eq("user_id", userId)
          .in("id", lockIds);
        if (error) throw error;
      }
      response.end(JSON.stringify({
        ok: true,
        cleared: lockIds.length,
        ids: lockIds,
        message: lockIds.length
          ? `Cleared ${lockIds.length} live send lock${lockIds.length === 1 ? "" : "s"} for this exact property.`
          : "No live send locks matched this exact property.",
      }));
      return;
    }
    if (action === "upsert_listing") {
      const property = asRecord(body.property);
      const listingRows = rowsForProductionSnapshot({ properties: [property] }, userId).offerflow_listings;
      if (!listingRows.length || !listingRows[0]?.id) throw new Error("Missing listing payload for production update.");
      await upsertSupabaseBridgeRows(client, "offerflow_listings", listingRows);
      response.end(JSON.stringify({
        ok: true,
        listingId: listingRows[0].id,
        message: "Production listing details updated.",
      }));
      return;
    }
    if (action === "sync_chunk") {
      const chunkKey = textValue(body.chunkKey);
      if (chunkKey === "settings") {
        const rows = rowsForProductionSnapshot(asRecord(body.snapshot), userId);
        await upsertSupabaseBridgeRows(client, "offerflow_settings", rows.offerflow_settings);
        response.end(JSON.stringify({
          ok: true,
          chunkKey,
          syncedRows: rows.offerflow_settings.length,
          message: `Backend production settings synced: ${rows.offerflow_settings.length.toLocaleString()} rows.`,
        }));
        return;
      }
      const { tableName, rows } = rowsForProductionChunk(chunkKey, asArray(body.items), userId);
      await upsertSupabaseBridgeRows(client, tableName, rows);
      response.end(JSON.stringify({
        ok: true,
        chunkKey,
        tableName,
        syncedRows: rows.length,
        message: `Backend production ${chunkKey} chunk synced: ${rows.length.toLocaleString()} rows.`,
      }));
      return;
    }
    if (action === "prune_listings") {
      const listingIds = Array.isArray(body.listingIds) ? body.listingIds.map(textValue).filter(Boolean) : [];
      const deletedListings = await pruneSupabaseBridgeListings(client, userId, new Set(listingIds));
      const listingCount = await client.from("offerflow_listings").select("id", { count: "exact", head: true }).eq("user_id", userId);
      response.end(JSON.stringify({
        ok: true,
        deletedListings,
        listingCount: listingCount.count ?? listingIds.length,
        message: deletedListings
          ? `Backend production sync pruned ${deletedListings.toLocaleString()} stale listing rows.`
          : "Backend production listings are already reconciled.",
      }));
      return;
    }
    if (action !== "sync") throw new Error("Unsupported Supabase production bridge action.");
    const snapshot = asRecord(body.snapshot);
    const rows = rowsForProductionSnapshot(snapshot, userId);
    for (const tableName of SUPABASE_PRODUCTION_TABLES) {
      await upsertSupabaseBridgeRows(client, tableName, rows[tableName] ?? []);
    }
    await upsertSupabaseBridgeRows(client, "offerflow_settings", rows.offerflow_settings);
    response.end(JSON.stringify({
      ok: true,
      schemaReady,
      schemaVersion: REQUIRED_SUPABASE_SCHEMA_VERSION,
      ownerUserId: userId,
      listingCount: rows.offerflow_listings.length,
      offerCount: rows.offerflow_offers.length,
      memoryCount: rows.offerflow_offer_memory.length,
      message: `Backend production sync complete: ${rows.offerflow_listings.length.toLocaleString()} listings, ${rows.offerflow_offers.length.toLocaleString()} offers, ${rows.offerflow_offer_memory.length.toLocaleString()} memory rows.`,
    }));
  } catch (error) {
    response.statusCode = 400;
    response.end(JSON.stringify({ ok: false, message: error instanceof Error ? error.message : "Supabase production bridge failed." }));
  }
}

export async function handleGhlTest(request: IncomingMessage, response: ServerResponse) {
          if (request.method !== "POST") {
            response.statusCode = 405;
            response.end(JSON.stringify({ message: "Method not allowed" }));
            return;
          }

          try {
            const body = await readJsonBody<GhlTestRequest>(request);
            const { apiToken, locationId, pipelineName, stageName } = await resolveGhlSettings(body.settings);
            if (!apiToken || !locationId || !pipelineName || !stageName) {
              throw new Error("Missing GHL token, location ID, pipeline, or stage.");
            }
            const pipelinesData = await ghlFetch(`/opportunities/pipelines?locationId=${encodeURIComponent(locationId)}`, apiToken);
            const { pipeline, stage } = findPipeline(pipelinesData, pipelineName, stageName);
            response.setHeader("Content-Type", "application/json");
            response.end(JSON.stringify({
              ok: true,
              pipeline: { id: pipeline.id, name: pipeline.name },
              stage: { id: stage.id, name: stage.name },
              message: `Connected to ${pipeline.name ?? pipelineName} / ${stage.name ?? stageName}. No contacts or messages were created.`,
            }));
          } catch (error) {
            response.statusCode = 400;
            response.setHeader("Content-Type", "application/json");
            response.end(JSON.stringify({ message: error instanceof Error ? error.message : "GHL test failed." }));
          }
}

export async function handleGhlDryRunOffer(request: IncomingMessage, response: ServerResponse) {
          if (request.method !== "POST") {
            response.statusCode = 405;
            response.end(JSON.stringify({ message: "Method not allowed" }));
            return;
          }

          try {
            const body = await readJsonBody<GhlDryRunRequest>(request);
            const { apiToken, locationId, pipelineName, stageName } = await resolveGhlSettings(body.settings);
            if (!apiToken || !locationId || !pipelineName || !stageName) {
              throw new Error("Missing GHL token, location ID, pipeline, or stage.");
            }
            const pipelinesData = await ghlFetch(`/opportunities/pipelines?locationId=${encodeURIComponent(locationId)}`, apiToken);
            const { pipeline, stage } = findPipeline(pipelinesData, pipelineName, stageName);
            const offergunShape = body.payload?.offergunContactShape ?? {};
            const matchedCustomFields = await matchingCustomFields(locationId, apiToken, body.payload);
            const requiredOfferPipelineKeys = compactFieldEntries([...offergunFieldEntries(offergunShape)]).map(([name]) => normalizeFieldName(name));
            const matchedKeySet = new Set(matchedCustomFields.matchedKeys);
            const missingOfferPipelineKeys = requiredOfferPipelineKeys.filter((key) => !matchedKeySet.has(key));
            const missingDetailKeys = matchedCustomFields.missingKeys.filter((key) => !key.startsWith("offer_pipeline_"));
            if (missingOfferPipelineKeys.length) {
              throw new Error(`Missing required GHL offer pipeline fields: ${missingOfferPipelineKeys.join(", ")}`);
            }

            response.setHeader("Content-Type", "application/json");
            response.end(JSON.stringify({
              ok: true,
              pipeline: { id: pipeline.id, name: pipeline.name },
              stage: { id: stage.id, name: stage.name },
              matchedCount: matchedCustomFields.customFields.length,
              requiredOfferPipelineCount: requiredOfferPipelineKeys.length,
              detailFieldCount: matchedCustomFields.matchedKeys.filter((key) => !key.startsWith("offer_pipeline_")).length,
              missingDetailKeys,
              opportunityName: ghlOpportunityName(body.payload),
              monetaryValue: body.payload?.offer?.price ?? (Number(offergunShape.offer_price) || 0),
              message: `Dry run passed: ${requiredOfferPipelineKeys.length} offer pipeline fields and ${matchedCustomFields.matchedKeys.filter((key) => !key.startsWith("offer_pipeline_")).length} opportunity detail fields are mapped. No contact, opportunity, note, email, SMS, or PDF was sent.`,
            }));
          } catch (error) {
            response.statusCode = 400;
            response.setHeader("Content-Type", "application/json");
            response.end(JSON.stringify({ message: error instanceof Error ? error.message : "GHL dry run failed." }));
          }
}

export async function handleGhlSendOffer(request: IncomingMessage, response: ServerResponse) {
          if (request.method !== "POST") {
            response.statusCode = 405;
            response.end(JSON.stringify({ message: "Method not allowed" }));
            return;
          }

          let duplicateSafety: SupabaseDuplicateSafetyContext | undefined;
          let acquiredLockIds: string[] = [];
          try {
            const body = await readJsonBody(request);
            const { apiToken, locationId, pipelineName, stageName } = await resolveGhlSettings(body.settings);
            if (!apiToken || !locationId || !pipelineName || !stageName) {
              throw new Error("Missing GHL token, location ID, pipeline, or stage.");
            }
            assertOfferBelowList(body.payload);
            duplicateSafety = await supabaseDuplicateSafetyContext();
            await assertNoExistingSupabaseOfferMemory(body, duplicateSafety);
            if (!body.safetyCheckOnly) {
              const lockRows = await acquireSupabaseDuplicateSendLocks(body, duplicateSafety, "gohighlevel");
              acquiredLockIds = lockRows.map((row) => textValue(row.id)).filter(Boolean);
            }
            await assertNoExistingGhlOpportunity(body, locationId, apiToken);
            if (body.safetyCheckOnly) {
              response.setHeader("Content-Type", "application/json");
              response.end(JSON.stringify({ ok: true, message: "GHL send safety checks passed. No contact, opportunity, note, email, SMS, or PDF was sent." }));
              return;
            }

            const pipelinesData = await ghlFetch(`/opportunities/pipelines?locationId=${encodeURIComponent(locationId)}`, apiToken);
            const { pipeline, stage } = findPipeline(pipelinesData, pipelineName, stageName);
            const { firstName, lastName } = splitName(body.payload?.contact?.name);
            const offergunShape = body.payload?.offergunContactShape ?? {};
            const matchedCustomFields = await ensureOpportunityCustomFields(locationId, apiToken, body.payload).catch(() => ({ customFields: [], matchedFields: [], matchedKeys: [], requestedKeys: [], missingKeys: [], createdFieldKeys: [], failedFieldKeys: [] }));
            const opportunityCustomFields = matchedCustomFields.customFields;
            const requiredOfferPipelineFieldCount = compactFieldEntries([...offergunFieldEntries(offergunShape)]).length;
            const matchedKeySet = new Set(matchedCustomFields.matchedKeys);
            const offerPipelineFieldsAppliedCount = compactFieldEntries([...offergunFieldEntries(offergunShape)]).filter(([name]) => matchedKeySet.has(normalizeFieldName(name))).length;
            if (offerPipelineFieldsAppliedCount < requiredOfferPipelineFieldCount) {
              throw new Error(`Could not find every offer pipeline opportunity custom field in GHL. Found ${offerPipelineFieldsAppliedCount}; expected ${requiredOfferPipelineFieldCount}.`);
            }
            const contactPayload = {
              locationId,
              firstName,
              lastName,
              name: body.payload?.contact?.name || `${firstName} ${lastName}`,
              email: body.payload?.contact?.email || undefined,
              phone: body.payload?.contact?.phone || undefined,
              companyName: body.payload?.contact?.company || undefined,
              tags: ["offer sent"],
            };
            const contactData = await ghlFetch("/contacts/upsert", apiToken, {
              method: "POST",
              body: JSON.stringify(contactPayload),
            }).catch((error) => {
              return ghlFetch("/contacts/upsert", apiToken, {
                method: "POST",
                body: JSON.stringify({ ...contactPayload, tags: undefined }),
              }).catch(() => {
                throw error;
              });
            });
            const contact =
              (contactData.contact as { id?: string } | undefined) ??
              (contactData.contacts as { id?: string } | undefined) ??
              (contactData as { id?: string });
            if (!contact?.id) throw new Error("GHL did not return a contact ID.");

            const opportunityName = ghlOpportunityName(body.payload);
            const opportunityPayload = {
              pipelineId: pipeline.id,
              pipelineStageId: stage.id,
              locationId,
              contactId: contact.id,
              name: opportunityName,
              status: "open",
              monetaryValue: body.payload?.offer?.price ?? (Number(offergunShape.offer_price) || 0),
              customFields: opportunityCustomFields.length ? opportunityCustomFields : undefined,
            };
            let opportunityCustomFieldsApplied = Boolean(opportunityCustomFields.length);
            const opportunityData = await ghlFetch("/opportunities/upsert", apiToken, {
              method: "POST",
              body: JSON.stringify(opportunityPayload),
            }).catch((error) => {
              if (!opportunityCustomFields.length) throw error;
              opportunityCustomFieldsApplied = false;
              return ghlFetch("/opportunities/upsert", apiToken, {
                method: "POST",
                body: JSON.stringify({ ...opportunityPayload, customFields: undefined }),
              });
            });
            const opportunityId = pickId(opportunityData, ["opportunity"]);
            let repairedCustomFieldsCount = 0;
            let persistedCustomFieldsCount = 0;
            let missingPersistedFieldKeys: string[] = [];
            if (opportunityId && matchedCustomFields.matchedFields.length) {
              const persistedOpportunity = await ghlFetch(`/opportunities/${encodeURIComponent(opportunityId)}`, apiToken).catch(() => ({}));
              const persistedOpportunityRow = asRecord(asRecord(persistedOpportunity).opportunity);
              let persistedFields = Array.isArray(persistedOpportunityRow.customFields)
                ? persistedOpportunityRow.customFields as Array<{ id?: string }>
                : [];
              persistedCustomFieldsCount = persistedFields.length;
              let persistedFieldIds = new Set(persistedFields.map((field) => field.id).filter(Boolean));
              let missingPersistedFields = matchedCustomFields.matchedFields.filter((field) => !persistedFieldIds.has(field.id));
              missingPersistedFieldKeys = missingPersistedFields.map((field) => field.key);
              if (missingPersistedFields.length) {
                repairedCustomFieldsCount = missingPersistedFields.length;
                await ghlFetch("/opportunities/upsert", apiToken, {
                  method: "POST",
                  body: JSON.stringify({
                    ...opportunityPayload,
                    customFields: missingPersistedFields.map((field) => ({ id: field.id, field_value: field.field_value, fieldValue: field.field_value })),
                  }),
                })
                  .then(async () => {
                    const repairedOpportunity = await ghlFetch(`/opportunities/${encodeURIComponent(opportunityId)}`, apiToken).catch(() => ({}));
                    const repairedOpportunityRow = asRecord(asRecord(repairedOpportunity).opportunity);
                    persistedFields = Array.isArray(repairedOpportunityRow.customFields)
                      ? repairedOpportunityRow.customFields as Array<{ id?: string }>
                      : persistedFields;
                    persistedCustomFieldsCount = persistedFields.length;
                    persistedFieldIds = new Set(persistedFields.map((field) => field.id).filter(Boolean));
                    missingPersistedFields = matchedCustomFields.matchedFields.filter((field) => !persistedFieldIds.has(field.id));
                    missingPersistedFieldKeys = missingPersistedFields.map((field) => field.key);
                  })
                  .catch(() => undefined);
              }
            }
            const customFieldsVerified =
              matchedCustomFields.matchedFields.length > 0 &&
              opportunityCustomFieldsApplied &&
              missingPersistedFieldKeys.length === 0;
            const noteData = await ghlFetch(`/contacts/${encodeURIComponent(contact.id)}/notes`, apiToken, {
              method: "POST",
              body: JSON.stringify({ body: offerNoteBody(body.payload) }),
            }).catch(() => ({}));

            const conversationData = await ghlFetch("/conversations/", apiToken, {
              method: "POST",
              body: JSON.stringify({
                locationId,
                contactId: contact.id,
                lastMessageBody: ghlOfferSubject(body.payload),
                lastMessageType: "TYPE_EMAIL",
                type: "TYPE_EMAIL",
              }),
            }).catch(() => ({}));
            const conversationId = pickId(conversationData, ["conversation"]);
            const attachmentUrls = await uploadContractPdf(locationId, contact.id, conversationId, apiToken, body.payload?.contract);
            const emailText = ghlOfferEmailText(body.payload);
            const emailHtml = ghlOfferEmailHtml(body.payload);
            const subject = ghlOfferSubject(body.payload);
            const messageData = await ghlFetch("/conversations/messages", apiToken, {
              method: "POST",
              body: JSON.stringify({
                type: "Email",
                messageType: 3,
                locationId,
                contactId: contact.id,
                conversationId: conversationId || undefined,
                subject,
                html: emailHtml,
                body: emailText,
                message: emailHtml,
                text: emailText,
                emailFrom: body.payload?.sender?.email || undefined,
                fromName: body.payload?.sender?.name || undefined,
                attachments: attachmentUrls.length ? attachmentUrls : undefined,
              }),
            });
            const messageResult = asRecord(messageData.message ?? messageData);
            const sentConversationId = conversationId || pickString(messageResult, ["conversationId", "threadId"]);
            const sentMessageId = pickString(messageResult, ["messageId", "emailMessageId"]) || pickId(messageData, ["message"]);
            let serverMemoryWarning = "";
            const serverMemory = await upsertSupabaseOfferMemoryFromGhlSend(body, {
              contactId: contact.id,
              opportunityId,
              conversationId: sentConversationId,
              messageId: sentMessageId,
            }, duplicateSafety).catch((error) => {
              serverMemoryWarning = error instanceof Error ? error.message : "Server memory write failed.";
              return undefined;
            });

            response.setHeader("Content-Type", "application/json");
            response.end(
              JSON.stringify({
                ok: true,
                contactId: contact.id,
                opportunityId: opportunityId || "",
                conversationId: sentConversationId,
                messageId: sentMessageId,
                contact,
                opportunity: opportunityData.opportunity ?? opportunityData,
                conversation: sentConversationId ? { id: sentConversationId } : conversationData,
                message: messageData.message ?? messageData,
                note: asRecord(noteData).note ?? noteData,
                attachmentUrls,
                pipeline: { id: pipeline.id, name: pipeline.name },
                stage: { id: stage.id, name: stage.name },
                opportunityCustomFieldsApplied,
                opportunityCustomFieldsCount: opportunityCustomFields.length,
                requestedFieldKeys: matchedCustomFields.requestedKeys,
                matchedFieldKeys: matchedCustomFields.matchedKeys,
                missingFieldKeys: [...new Set([...matchedCustomFields.missingKeys, ...missingPersistedFieldKeys])],
                createdFieldKeys: matchedCustomFields.createdFieldKeys,
                failedFieldKeys: matchedCustomFields.failedFieldKeys,
                persistedCustomFieldsCount,
                missingPersistedFieldKeys,
                customFieldsVerified,
                repairedCustomFieldsCount,
                serverMemoryId: textValue(serverMemory?.id),
                serverMemoryWarning,
                offergunContactShape: { ...offergunShape, ghl_opportunity_id: opportunityId || null, ghl_pipeline_id: pipeline.id },
              }),
            );
          } catch (error) {
            if (acquiredLockIds.length && duplicateSafety) {
              try {
                await duplicateSafety.client
                  .from("offerflow_offer_memory")
                  .delete()
                  .eq("user_id", duplicateSafety.userId)
                  .in("id", acquiredLockIds);
              } catch {
                // Best-effort cleanup; the original GHL error is the actionable failure.
              }
            }
            response.statusCode = 400;
            response.setHeader("Content-Type", "application/json");
            response.end(JSON.stringify({ message: error instanceof Error ? error.message : "GHL bridge failed." }));
          }
}

export async function handleApiHealth(_request: IncomingMessage, response: ServerResponse) {
  response.setHeader("Content-Type", "application/json");
  response.end(JSON.stringify({
    ok: true,
    service: "OfferFlow API bridge",
    schemaVersion: REQUIRED_SUPABASE_SCHEMA_VERSION,
    runtime: isCloudRuntime() ? "cloud" : "local",
    localSettingsEnabled: !isCloudRuntime(),
    routes: [
      "/api/health",
      "/api/listing-lookup",
      "/api/ghl/test",
      "/api/ghl/dry-run-offer",
      "/api/ghl/send-offer",
      "/api/local-settings",
      "/api/local-vault",
      "/api/supabase/production",
    ],
  }));
}

export async function routeOfferFlowApi(request: IncomingMessage, response: ServerResponse, pathname = request.url ?? "") {
  const parsedPath = new URL(pathname, "http://offerflow.local").pathname;
  switch (parsedPath) {
    case "/api/health":
      return handleApiHealth(request, response);
    case "/api/listing-lookup":
      return handleListingLookup(request, response);
    case "/api/local-settings":
      return handleLocalSettings(request, response);
    case "/api/local-vault":
      return handleLocalVault(request, response);
    case "/api/supabase/production":
      return handleSupabaseProductionBridge(request, response);
    case "/api/ghl/test":
      return handleGhlTest(request, response);
    case "/api/ghl/dry-run-offer":
      return handleGhlDryRunOffer(request, response);
    case "/api/ghl/send-offer":
      return handleGhlSendOffer(request, response);
    default:
      response.statusCode = 404;
      response.setHeader("Content-Type", "application/json");
      response.end(JSON.stringify({ message: "OfferFlow API route not found." }));
  }
}

export function createOfferFlowBridgePlugin(): Plugin {
  const mountApiBridge = (server: { middlewares: { use: (path: string, handler: typeof handleApiHealth) => void } }) => {
    server.middlewares.use("/api/health", handleApiHealth);
    server.middlewares.use("/api/listing-lookup", handleListingLookup);
    server.middlewares.use("/api/local-settings", handleLocalSettings);
    server.middlewares.use("/api/local-vault", handleLocalVault);
    server.middlewares.use("/api/supabase/production", handleSupabaseProductionBridge);
    server.middlewares.use("/api/ghl/test", handleGhlTest);
    server.middlewares.use("/api/ghl/dry-run-offer", handleGhlDryRunOffer);
    server.middlewares.use("/api/ghl/send-offer", handleGhlSendOffer);
  };

  return {
    name: "offerflow-ghl-local-bridge",
    configureServer(server) {
      mountApiBridge(server);
    },
    configurePreviewServer(server) {
      mountApiBridge(server);
    },
  };
}
