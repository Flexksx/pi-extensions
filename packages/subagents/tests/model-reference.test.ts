import assert from "node:assert/strict";
import { test } from "node:test";

import { create, format, parse } from "../src/core/models/domain/model.ts";

test("a model reference renders the provider and model ID", () => {
  const reference = create("provider", "model");

  assert.equal(format(reference), "provider/model");
});

test("a model reference rejects an invalid provider", () => {
  assert.throws(() => {
    return create("provider/extra", "model");
  }, RangeError);
});

test("a model reference rejects a blank model ID", () => {
  assert.throws(() => {
    return create("provider", " ");
  }, RangeError);
});

test("a model reference parses the provider and model ID", () => {
  const reference = parse("provider/model");

  assert.deepEqual(reference, { provider: "provider", id: "model" });
});

test("a model reference preserves a namespaced model ID", () => {
  const reference = parse("openrouter/deepseek/deepseek-v4-flash");

  assert.deepEqual(reference, { provider: "openrouter", id: "deepseek/deepseek-v4-flash" });
});

test("a model reference rejects a string without a separator", () => {
  assert.throws(() => {
    return parse("model");
  }, RangeError);
});
