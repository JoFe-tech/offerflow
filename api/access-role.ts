import type { IncomingMessage, ServerResponse } from "node:http";
import { accessRoleFromAuthorization, hostedAccessConfigured } from "../src/server/accessControl.js";

export default function handler(request: IncomingMessage, response: ServerResponse) {
  const configured = hostedAccessConfigured();
  const role = configured ? accessRoleFromAuthorization(request.headers.authorization) : "admin";

  if (!role) {
    response.statusCode = 401;
    response.setHeader("Content-Type", "application/json");
    response.end(JSON.stringify({ ok: false, configured, message: "OfferFlow access login is required." }));
    return;
  }

  response.setHeader("Content-Type", "application/json");
  response.setHeader("Cache-Control", "no-store");
  response.end(JSON.stringify({
    ok: true,
    configured,
    role,
    message: role === "partner" ? "Partner send-only access confirmed." : "Admin access confirmed.",
  }));
}
