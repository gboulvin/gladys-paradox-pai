// -----------------------------------------------------------------------------
// Gladys devices built from the elements PAI publishes:
//   - partition : "armed" switch (arm / disarm) + "state" text;
//   - zone      : open or motion sensor + tamper sensor;
//   - output    : on/off switch of a PGM output.
// External ids are built from the NAME PAI gives the element: renaming an
// element in PAI creates a new device in Gladys, as the documentation says.
// -----------------------------------------------------------------------------

import { DEVICE_FEATURE_CATEGORIES, DEVICE_FEATURE_TYPES } from '@gladysassistant/integration-sdk';
import { isArmedState } from '../paradox.js';

export const DEVICE_TYPES = { partitions: 'partition', zones: 'zone', outputs: 'output' };

export const FEATURES = {
  ARMED: 'armed',
  STATE: 'state',
  OPEN: 'open',
  TAMPER: 'tamper',
  ON: 'on',
};

// A zone whose name says so is a motion detector, otherwise an opening sensor.
const MOTION_NAME = /motion|mouvement|pir|radar|presence|présence|bewegung|movimiento/i;
export const isMotionZone = (name) => MOTION_NAME.test(name.replace(/_/g, ' '));

const switchFeature = (ids, key, name) => ({
  name,
  external_id: ids.feature(key),
  category: DEVICE_FEATURE_CATEGORIES.SWITCH,
  type: DEVICE_FEATURE_TYPES.SWITCH.BINARY,
  min: 0,
  max: 1,
  read_only: false,
  has_feedback: true,
  keep_history: true,
});

const sensorFeature = (ids, key, name, category) => ({
  name,
  external_id: ids.feature(key),
  category,
  type: DEVICE_FEATURE_TYPES.SENSOR.BINARY,
  min: 0,
  max: 1,
  read_only: true,
  has_feedback: false,
  keep_history: true,
});

const label = (name) => name.replace(/_/g, ' ');

export function buildDevice(gladys, kind, name) {
  const ids = gladys.externalIds(DEVICE_TYPES[kind], name);
  let features;
  if (kind === 'partitions') {
    features = [
      switchFeature(ids, FEATURES.ARMED, 'Armed'),
      {
        name: 'State',
        external_id: ids.feature(FEATURES.STATE),
        category: DEVICE_FEATURE_CATEGORIES.TEXT,
        type: DEVICE_FEATURE_TYPES.TEXT.TEXT,
        min: 0,
        max: 0,
        read_only: true,
        has_feedback: false,
        keep_history: true,
      },
    ];
  } else if (kind === 'zones') {
    const motion = isMotionZone(name);
    features = [
      sensorFeature(
        ids,
        FEATURES.OPEN,
        motion ? 'Motion' : 'Open',
        motion ? DEVICE_FEATURE_CATEGORIES.MOTION_SENSOR : DEVICE_FEATURE_CATEGORIES.OPENING_SENSOR,
      ),
      sensorFeature(ids, FEATURES.TAMPER, 'Tamper', DEVICE_FEATURE_CATEGORIES.TAMPER),
    ];
  } else {
    features = [switchFeature(ids, FEATURES.ON, 'On/Off')];
  }
  return { name: `Paradox ${label(name)}`, external_id: ids.device, features };
}

/** Discovery payload: one device per element PAI published. */
export function buildDiscoveredDevices(gladys, model) {
  return Object.keys(DEVICE_TYPES).flatMap((kind) =>
    [...model[kind].keys()].map((name) => buildDevice(gladys, kind, name)),
  );
}

/** Which element a Gladys device stands for: `{ kind, name }`, or null. */
export function resolveDevice(gladys, externalId) {
  for (const [kind, type] of Object.entries(DEVICE_TYPES)) {
    const prefix = gladys.externalIds(type, '').device;
    if (externalId.startsWith(prefix) && externalId.length > prefix.length) {
      return { kind, name: externalId.slice(prefix.length) };
    }
  }
  return null;
}

/**
 * Gladys states to publish for a change reported by PAI:
 * `[{ featureId, value }]`, `value` being what `publishState` takes.
 */
export function stateUpdates(gladys, { kind, name, prop, value }) {
  const ids = gladys.externalIds(DEVICE_TYPES[kind], name);
  if (kind === 'partitions') {
    return [
      { featureId: ids.feature(FEATURES.ARMED), value: isArmedState(value) ? 1 : 0 },
      { featureId: ids.feature(FEATURES.STATE), value: { text: value } },
    ];
  }
  if (kind === 'zones') {
    const key = prop === 'tamper' ? FEATURES.TAMPER : FEATURES.OPEN;
    return [{ featureId: ids.feature(key), value: value ? 1 : 0 }];
  }
  return [{ featureId: ids.feature(FEATURES.ON), value: value ? 1 : 0 }];
}
