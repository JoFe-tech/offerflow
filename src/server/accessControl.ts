/* global process */

export type OfferFlowAccessRole = "admin" | "partner";

type AccessCredential = {
  username: string;
  password: string;
  role: OfferFlowAccessRole;
};

function envValue(name: string) {
  return process.env[name]?.trim() ?? "";
}

export function timingSafeEqualText(left: string, right: string) {
  if (left.length !== right.length) return false;
  let diff = 0;
  for (let index = 0; index < left.length; index += 1) {
    diff |= left.charCodeAt(index) ^ right.charCodeAt(index);
  }
  return diff === 0;
}

function decodeBase64(value: string) {
  const decoder = globalThis.atob;
  if (typeof decoder === "function") return decoder(value);
  return Buffer.from(value, "base64").toString("utf8");
}

export function parseBasicAuthorization(header: string | null | undefined) {
  if (!header?.startsWith("Basic ")) return null;
  try {
    const decoded = decodeBase64(header.slice("Basic ".length));
    const separatorIndex = decoded.indexOf(":");
    if (separatorIndex < 0) return null;
    return {
      username: decoded.slice(0, separatorIndex),
      password: decoded.slice(separatorIndex + 1),
    };
  } catch {
    return null;
  }
}

function partnerCredentialsFromList(raw: string): AccessCredential[] {
  return raw
    .split(/[\n,]+/)
    .map((entry) => entry.trim())
    .filter(Boolean)
    .map((entry) => {
      const equalIndex = entry.indexOf("=");
      const colonIndex = entry.indexOf(":");
      const separatorIndex = equalIndex >= 0 && colonIndex >= 0 ? Math.min(equalIndex, colonIndex) : Math.max(equalIndex, colonIndex);
      if (separatorIndex <= 0) return null;
      const username = entry.slice(0, separatorIndex).trim();
      const password = entry.slice(separatorIndex + 1).trim();
      if (!username || !password) return null;
      return { username, password, role: "partner" as const };
    })
    .filter(Boolean) as AccessCredential[];
}

export function offerFlowAccessCredentials() {
  const credentials: AccessCredential[] = [];
  const adminUsername = envValue("OFFERFLOW_ACCESS_USER");
  const adminPassword = envValue("OFFERFLOW_ACCESS_PASSWORD");
  if (adminUsername && adminPassword) {
    credentials.push({ username: adminUsername, password: adminPassword, role: "admin" });
  }

  const partnerUsername = envValue("OFFERFLOW_PARTNER_ACCESS_USER");
  const partnerPassword = envValue("OFFERFLOW_PARTNER_ACCESS_PASSWORD");
  if (partnerUsername && partnerPassword) {
    credentials.push({ username: partnerUsername, password: partnerPassword, role: "partner" });
  }
  credentials.push(...partnerCredentialsFromList(envValue("OFFERFLOW_PARTNER_ACCESS_USERS")));
  return credentials;
}

export function hostedAccessConfigured() {
  return offerFlowAccessCredentials().some((credential) => credential.role === "admin");
}

export function accessRoleFromAuthorization(header: string | null | undefined): OfferFlowAccessRole | null {
  const parsed = parseBasicAuthorization(header);
  if (!parsed) return null;
  const credential = offerFlowAccessCredentials().find((candidate) =>
    timingSafeEqualText(parsed.username, candidate.username) &&
    timingSafeEqualText(parsed.password, candidate.password),
  );
  return credential?.role ?? null;
}
