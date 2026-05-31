import type { IncomingMessage, ServerResponse } from "node:http";
import { handleLocalVault } from "../src/server/offerflowBridge.js";

export default function handler(request: IncomingMessage, response: ServerResponse) {
  return handleLocalVault(request, response);
}
