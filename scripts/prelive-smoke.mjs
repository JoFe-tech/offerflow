/* global console, process */

import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";

const root = process.cwd();
const requiredSchemaVersion = "2026-05-09-cloud-search-performance";
const checks = [];

function read(path) {
  return readFileSync(join(root, path), "utf8");
}

function pass(label, detail) {
  checks.push({ status: "PASS", label, detail });
}

function fail(label, detail) {
  checks.push({ status: "FAIL", label, detail });
}

function expect(condition, label, passDetail, failDetail = passDetail) {
  if (condition) pass(label, passDetail);
  else fail(label, failDetail);
}

const requiredFiles = [
  "api/health.ts",
  "api/listing-lookup.ts",
  "api/local-vault.ts",
  "api/local-settings.ts",
  "api/ghl/test.ts",
  "api/ghl/dry-run-offer.ts",
  "api/ghl/send-offer.ts",
  "api/access-role.ts",
  "src/server/offerflowBridge.ts",
  "src/server/accessControl.ts",
  "scripts/import-regression.mjs",
  "docs/supabase-vault-schema.sql",
  "public/supabase-vault-schema.sql",
  "vercel.json",
  "middleware.ts",
  ".env.example",
];

for (const file of requiredFiles) {
  expect(existsSync(join(root, file)), `File present: ${file}`, "Required pre-live file exists.");
}

const app = read("src/main.tsx");
const bridge = read("src/server/offerflowBridge.ts");
const accessControl = read("src/server/accessControl.ts");
const importRegression = read("scripts/import-regression.mjs");
const styles = read("src/styles.css");
const docsSql = read("docs/supabase-vault-schema.sql");
const publicSql = read("public/supabase-vault-schema.sql");
const gitignore = read(".gitignore");
const middleware = read("middleware.ts");
const vercel = JSON.parse(read("vercel.json"));

expect(
  app.includes(requiredSchemaVersion) && bridge.includes(requiredSchemaVersion) && docsSql.includes(requiredSchemaVersion) && publicSql.includes(requiredSchemaVersion),
  "Schema version aligned",
  `Required schema version ${requiredSchemaVersion} appears in app, API bridge, docs SQL, and public SQL.`,
);

expect(
  docsSql === publicSql,
  "Supabase SQL files match",
  "docs/supabase-vault-schema.sql and public/supabase-vault-schema.sql are identical.",
  "The SQL copied/downloaded by the app does not match the docs SQL.",
);

expect(
  /create table if not exists public\.offerflow_schema_versions/.test(docsSql) && /offerflow_schema_versions authenticated select/.test(docsSql),
  "Schema version table protected",
  "Schema version table and authenticated read policy are present.",
);

expect(
  /grant usage on schema public to authenticated, service_role/.test(docsSql) &&
    /grant select\s+on table public\.offerflow_schema_versions\s+to authenticated, service_role/.test(docsSql) &&
    /grant select, insert, update, delete\s+on table[\s\S]*public\.offerflow_listings[\s\S]*public\.offerflow_settings[\s\S]*to authenticated, service_role/.test(docsSql),
  "Supabase Data API grants explicit",
  "OfferFlow schema has explicit authenticated/service_role grants for Supabase's May 30, 2026 public-schema change.",
);

expect(
  /arv numeric/.test(docsSql) && /mao numeric/.test(docsSql) && /analysis_notes text/.test(docsSql),
  "ARV/MAO columns present",
  "Listings table has first-class ARV, MAO, and analysis notes columns.",
);

expect(
  bridge.includes('["arv", property?.arv]') && bridge.includes('["mao", property?.mao]') && bridge.includes('["analysis_notes", property?.analysisNotes]'),
  "ARV/MAO GHL fields present",
  "GHL opportunity bridge maps ARV, MAO, and analysis notes into opportunity custom fields.",
);

expect(
  bridge.includes("handleApiHealth") && bridge.includes("handleGhlSendOffer") && bridge.includes("handleListingLookup"),
  "API bridge handlers present",
  "Health, GHL send, and listing lookup handlers are exported.",
);

expect(
  bridge.includes("handleLocalVault") &&
    bridge.includes("/api/local-vault") &&
    app.includes("saveLocalBackendVault") &&
    app.includes("restoreLocalBackendVault"),
  "Shared local vault backup present",
  "OfferFlow can save and restore a shared local backend vault so localhost and 127.0.0.1 do not split the listing database.",
);

expect(
  bridge.includes('action === "sync_chunk"') &&
    bridge.includes('action === "prune_listings"') &&
    app.includes('action: "sync_chunk"') &&
    app.includes('action: "prune_listings"') &&
    app.includes("Syncing through the no-login backend database bridge in safe chunks"),
  "Chunked no-login Supabase sync present",
  "OfferFlow syncs large 5k+ listing vaults through small backend chunks and reconciles stale cloud rows.",
);

expect(
  bridge.includes("safePostgrestLikeTerm") && bridge.includes("replace(/[%,()]/g"),
  "Supabase search punctuation guard present",
  "Cloud listing search strips commas and filter-control punctuation before building PostgREST OR filters.",
);

expect(
  app.includes("cleanStreetAddressForLocation") && app.includes('action: "upsert_listing"') && bridge.includes('action === "upsert_listing"'),
  "Listing edit cleanup persists to cloud",
  "Edited listing addresses strip duplicated city/state/ZIP text and save the corrected row back to production Supabase.",
);

expect(
  app.includes("MLS_CITY_CODE_BY_CITY") && app.includes("WSTPRK") && importRegression.includes("MLS city code stripped from street address"),
  "MLS city-code address cleanup present",
  "DealDesk/MLS imports strip compact municipality codes like WSTPRK from the street address while keeping the real city field.",
);

expect(
  app.includes("cleanCurrencyInputValue") && app.includes('inputMode="numeric"') && !app.includes("street address matches exactly"),
  "Offer preview friction fixes present",
  "Offer price entry strips leading-zero noise, and the GHL preview no longer requires typing the address to unlock sending.",
);

expect(
  app.includes("OfferRunScratchpad") &&
    app.includes("OFFER_RUN_CHATGPT_PROMPT") &&
    app.includes("can you run comps on this property and tell me the ARV?") &&
    app.includes("applyOfferRunMathToOfferFlow") &&
    app.includes("MAO intentionally blank") &&
    styles.includes(".offer-run-helper"),
  "Manual offer run helper present",
  "Fire Offer has a no-skip scratchpad, prompt copier, rehab math verifier, ARV short-thousands staging, blank MAO guard, and read-back audit.",
);

expect(
  vercel.framework === "vite" && vercel.outputDirectory === "dist" && vercel.functions?.["api/**/*.ts"]?.maxDuration >= 30,
  "Vercel config ready",
  "Vercel is configured for Vite, dist output, and serverless API timeout.",
);

expect(
  gitignore.includes("*.local"),
  "Local secret files ignored",
  ".gitignore includes *.local.",
);

const trackedSource = [
  app,
  bridge,
  read("docs/production-env.md"),
  read(".env.example"),
  read("package.json"),
  read("vercel.json"),
].join("\n");

expect(
  !/\bpit-[0-9a-f-]{20,}\b/i.test(trackedSource) && !/\bsk-[A-Za-z0-9_-]{20,}\b/.test(trackedSource),
  "No obvious private token leaked",
  "No GHL private token or common secret-key pattern found in tracked source/docs.",
);

expect(
  /"mlsId",\s*"apn",\s*"agentName",\s*"agentEmail"/.test(app),
  "GHL audit CSV columns aligned",
  "GHL audit export includes an APN header before agent fields so spreadsheet columns stay aligned.",
);

expect(
  /const sendReadyRows = propertyQualityRows\.filter\(\(row\) => row\.issues\.length === 0 && !row\.blockReason && !row\.alreadyOffered\)/.test(app),
  "Send-ready export respects send gate",
  "Send-ready CSV excludes listings with block reasons and already-offered addresses.",
);

expect(
  /"agentSuppressionStatus",\s*"agentSuppressionReason",\s*"agentSuppressionNote"/.test(app) && app.includes("suppressionWarningForProperty"),
  "Agent suppression warnings exported",
  "Queue and quality exports include agent suppression columns and watch-agent warnings.",
);

expect(
  app.includes("latestControlledGhlProofComplete") && !app.includes("latestControlledTest && latestGhlProofComplete"),
  "Controlled E2E proof stays same-send",
  "Launch readiness requires one controlled GHL send with its own passing proof, not separate latest test/latest GHL records.",
);

expect(
  /controlledTest\?: boolean/.test(app) && /controlledTest: receipt\?\.controlledTest === true/.test(app),
  "Controlled test events are tagged",
  "Send events retain controlled-test status for audit exports and launch gates.",
);

expect(
  app.includes("LISTING_STALE_WARNING_DAYS") && app.includes("listingFreshnessWarningForProperty") && app.includes('"listingDataAgeDays"'),
  "Listing freshness warnings present",
  "OfferFlow warns on stale MLS import data in previews and exports.",
);

expect(
  app.includes('GenerateFilter = "all" | "ready" | "needs-data" | "warnings"') && app.includes('generateFilter === "warnings"') && app.includes('queueFilter === "warnings"'),
  "Warning review filters present",
  "Fire Offer and Queue views can isolate stale/status/watch-agent warnings.",
);

expect(
  app.includes("type PdfVisualReview") && app.includes("Final PDF visual review") && app.includes("markContractQaVisuallyReviewed"),
  "Final PDF visual signoff present",
  "Launch readiness tracks a manual visual review for the current contract map.",
);

expect(
  app.includes("approveCurrentTemplateMap") &&
    app.includes("Approved map locked") &&
    app.includes("template map visual approval") &&
    bridge.includes("skippedTinyBackup"),
  "Approved template map lock present",
  "A visually approved FAR/BAR map is backed up and protected from accidental bulk overwrite or tiny stale vault backups.",
);

expect(
  app.includes("streetSuffix:") && app.includes("dedupeAdjacentStreetSuffixes") && app.includes("STREET_SUFFIX_CANONICAL"),
  "Split-address cleanup present",
  "MLS CSV imports understand street suffix columns and clean duplicated street endings before offers are generated.",
);

expect(
  app.includes("exportDailyCsvWorkflow") &&
    app.includes("DealDesk/MLS CSV lane") &&
    app.includes("offerflow-daily-csv-workflow"),
  "Daily CSV workflow present",
  "MLS Intake has a repeatable DealDesk/MLS export-to-import workflow with a downloadable operating checklist.",
);

expect(
  app.includes("launchSafetyRows") &&
    app.includes("exportLaunchSafetyChecklist") &&
    app.includes("Template approval") &&
    app.includes("Prior offer memory"),
  "Launch safety checks present",
  "Fire Offer and send previews expose template approval, duplicate memory, PDF-map, velocity, and GHL proof safety gates.",
);

expect(
  app.includes('status: duplicateMemory.length ? "stop" : "ok"') &&
    app.includes("offer.price < property.listPrice") &&
    app.includes("hardSendBlockMessage") &&
    app.includes("runProductionDuplicateMemoryCheck") &&
    app.includes("runGhlSendSafetyCheck") &&
    bridge.includes("duplicate_check") &&
    bridge.includes("acquireSupabaseDuplicateSendLocks") &&
    bridge.includes("upsertSupabaseOfferMemoryFromGhlSend") &&
    bridge.includes("assertNoExistingGhlOpportunity") &&
    bridge.includes("/opportunities/search?location_id=") &&
    bridge.includes("assertOfferBelowList"),
  "Hard live-send stop guards present",
  "Live sends are blocked for production duplicate memory, live send locks, prior GHL opportunities, remembered OfferFlow duplicates, and offers at or above list price.",
);

expect(
  app.includes("friendlyGenerationError") && app.includes("Refresh OfferFlow once"),
  "PDF chunk error recovery present",
  "PDF generation failures from stale browser chunks show a plain refresh-and-retry instruction.",
);

expect(
  bridge.includes("cleanBridgeAddressText") && bridge.includes("STREET_SUFFIX_CANONICAL") && bridge.includes("subject.replace"),
  "GHL bridge address cleanup present",
  "Server-side GHL payloads also trim trailing punctuation and duplicate street suffixes.",
);

expect(
  app.includes("const importableDrafts = importDrafts.filter((draft) => draft.leadIssues.length === 0)") &&
    app.includes("Lead-ready rows can be imported now") &&
    app.includes("Enrich missing agent email/contact/contract fields on the remaining rows before firing offers."),
  "Lead-ready import path protected",
  "DealDesk-style CSV rows can be saved for analysis even when they still need agent/contact enrichment before sending.",
);

expect(
  app.includes("exportListingEnrichmentCsv") && app.includes("offerflow-listings-to-enrich.csv") && app.includes("Export enrich list"),
  "Enrichment export present",
  "Data-quality review can export only the rows that need agent/contact/legal cleanup before sending.",
);

expect(
  app.includes("function contractSendIssues") && app.includes("Complete contract field before sending"),
  "Contract send gate present",
  "Send-ready logic blocks missing APN/legal/brokerage/contact contract fields before an offer can be fired.",
);

expect(
  app.includes("Missing contract fields:") && app.includes('"missingContractFields"') && app.includes("sendGateContractFields"),
  "Contract missing fields visible",
  "Fire Offer cards and queue exports expose the exact contract fields that must be fixed.",
);

expect(
  app.includes('label: "Contract fields"') && app.includes("APN, legal description, brokerage, and agent phone are ready."),
  "Preflight contract fields present",
  "The final send preview checklist includes contract-critical property fields.",
);

expect(
  importRegression.includes("DealDesk row is lead-ready") &&
    importRegression.includes("Duplicate street suffix and trailing comma cleaned") &&
    read("package.json").includes('"test:import"'),
  "Import regression script present",
  "Executable import regression protects DealDesk lead-ready rows and enriched send-ready rows.",
);

expect(
  app.includes("hiddenByCurrentFilterCount") &&
    app.includes("Show all matches") &&
    app.includes('setGenerateFilter("all")') &&
    styles.includes(".search-filter-notice"),
  "Search filter fallback present",
  "Uploaded listings hidden by Send-ready/Needs-data filters are surfaced with a clear show-all option.",
);

expect(
    app.includes("propertySearchText(property)") &&
    app.includes("...Object.values(property.sourceRaw ?? {})") &&
    app.includes("compactHaystack.includes(compactSearch)") &&
    app.includes("displayedSourceLabel") &&
    app.includes("Try other local vault"),
  "Saved-listing search diagnostics present",
  "Fire Offer searches original CSV values, normalized compact IDs/addresses, and shows vault-origin guidance when rows are missing.",
);

expect(
  app.includes("React.useDeferredValue(query)") &&
    app.includes("propertySearchIndex") &&
    app.includes("agentSuppressionByEmail") &&
    app.includes("queueDecisionByKey") &&
    app.includes("const safeVaultBytes = React.useMemo") &&
    app.includes("pdfTemplateBytesCache"),
  "Large-vault performance guards present",
  "OfferFlow indexes searches, memoizes queue/report work, caches PDFs/signatures, and avoids rebuilding the full vault on every click.",
);

expect(
  app.includes("cloudListingSearch") &&
    app.includes("search_text") &&
    docsSql.includes("offerflow_listings_user_search_trgm_idx") &&
    docsSql.includes("pg_trgm") &&
    docsSql.includes("legal_description text"),
  "Supabase paginated listing search present",
  "Fire Offer can query indexed production listings from Supabase instead of loading every imported listing into the browser.",
);

expect(
  app.includes("trimLocalListingCache") &&
    app.includes("Trim local cache") &&
    app.includes("Full listing history stays searchable in Supabase"),
  "Local cache trim present",
  "After Supabase sync, OfferFlow can keep the browser cache compact while preserving the full listing history in production search.",
);

expect(
  app.includes("pruneObsoleteCloudListings") &&
    app.includes("shouldPruneCloudListings") &&
    app.includes("Reconciling stale production listing rows"),
  "Production listing prune guarded",
  "Full-vault Supabase sync can remove stale cloud listing rows, while trimmed browser caches are protected from accidental cloud deletes.",
);

expect(
  app.includes("privateAccessMode") &&
    app.includes("hashAccessPin") &&
    app.includes("Private app access") &&
    app.includes("ACCESS_UNLOCK_STORAGE_KEY") &&
    middleware.includes("accessRoleFromAuthorization") &&
    accessControl.includes("OFFERFLOW_ACCESS_USER") &&
    accessControl.includes("OFFERFLOW_ACCESS_PASSWORD") &&
    read(".env.example").includes("OFFERFLOW_ACCESS_PASSWORD") &&
    read("docs/production-env.md").includes("Required Before Sharing a Hosted URL") &&
    styles.includes(".access-lock-screen"),
  "Private access launch gate present",
  "OfferFlow has a setup-controlled private app PIN/auth gate and hosted middleware privacy before live deployment.",
);

expect(
  app.includes("PARTNER_ALLOWED_VIEWS") &&
    app.includes("Partner send-only mode") &&
    app.includes("syncOfferActivityViaBackend") &&
    accessControl.includes("OFFERFLOW_PARTNER_ACCESS_USER") &&
    read("api/access-role.ts").includes("Partner send-only access confirmed") &&
    read(".env.example").includes("OFFERFLOW_PARTNER_ACCESS_PASSWORD"),
  "Partner send-only access present",
  "Hosted partner login can send offers without admin/template/sync controls while live offer memory still syncs through the backend.",
);

const failures = checks.filter((check) => check.status === "FAIL");
for (const check of checks) {
  console.log(`${check.status} ${check.label} - ${check.detail}`);
}

if (failures.length) {
  console.error(`\nPre-live smoke failed with ${failures.length} issue${failures.length === 1 ? "" : "s"}.`);
  process.exit(1);
}

console.log(`\nPre-live smoke passed: ${checks.length} checks.`);
