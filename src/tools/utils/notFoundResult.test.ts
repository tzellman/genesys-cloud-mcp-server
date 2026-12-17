import { describe, expect, test } from "vitest";
import { readErrorKindMetaKey } from "../../createConfigRetriever.js";
import { errorResult } from "./errorResult.js";
import { notFoundResult } from "./notFoundResult.js";

describe("notFoundResult", () => {
  test("is exactly errorResult when no key is given", () => {
    expect(notFoundResult("gone", undefined)).toStrictEqual(
      errorResult("gone"),
    );
  });

  test("adds the not_found verdict under the given key", () => {
    expect(notFoundResult("gone", "example.test/errorKind")).toStrictEqual({
      ...errorResult("gone"),
      _meta: { "example.test/errorKind": "not_found" },
    });
  });
});

describe("readErrorKindMetaKey", () => {
  test("returns the configured key", () => {
    expect(
      readErrorKindMetaKey({ ERROR_KIND_META_KEY: "example.test/errorKind" }),
    ).toBe("example.test/errorKind");
  });

  test.each([
    ["unset", {}],
    ["empty", { ERROR_KIND_META_KEY: "" }],
    ["blank", { ERROR_KIND_META_KEY: "  " }],
  ])("treats an %s value as no key", (_label, env) => {
    expect(readErrorKindMetaKey(env)).toBeUndefined();
  });
});
