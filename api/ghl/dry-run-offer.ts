import type { IncomingMessage, ServerResponse } from "node:http";
import { handleGhlDryRunOffer } from "../../src/server/offerflowBridge.js";

export default function handler(request: IncomingMessage, response: ServerResponse) {
  return handleGhlDryRunOffer(request, response);
}
