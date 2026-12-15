import assert from "node:assert/strict";
import { test } from "node:test";

import { ModelReference } from "../src/core/models/model.ts";

test("a model reference renders the provider and the full model name", () => {
  const reference = new ModelReference({ provider: "openrouter", modelName: "vendor/model" });

  assert.equal(String(reference), "openrouter/vendor/model");
});

test("a model reference rejects an invalid provider", () => {
  assert.throws(() => {
    return new ModelReference({ provider: "provider/extra", modelName: "model" });
  }, RangeError);
});

test("a model reference rejects a blank model name", () => {
  assert.throws(() => {
    return new ModelReference({ provider: "provider", modelName: " " });
  }, RangeError);
});

test("a model reference parses at the first slash", () => {
  const reference = ModelReference.parse("openrouter/vendor/model");

  assert.equal(reference.provider, "openrouter");
  assert.equal(reference.modelName, "vendor/model");
});

test("a model reference rejects a string without a separator", () => {
  assert.throws(() => {
    return ModelReference.parse("model");
  }, RangeError);
});
