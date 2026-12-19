import { test } from "node:test";
import assert from "node:assert/strict";
import * as engine from "../dist/index.js";

test("wire version belongs to each record and legacy UTF-8 transfers upgrade once", () => {
  const pet = engine.createPet("猫 🐾", engine.PetSpecies.Cat);
  const legacy = JSON.stringify(pet);
  const current = engine.serializePet(pet);
  assert.equal(JSON.parse(current).saveFormatVersion, 1);
  assert.equal(
    engine.serializePet(engine.deserializePet(legacy).data),
    current,
  );
  assert.equal(
    engine.serializePet(engine.deserializePet(current).data),
    current,
  );
  assert.deepEqual(
    engine.decodePet(Buffer.from(legacy).toString("base64url")).data,
    pet,
  );
  assert.equal(engine.encodePet(pet), Buffer.from(current).toString("base64"));
  assert.deepEqual(JSON.parse(engine.serializePetCollection([pet])), [
    JSON.parse(current),
  ]);
  for (const saveFormatVersion of [2, -1, "1", null, 1.5]) {
    const record = JSON.stringify({ ...pet, saveFormatVersion });
    assert.match(engine.deserializePet(record).error, /version/);
    assert.match(
      engine.deserializePetCollection("[" + current + "," + record + "]").error,
      /index 1.*version/,
    );
    assert.equal(engine.loadAndTick(record).success, false);
    assert.throws(() => engine.serializePet(JSON.parse(record)), /version/);
    assert.throws(() => engine.clonePet(JSON.parse(record)), /version/);
  }
});

test("signature matches the pre-port Node fixture with a Unicode name and key", () => {
  const time = "2026-12-19T17:37:46.743Z";
  const pet = {
    ...engine.createPet(
      "Mochi 猫",
      engine.PetSpecies.Cat,
      engine.PetPersonality.Social,
    ),
    id: "pet_mxup9xx5_p53nszd",
    createdAt: time,
    lastUpdated: time,
  };
  const signature =
    "bc0717d1da0e76a55af0261be6693895d934c5f156a28d0ef1f5fe2f151416ff";
  assert.equal(engine.generatePetSignature(pet, "friend🐱"), signature);
  assert.ok(
    engine.verifyPetSignature(
      { ...pet, signature: signature.toUpperCase() },
      "friend🐱",
    ),
  );
  assert.equal(
    engine.verifyPetSignature(
      { ...pet, signature: "zz".repeat(32) },
      "friend🐱",
    ),
    false,
  );
});
