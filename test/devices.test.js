import { test } from 'node:test';
import assert from 'node:assert/strict';
import { DEVICE_FEATURE_CATEGORIES } from '@gladysassistant/integration-sdk';
import { createFakeGladys } from '@gladysassistant/integration-sdk/testing';
import { buildDiscoveredDevices, isMotionZone, resolveDevice } from '../src/devices/index.js';
import { setupPanel } from './helpers.js';

test('Gladys accepts the discovery payload built from the panel', async () => {
  const { panel } = await setupPanel();
  const gladys = createFakeGladys();
  const devices = buildDiscoveredDevices(gladys, panel.model);
  assert.equal(devices.length, 4);
  await gladys.publishDiscoveredDevices(devices);
  assert.equal(gladys.fake.discoveredDevices.length, 4);
});

test('every feature carries the columns Gladys needs to create it', async () => {
  const { panel } = await setupPanel();
  for (const device of buildDiscoveredDevices(createFakeGladys(), panel.model)) {
    for (const feature of device.features) {
      for (const key of ['name', 'min', 'max', 'read_only', 'has_feedback']) {
        assert.notEqual(feature[key], undefined, `${feature.external_id}: ${key}`);
      }
      assert.ok(feature.min <= feature.max);
    }
  }
});

test('zones are told apart: motion by name, opening otherwise', async () => {
  const { panel } = await setupPanel();
  const devices = buildDiscoveredDevices(createFakeGladys(), panel.model);
  const category = (name) => devices.find((d) => d.name === name).features[0].category;
  assert.equal(category('Paradox Hall Motion'), DEVICE_FEATURE_CATEGORIES.MOTION_SENSOR);
  assert.equal(category('Paradox Front Door'), DEVICE_FEATURE_CATEGORIES.OPENING_SENSOR);
  assert.equal(isMotionZone('Salon_Mouvement'), true);
});

test('a device resolves back to its element', () => {
  const gladys = createFakeGladys();
  const id = gladys.externalIds('partition', 'Area_1').device;
  assert.deepEqual(resolveDevice(gladys, id), { kind: 'partitions', name: 'Area_1' });
  assert.equal(resolveDevice(gladys, 'ext:other:thing'), null);
});
