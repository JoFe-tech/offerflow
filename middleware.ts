import { accessRoleFromAuthorization, hostedAccessConfigured } from "./src/server/accessControl.js";

const REALM = "OfferFlow";

function unauthorized() {
  return new Response("OfferFlow is private.", {
    status: 401,
    headers: {
      "WWW-Authenticate": `Basic realm="${REALM}", charset="UTF-8"`,
      "Cache-Control": "no-store",
    },
  });
}

export default function middleware(request: Request) {
  if (!hostedAccessConfigured()) return;

  const role = accessRoleFromAuthorization(request.headers.get("authorization"));
  if (!role) return unauthorized();
}

export const config = {
  matcher: ["/((?!_vercel/insights|favicon.ico).*)"],
};
