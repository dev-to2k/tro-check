import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";
import { ActionRegistry } from "../runtime/actions.js";
import { AgentNetwork, validateNetwork } from "../runtime/kernel.js";
import { registerActions as registerBridgeActions } from "../bridge/bridge-actions.js";
import { registerActions } from "../site-actions.js";

const readJson = async (path) => JSON.parse(await readFile(new URL(path, import.meta.url), "utf8"));
const SCOPE = { base: "http://localhost:8080", network: "tro_check" };

function catalogOf(register) {
  const registry = new ActionRegistry();
  register({ register: registry.register.bind(registry, SCOPE) });
  return registry.catalog(SCOPE);
}

test("the published network passes the runtime's validator", async () => {
  const network = new AgentNetwork(await readJson("../tro_check.network.json"), "tro_check");
  assert.deepEqual(validateNetwork(network).errors, []);
  assert.equal(network.findFrontMan(), "tenant_desk");
});

test("the page registers exactly the actions in the manifest, none irreversible", async () => {
  const manifest = await readJson("../agent-manifest.json");
  const catalog = catalogOf(registerActions);
  assert.deepEqual(catalog.map((entry) => entry.name).sort(), [...manifest.actions.agentTools].sort());
  assert.ok(catalog.every((entry) => entry.availability === "local-only"));
  assert.ok(catalog.every((entry) => ["read", "write"].includes(entry.effect)));
});

test("other sites get only the bill check, as a read", () => {
  const definitions = [];
  registerBridgeActions({ register: (definition) => definitions.push(definition) });
  assert.deepEqual(definitions.map((definition) => definition.name), ["check_bill"]);
  assert.equal(definitions[0].effect, "read");
});
