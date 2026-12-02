import { test } from 'node:test';
import assert from 'node:assert/strict';
import { PanelModel, isArmedState, parseBoolean } from '../src/paradox.js';

test('a partition state is tracked and reports the previous one', () => {
  const model = new PanelModel('paradox');
  const first = model.apply('paradox/states/partitions/Area_1/current_state', 'disarmed');
  assert.deepEqual(first, {
    kind: 'partitions',
    name: 'Area_1',
    prop: 'current_state',
    value: 'disarmed',
    previous: undefined,
  });
  const second = model.apply('paradox/states/partitions/Area_1/current_state', 'Armed_Away');
  assert.equal(second.value, 'armed_away');
  assert.equal(second.previous, 'disarmed');
  assert.equal(model.apply('paradox/states/partitions/Area_1/current_state', 'armed_away'), null);
});

test('zones and outputs parse booleans', () => {
  const model = new PanelModel('paradox');
  assert.equal(model.apply('paradox/states/zones/Door/open', 'True').value, true);
  assert.equal(model.apply('paradox/states/zones/Door/tamper', 'False').value, false);
  assert.equal(model.apply('paradox/states/outputs/Siren/on', 'true').value, true);
  assert.equal(Object.keys(model.zones.get('Door')).length, 2);
});

test('unfollowed properties still register the element, other topics are ignored', () => {
  const model = new PanelModel('home/alarm');
  assert.equal(model.apply('home/alarm/states/zones/Hall/alarm', 'False'), null);
  assert.ok(model.zones.has('Hall'));
  assert.equal(model.apply('paradox/states/zones/Other/open', 'True'), null);
  assert.equal(model.apply('home/alarm/states/system/troubles', 'x'), null);
  assert.equal(model.apply('home/alarm/states/zones/Hall/open/extra', 'x'), null);
  assert.ok(!model.zones.has('Other'));
});

test('availability and control topics follow the root', () => {
  const model = new PanelModel('home/alarm');
  model.apply('home/alarm/interface/availability', 'online');
  assert.equal(model.available, true);
  assert.equal(model.controlTopic('partitions', 'Area_1'), 'home/alarm/control/partitions/Area_1');
  assert.equal(model.statesTopic, 'home/alarm/states/#');
});

test('armed states', () => {
  assert.equal(isArmedState('disarmed'), false);
  assert.equal(isArmedState('armed_home'), true);
  assert.equal(isArmedState('pending'), true);
  assert.equal(parseBoolean('False'), false);
});
