import type { IncomingMessage, ServerResponse } from "node:http";
import { handleApiHealth } from "../src/server/offerflowBridge.js";

export default function handler(request: IncomingMessage, response: ServerResponse) {
  return handleApiHealth(request, response);
}
