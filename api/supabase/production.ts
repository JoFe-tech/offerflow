import type { IncomingMessage, ServerResponse } from "node:http";
import { handleSupabaseProductionBridge } from "../../src/server/offerflowBridge.js";

export default function handler(request: IncomingMessage, response: ServerResponse) {
  return handleSupabaseProductionBridge(request, response);
}
