import type { IncomingMessage, ServerResponse } from "node:http";
import { handleLocalSettings } from "../src/server/offerflowBridge.js";

export default function handler(request: IncomingMessage, response: ServerResponse) {
  return handleLocalSettings(request, response);
}
