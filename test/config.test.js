import { test } from 'node:test';
import assert from 'node:assert/strict';
import { normalizeConfig, DEFAULT_CONFIG } from '../src/config.js';

test('normalizeConfig returns the defaults when called with no argument', () => {
  assert.deepEqual(normalizeConfig(), DEFAULT_CONFIG);
});

test('normalizeConfig coerces and cleans what the form sends', () => {
  const config = normalizeConfig({
    mqtt_host: ' 192.168.1.20 ',
    mqtt_port: '1884',
    mqtt_root: '/home/paradox/',
    arm_mode: 'arm_stay',
  });
  assert.equal(config.mqtt_host, '192.168.1.20');
  assert.equal(config.mqtt_port, 1884);
  assert.equal(config.mqtt_root, 'home/paradox');
  assert.equal(config.arm_mode, 'arm_stay');
});

test('normalizeConfig falls back on invalid values', () => {
  const config = normalizeConfig({ mqtt_port: 'abc', mqtt_root: '/', arm_mode: 'boom' });
  assert.equal(config.mqtt_port, 1883);
  assert.equal(config.mqtt_root, 'paradox');
  assert.equal(config.arm_mode, 'arm');
});
