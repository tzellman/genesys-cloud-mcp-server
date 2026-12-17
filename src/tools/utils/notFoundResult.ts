import type { CallToolResult } from "@modelcontextprotocol/sdk/types.js";
import { errorResult } from "./errorResult.js";

/**
 * An error result for an answer that the requested thing does not exist, as
 * opposed to a failure to reach Genesys Cloud. When `errorKindMetaKey` is set,
 * the result carries `_meta: { [errorKindMetaKey]: "not_found" }` so a client
 * can tell the two apart without reading the message. Without a key it is
 * exactly `errorResult(errorMessage)`.
 */
export function notFoundResult(
  errorMessage: string,
  errorKindMetaKey: string | undefined,
): CallToolResult {
  const result = errorResult(errorMessage);
  if (!errorKindMetaKey) {
    return result;
  }

  return { ...result, _meta: { [errorKindMetaKey]: "not_found" } };
}
