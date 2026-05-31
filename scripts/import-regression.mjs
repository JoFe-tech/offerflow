/* global console, process */

const checks = [];

function assert(condition, label, detail) {
  checks.push({ ok: Boolean(condition), label, detail });
}

function parseCsvRows(csv) {
  const rows = [];
  let cell = "";
  let row = [];
  let quoted = false;
  for (let index = 0; index < csv.length; index += 1) {
    const char = csv[index];
    const next = csv[index + 1];
    if (char === '"' && quoted && next === '"') {
      cell += '"';
      index += 1;
    } else if (char === '"') {
      quoted = !quoted;
    } else if (char === "," && !quoted) {
      row.push(cell.trim());
      cell = "";
    } else if ((char === "\n" || char === "\r") && !quoted) {
      if (char === "\r" && next === "\n") index += 1;
      row.push(cell.trim());
      if (row.some(Boolean)) rows.push(row);
      row = [];
      cell = "";
    } else {
      cell += char;
    }
  }
  row.push(cell.trim());
  if (row.some(Boolean)) rows.push(row);
  return rows;
}

function csvEscape(value) {
  const text = String(value ?? "");
  return /[",\n\r]/.test(text) ? `"${text.replaceAll('"', '""')}"` : text;
}

function cleanImportText(value) {
  return String(value ?? "").replace(/\u00a0/g, " ").replace(/\s+/g, " ").trim();
}

function normalizeHeaderKey(value) {
  return value.toLowerCase().replace(/[^a-z0-9]+/g, "");
}

function normalizedImportRow(row) {
  return Object.fromEntries(Object.entries(row).map(([key, value]) => [normalizeHeaderKey(key), cleanImportText(value)]));
}

function valueFromRow(row, aliases) {
  const normalized = normalizedImportRow(row);
  for (const alias of aliases) {
    const value = normalized[normalizeHeaderKey(alias)];
    if (value) return value;
  }
  const aliasKeys = aliases.map(normalizeHeaderKey).filter((alias) => alias.length >= 5);
  const fuzzyMatch = Object.entries(normalized).find(([key, value]) => value && aliasKeys.some((alias) => key.includes(alias) || alias.includes(key)));
  return fuzzyMatch?.[1] ?? "";
}

const STREET_SUFFIX_CANONICAL = {
  avenue: "avenue",
  ave: "avenue",
  boulevard: "boulevard",
  blvd: "boulevard",
  court: "court",
  ct: "court",
  drive: "drive",
  dr: "drive",
  lane: "lane",
  ln: "lane",
  place: "place",
  pl: "place",
  road: "road",
  rd: "road",
  street: "street",
  st: "street",
  terrace: "terrace",
  ter: "terrace",
  way: "way",
};

function cleanAddressText(value) {
  const tokens = cleanImportText(value).replace(/\s+,/g, ",").replace(/,+/g, ",").replace(/[,\s;:]+$/g, "").trim().split(" ");
  const cleaned = [];
  for (const token of tokens) {
    const plain = token.toLowerCase().replace(/[^a-z]/g, "");
    const previousPlain = (cleaned[cleaned.length - 1] ?? "").toLowerCase().replace(/[^a-z]/g, "");
    if (STREET_SUFFIX_CANONICAL[plain] && STREET_SUFFIX_CANONICAL[plain] === STREET_SUFFIX_CANONICAL[previousPlain]) continue;
    cleaned.push(token);
  }
  return cleaned.join(" ");
}

const MLS_CITY_CODE_BY_CITY = {
  "coral springs": ["CORALSPG", "CORALSPR"],
  "coconut creek": ["COCOCRK"],
  "cooper city": ["COOPERCI"],
  "dania beach": ["DANIABCH", "DANIA"],
  davie: ["DAVIE"],
  "deerfield beach": ["DEERFLD", "DEERFIELD"],
  "fort lauderdale": ["FORTLAUD", "FTLAUD", "FTL"],
  hallandale: ["HALLAND"],
  "hallandale beach": ["HALLAND", "HALLBCH", "HALLNDLE"],
  "hillsboro beach": ["HILLSBRO"],
  homestead: ["HOMESTD"],
  hollywood: ["HOLLYWD", "HOLLYWOOD"],
  lauderhill: ["LAUDHILL"],
  "lauderdale by the sea": ["LAUDBSEA"],
  "lauderdale lakes": ["LAUDLAKE"],
  "lighthouse point": ["LHPOINT"],
  margate: ["MARGATE"],
  miramar: ["MIRAMAR"],
  "north lauderdale": ["NLAUDER"],
  "oakland park": ["OAKLPARK", "OAKPARK", "OAKLAND"],
  parkland: ["PARKLAND"],
  "pembroke park": ["PEMBPARK"],
  "pembroke pines": ["PEMBPINE", "PEMBROKE"],
  plantation: ["PLANTATN", "PLANTATION"],
  "pompano beach": ["POMPANO", "POMPANOBCH"],
  sunrise: ["SUNRISE"],
  tamarac: ["TAMARAC"],
  weston: ["WESTON"],
  "west park": ["WSTPRK", "WESTPARK"],
  "wilton manors": ["WILTONMN"],
};

function cleanStreetAddressForLocation(address, city = "", state = "FL", zip = "") {
  let cleaned = cleanAddressText(address);
  const cityText = cleanAddressText(city);
  const stateText = cleanAddressText(state).toUpperCase().replace("FLORIDA", "FL") || "FL";
  const zipText = cleanAddressText(zip);
  const removableParts = [
    zipText,
    stateText,
    stateText === "FL" ? "Florida" : "",
    ...(MLS_CITY_CODE_BY_CITY[cityText.toLowerCase()] ?? []),
    cityText,
  ].filter(Boolean);

  for (let pass = 0; pass < 4; pass += 1) {
    const before = cleaned;
    for (const part of removableParts) {
      cleaned = cleaned
        .replace(new RegExp(`(?:\\s*,\\s*|\\s+)${part.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}\\.?$`, "i"), "")
        .replace(new RegExp(`^${part.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}\\s*,\\s*`, "i"), "")
        .trim();
    }
    cleaned = cleanAddressText(cleaned);
    if (cleaned === before) break;
  }

  return cleaned;
}

function numberFromText(value) {
  const text = String(value ?? "").replaceAll(",", "");
  return Number(text.match(/-?\d+(?:\.\d+)?/)?.[0] ?? "") || 0;
}

const aliases = {
  mlsId: ["mls id", "mls number", "mls #", "mls#"],
  streetNumber: ["street number"],
  compassPoint: ["compass point", "direction"],
  streetName: ["street name"],
  streetSuffix: ["street suffix", "street type", "suffix"],
  address: ["property address", "street address", "address"],
  city: ["city", "city name"],
  county: ["county"],
  state: ["state"],
  zip: ["zip", "zip code"],
  apn: ["apn", "folio number", "parcel number"],
  listPrice: ["list price", "current list price"],
  beds: ["beds", "bedrooms", "#beds"],
  baths: ["baths", "bathrooms", "#fbaths"],
  halfBaths: ["#hbaths", "half baths"],
  sqft: ["sqft", "sqft liv area", "square footage"],
  dom: ["dom", "agent days on market"],
  agentName: ["list agent name", "listing agent name", "listing agent's name"],
  agentEmail: ["list agent email", "agent email address", "listing agent email"],
  agentPhone: ["list agent phone", "agent phone", "agent phone number"],
  brokerage: ["office name", "brokerage", "listing office name"],
  legalDescription: ["legal description"],
  remarks: ["remarks", "public remarks"],
  brokerRemarks: ["broker remarks", "private remarks"],
  status: ["status"],
};

function countyFromSouthFlorida(city = "", zip = "") {
  const cityKey = city.toLowerCase().trim();
  if (["miramar", "dania beach", "hollywood", "pompano beach", "fort lauderdale"].includes(cityKey)) return "Broward";
  if (["homestead", "miami", "hialeah"].includes(cityKey)) return "Miami-Dade";
  if (zip.startsWith("333")) return "Broward";
  if (zip.startsWith("331")) return "Miami-Dade";
  return "";
}

function extractListingContactFromText(text) {
  const joined = text.replace(/\s+/g, " ").trim();
  const labelIndex = joined.search(/(?:offers?\s+to|submit\s+(?:all\s+)?offers?\s+(?:via|to)|please\s+submit\s+(?:all\s+)?offers?\s+to|email\s+offers?\s+to|listing\s+agent|list\s+agent)/i);
  const windowText = labelIndex >= 0 ? joined.slice(Math.max(0, labelIndex), labelIndex + 700) : joined.slice(0, 700);
  const email = windowText.match(/[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/i)?.[0] ?? "";
  const phone = windowText.match(/(?:\+?1[\s.-]?)?(?:\(?\d{3}\)?[\s.-]?)\d{3}[\s.-]?\d{4}/)?.[0] ?? "";
  const submissionUrl = windowText.match(/https?:\/\/(?:www\.)?mlsoffers\.com\/[^\s"'<>]+/i)?.[0] ?? "";
  return { email, phone, submissionUrl };
}

function propertyFromRecord(row) {
  const streetPartsAddress = [
    valueFromRow(row, aliases.streetNumber),
    valueFromRow(row, aliases.compassPoint),
    valueFromRow(row, aliases.streetName),
    valueFromRow(row, aliases.streetSuffix),
  ].filter(Boolean).join(" ");
  const fullAddress = valueFromRow(row, aliases.address) || streetPartsAddress;
  const city = valueFromRow(row, aliases.city);
  const zip = valueFromRow(row, aliases.zip);
  const state = valueFromRow(row, aliases.state) || "FL";
  const brokerRemarks = valueFromRow(row, aliases.brokerRemarks);
  const contact = extractListingContactFromText(brokerRemarks);
  return {
    mlsId: valueFromRow(row, aliases.mlsId),
    address: cleanStreetAddressForLocation(fullAddress, city, state, zip),
    city,
    county: valueFromRow(row, aliases.county) || countyFromSouthFlorida(city, zip),
    state,
    zip,
    apn: valueFromRow(row, aliases.apn),
    listPrice: numberFromText(valueFromRow(row, aliases.listPrice)),
    beds: numberFromText(valueFromRow(row, aliases.beds)),
    baths: numberFromText(valueFromRow(row, aliases.baths)) + numberFromText(valueFromRow(row, aliases.halfBaths)) * 0.5,
    sqft: numberFromText(valueFromRow(row, aliases.sqft)),
    dom: numberFromText(valueFromRow(row, aliases.dom)),
    agentName: valueFromRow(row, aliases.agentName),
    agentEmail: valueFromRow(row, aliases.agentEmail) || contact.email,
    agentPhone: valueFromRow(row, aliases.agentPhone) || contact.phone,
    brokerage: valueFromRow(row, aliases.brokerage),
    legalDescription: valueFromRow(row, aliases.legalDescription),
    offerSubmissionUrl: contact.submissionUrl,
    remarks: [valueFromRow(row, aliases.remarks), brokerRemarks].filter(Boolean).join("\n\n"),
  };
}

function importIssues(property) {
  const checks = [
    [property.address, "Address"],
    [property.city, "City"],
    [property.county, "County"],
    [property.apn, "APN / Folio"],
    [property.listPrice > 0, "List price"],
    [property.agentName, "Listing agent"],
    [property.agentEmail, "Agent email"],
    [property.agentPhone, "Agent phone"],
    [property.brokerage, "Brokerage"],
    [property.legalDescription, "Legal description"],
  ];
  return checks.filter(([passes]) => !passes).map(([, label]) => label);
}

function leadIssues(property) {
  const checks = [
    [property.address, "Address"],
    [property.city, "City"],
    [property.county, "County"],
    [property.listPrice > 0, "List price"],
    [property.mlsId, "MLS ID"],
  ];
  return checks.filter(([passes]) => !passes).map(([, label]) => label);
}

function sendIssues(property) {
  const sendChecks = [
    [property.address, "Address"],
    [property.county, "County"],
    [property.listPrice > 0, "List price"],
    [property.agentName, "Listing agent"],
    [property.agentEmail, "Agent email"],
  ];
  const contractOnly = importIssues(property).filter((issue) => !["Address", "County", "List price", "Listing agent", "Agent email"].includes(issue));
  return [...new Set([...sendChecks.filter(([passes]) => !passes).map(([, label]) => label), ...contractOnly])];
}

function rowFromCsv(csv) {
  const [headers, record] = parseCsvRows(csv);
  return Object.fromEntries(headers.map((header, index) => [header, record[index] ?? ""]));
}

const dealDeskLeadCsv = [
  ["MLS#", "MLS", "Street Number", "Compass Point", "Street Name", "Unit Number", "City Name", "Zip Code", "#Beds", "#FBaths", "#HBaths", "SqFt Liv Area", "List Price", "DOM", "Status", "Remarks", "Broker Remarks"].join(","),
  [
    "A11984361",
    "Southeast Florida Regional",
    "222",
    "SW",
    "7th St",
    "",
    "Dania Beach",
    "33004",
    "3",
    "2",
    "0",
    "1418",
    "750000",
    "19",
    "Active",
    "Fully renovated charming beach cottage.",
    "Offers to offers@example-broker.com. Offer submission link https://www.mlsoffers.com/propertysearch.php?mls=A11984361",
  ].map(csvEscape).join(","),
].join("\n");

const enrichedCsv = [
  ["MLS Number", "Street Address", "City", "County", "Zip Code", "Folio Number", "List Price", "Bedrooms", "Bathrooms", "Square Footage", "Agent Days on Market", "List Agent Name", "Agent Email Address", "List Agent Phone", "Office Name", "Legal Description"].join(","),
  ["F10494668", "1012 N Ocean Boulevard Boulevard #204,", "Pompano Beach", "Broward County", "33062", "484330ab0110", "749900", "2", "2", "1250", "408", "Example Agent", "agent@example-broker.com", "555-010-0188", "Example Brokerage", "UNIT 204 OCEAN CONDO ACCORDING TO THE DECLARATION THEREOF"].map(csvEscape).join(","),
].join("\n");

const westParkCodeCsv = [
  ["MLS Number", "Street Address", "City Name", "Zip Code", "Current List Price"].join(","),
  ["A12000000", "3601 44th Ave, WSTPRK FL", "West Park", "33023", "357000"].map(csvEscape).join(","),
].join("\n");

const leadProperty = propertyFromRecord(rowFromCsv(dealDeskLeadCsv));
const enrichedProperty = propertyFromRecord(rowFromCsv(enrichedCsv));
const westParkProperty = propertyFromRecord(rowFromCsv(westParkCodeCsv));

assert(leadProperty.address === "222 SW 7th St", "DealDesk split address parsed", leadProperty.address);
assert(leadProperty.county === "Broward", "DealDesk county inferred", leadProperty.county);
assert(leadProperty.agentEmail === "offers@example-broker.com", "Broker remarks offer email extracted", leadProperty.agentEmail);
assert(Boolean(leadProperty.offerSubmissionUrl), "MLS Offers link extracted", leadProperty.offerSubmissionUrl);
assert(leadIssues(leadProperty).length === 0, "DealDesk row is lead-ready", leadIssues(leadProperty).join(", ") || "no lead issues");
assert(sendIssues(leadProperty).includes("APN / Folio") && sendIssues(leadProperty).includes("Legal description"), "DealDesk row is blocked from sending until enriched", sendIssues(leadProperty).join(", "));

assert(enrichedProperty.address === "1012 N Ocean Boulevard #204", "Duplicate street suffix and trailing comma cleaned", enrichedProperty.address);
assert(westParkProperty.address === "3601 44th Ave", "MLS city code stripped from street address", westParkProperty.address);
assert(importIssues(enrichedProperty).length === 0, "Enriched row has contract fields", importIssues(enrichedProperty).join(", ") || "no contract issues");
assert(sendIssues(enrichedProperty).length === 0, "Enriched row is send-ready", sendIssues(enrichedProperty).join(", ") || "no send issues");

for (const check of checks) {
  console.log(`${check.ok ? "PASS" : "FAIL"} ${check.label} - ${check.detail}`);
}

const failures = checks.filter((check) => !check.ok);
if (failures.length) {
  console.error(`\nImport regression failed with ${failures.length} issue${failures.length === 1 ? "" : "s"}.`);
  process.exit(1);
}

console.log(`\nImport regression passed: ${checks.length} checks.`);
