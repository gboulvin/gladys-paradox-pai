import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { SCENE_ACTIONS } from '../src/scenes.js';
import { setupPanel } from './helpers.js';

const manifest = JSON.parse(
  await readFile(new URL('../gladys-assistant-integration.json', import.meta.url), 'utf8'),
);
const outputsOf = (key) =>
  manifest.scene_actions.find((a) => a.key === key).outputs.map((o) => o.key);

test('arm_partition arms with the chosen mode and returns the declared outputs', async () => {
  const { gladys, panel, config, client } = await setupPanel();
  const device = gladys.externalIds('partition', 'Area_1').device;
  const result = await SCENE_ACTIONS.arm_partition(gladys, {
    fields: { device, mode: 'arm_sleep' },
    panel,
    config,
  });
  assert.deepEqual(client.published, [['paradox/control/partitions/Area_1', 'arm_sleep']]);
  assert.deepEqual(Object.keys(result), outputsOf('arm_partition'));
});

test('arm_partition falls back on the configured mode', async () => {
  const { gladys, panel, config, client } = await setupPanel({ arm_mode: 'arm_stay' });
  const device = gladys.externalIds('partition', 'Area_1').device;
  await SCENE_ACTIONS.arm_partition(gladys, { fields: { device }, panel, config });
  assert.equal(client.published[0][1], 'arm_stay');
});

test('disarm_partition and set_output send their command', async () => {
  const { gladys, panel, config, client } = await setupPanel();
  await SCENE_ACTIONS.disarm_partition(gladys, {
    fields: { device: gladys.externalIds('partition', 'Area_1').device },
    panel,
    config,
  });
  const result = await SCENE_ACTIONS.set_output(gladys, {
    fields: { device: gladys.externalIds('output', 'Siren').device, command: 'pulse' },
    panel,
    config,
  });
  assert.deepEqual(client.published, [
    ['paradox/control/partitions/Area_1', 'disarm'],
    ['paradox/control/outputs/Siren', 'pulse'],
  ]);
  assert.deepEqual(Object.keys(result), outputsOf('set_output'));
});

test('a device of the wrong kind or a wrong command fails the action', async () => {
  const { gladys, panel, config } = await setupPanel();
  await assert.rejects(
    SCENE_ACTIONS.disarm_partition(gladys, {
      fields: { device: gladys.externalIds('zone', 'Front_Door').device },
      panel,
      config,
    }),
    /not a Paradox/,
  );
  await assert.rejects(
    SCENE_ACTIONS.set_output(gladys, {
      fields: { device: gladys.externalIds('output', 'Siren').device, command: 'boom' },
      panel,
      config,
    }),
    /Unknown output command/,
  );
});

test('the scene trigger data only carries declared keys', async () => {
  const { gladys, feed } = await setupPanel();
  await feed('states/partitions/Area_1/current_state', 'triggered');
  await feed('states/zones/Front_Door/tamper', 'True');
  assert.equal(gladys.fake.sceneEvents.length, 3);
  for (const { key, data } of gladys.fake.sceneEvents) {
    const trigger = manifest.scene_triggers.find((t) => t.key === key);
    const declared = [...trigger.fields, ...(trigger.variables ?? [])].map((f) => f.key);
    for (const field of Object.keys(data)) {
      assert.ok(declared.includes(field), `${key}: data.${field} is not declared`);
    }
  }
});
