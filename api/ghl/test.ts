import type { IncomingMessage, ServerResponse } from "node:http";
import { handleGhlTest } from "../../src/server/offerflowBridge.js";

export default function handler(request: IncomingMessage, response: ServerResponse) {
  return handleGhlTest(request, response);
}
