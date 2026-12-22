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
import { detect } from "../lib/dossier.ts";
assert.equal(detect("Fișă medicală").kind, "medical");
assert.equal(
  detect("Aviz psihologic valabil până la 01.03.2030").expires,
  "2030-03-01",
);
assert.equal(detect("Carte de identitate").kind, "ci");
assert.equal(detect("Permis de conducere\n5. AB123456").number, "AB123456");
assert.equal(detect("Text neidentificat").kind, "");
import { parsePermit } from "../lib/dossier.ts";
const permit = parsePermit(
  "1. TEST\n2. ANA\n3. 20.10.1999 TEST\n4a. 20.10.2020 4b. 20.10.2030\n4c. SPC TEST\n5. AB111111\n9. AM B1 B",
);
assert.deepEqual(permit, {
  surname: "TEST",
  given_name: "ANA",
  birth: "1999-10-20",
  permitDate: "2020-10-20",
  permitExpires: "2030-10-20",
  permitBy: "SPC TEST",
  permitNo: "AB111111",
  prior: "AM; B1; B",
});
const skoda = { category: "B", vin: "TMBZZZ5EZ12345678" };
assert.equal(vehicleImage(skoda, [], "default"), "/apex/octavia.webp");
for (const entry of [
  { ...skoda, vin: "" },
  { ...skoda, category: "CE" },
])
  assert.equal(vehicleImage(entry, [], "default"), "default");
import { parseCI } from "../lib/identity.ts";
const noisy = parseCI(
  "NUME / NOM / LAST NAME\nȘ N N VA N EEE\nPRENUME / FIRST NAME\nANA\nDOMICILIU / ADRESSE / ADDREȘS N VEI _ PE DE\nJud. CJ Mun. CLUJV// I RN EEE = EEE\nStr. LUNGA Bl. 2 Sc. A Ap. NAN",
);
for (const key of ["surname", "city", "address", "flat"])
  assert.equal(noisy[key], undefined, key);
assert.equal(noisy.street, "LUNGA");
assert.equal(noisy.given_name, "ANA");
const retry = parseCI(
  "SERIA X X NR. 1 2 3 4 5 6\nNUME\nN N EEE\nPRENUME\nANA\nIDROUIONESCU<<ANA<MARIA<<<<",
);
assert.equal(retry.surname, "IONESCU");
assert.equal(retry.ci_number, "123456");
assert.equal(retry.ci_series, "XX");
const med = detect(
  "FIȘĂ MEDICALĂ nr. 458 pentru permis de conducere\nValabilă până la data de 24.03.2031\nINAPT",
);
assert.equal(med.kind, "medical");
assert.equal(med.medicalNumber, "458");
assert.equal(med.expires, "2031-03-24");
assert.equal(med.medicalWarning, true);
assert.equal(detect("Fișa medicală valabilă până la 31.02.2031").expires, "");
