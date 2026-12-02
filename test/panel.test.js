import { test } from 'node:test';
import assert from 'node:assert/strict';
import { TRIGGER_KEYS } from '../src/panel.js';
import { setupPanel } from './helpers.js';

test('configure subscribes to the states of the configured root', async () => {
  const { client } = await setupPanel({ mqtt_root: 'paradox' });
  assert.deepEqual(client.subscriptions, ['paradox/states/#', 'paradox/interface/availability']);
});

test('PAI states become Gladys states', async () => {
  const { gladys, feed } = await setupPanel();
  await feed('states/partitions/Area_1/current_state', 'armed_away');
  const ids = gladys.externalIds('partition', 'Area_1');
  assert.equal(gladys.fake.lastState(ids.feature('armed')), 1);
  assert.equal(
    gladys.fake.lastState(ids.feature('state')).text ?? gladys.fake.lastState(ids.feature('state')),
    'armed_away',
  );
  await feed('states/zones/Front_Door/open', 'True');
  assert.equal(gladys.fake.lastState(gladys.externalIds('zone', 'Front_Door').feature('open')), 1);
});

test('the first value seen fires no scene event, a change does', async () => {
  const { gladys, feed } = await setupPanel();
  assert.equal(gladys.fake.sceneEvents.length, 0);
  await feed('states/partitions/Area_1/current_state', 'triggered');
  const keys = gladys.fake.sceneEvents.map((e) => e.key);
  assert.deepEqual(keys, [TRIGGER_KEYS.PARTITION_STATE_CHANGED, TRIGGER_KEYS.ALARM_TRIGGERED]);
  const [changed] = gladys.fake.sceneEvents;
  assert.equal(changed.data.device, gladys.externalIds('partition', 'Area_1').device);
  assert.equal(changed.data.previous_state, 'disarmed');
});

test('a zone tamper fires zone_tamper once', async () => {
  const { gladys, feed } = await setupPanel();
  await feed('states/zones/Front_Door/tamper', 'True');
  await feed('states/zones/Front_Door/tamper', 'True');
  await feed('states/zones/Front_Door/tamper', 'False');
  assert.deepEqual(
    gladys.fake.sceneEvents.map((e) => e.key),
    [TRIGGER_KEYS.ZONE_TAMPER],
  );
});

test('switching a partition sends the configured arming mode, then disarm', async () => {
  const { gladys, panel, client } = await setupPanel({ arm_mode: 'arm_stay' });
  const device = gladys.externalIds('partition', 'Area_1').device;
  panel.setValue(device, 1);
  panel.setValue(device, 0);
  assert.deepEqual(client.published, [
    ['paradox/control/partitions/Area_1', 'arm_stay'],
    ['paradox/control/partitions/Area_1', 'disarm'],
  ]);
});

test('switching an output sends on/off, an unknown device is refused', async () => {
  const { gladys, panel, client } = await setupPanel();
  panel.setValue(gladys.externalIds('output', 'Siren').device, 1);
  assert.deepEqual(client.published, [['paradox/control/outputs/Siren', 'on']]);
  assert.throws(
    () => panel.setValue(gladys.externalIds('zone', 'Front_Door').device, 1),
    /No command/,
  );
});

test('commands fail loudly when the broker is down', async () => {
  const { panel, client } = await setupPanel();
  client.connected = false;
  assert.throws(() => panel.disarmPartition('Area_1'), /not connected/);
});

test('without a broker address nothing is started', () => {
  const calls = [];
  const gladys = {};
  return import('../src/panel.js').then(async ({ Panel }) => {
    const { normalizeConfig } = await import('../src/config.js');
    const panel = new Panel(gladys, { createClient: () => calls.push(1) });
    panel.configure(normalizeConfig());
    assert.equal(calls.length, 0);
    assert.equal(panel.connected, false);
  });
});
