import type { IncomingMessage, ServerResponse } from "node:http";
import { handleGhlSendOffer } from "../../src/server/offerflowBridge.js";

export default function handler(request: IncomingMessage, response: ServerResponse) {
  return handleGhlSendOffer(request, response);
}
