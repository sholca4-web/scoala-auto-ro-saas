import assert from "node:assert/strict";
import { isolate } from "../lib/conflict.ts";
import { suggest, vehicleImage } from "../lib/vehicleModel.ts";
const state = { queue: [[1], [2]], conflicts: [{ at: 1 }] };
const saved = isolate(
  state,
  { message: "Conflict de versiune sau acces revocat" },
  "admin",
);
assert.equal(saved.length, 2);
assert.deepEqual(saved[1].batches, [[1], [2]]);
assert.equal(state.queue.length, 2);
assert.throws(() => isolate(state, { message: "Acces suspendat" }, "admin"));

const inputs = { make: { dataset: {} }, model: { dataset: {} } };
const form = { elements: { namedItem: (k) => inputs[k] } };
suggest(form, "TMBZZZ5E000000001");
assert.equal(inputs.model.value, "Octavia III");
inputs.model.value = "Manual";
suggest(form, "WAUZZZ8V000000001");
assert.equal(inputs.model.value, "Manual");
const v = { make: "Test", model: "Exemplu", category: "B" };
const photo = "data:image/webp;base64,abc";
assert.equal(vehicleImage(v, [{ ...v, photo }], "default"), photo);
assert.equal(
  vehicleImage(v, [{ ...v, model: "Altul", photo }], "default"),
  "default",
);
