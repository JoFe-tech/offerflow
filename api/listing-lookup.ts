import type { IncomingMessage, ServerResponse } from "node:http";
import { handleListingLookup } from "../src/server/offerflowBridge.js";

export default function handler(request: IncomingMessage, response: ServerResponse) {
  return handleListingLookup(request, response);
}
