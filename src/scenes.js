// -----------------------------------------------------------------------------
// Scene actions: commands a scene author places in a scene. Each one is
// declared in the manifest `scene_actions` field and handled here by the same
// `key`; index.js registers them with `gladys.onSceneAction`. The handler
// receives the RESOLVED fields (the device fields hold a device external_id)
// and returns the declared `outputs`. A scene action is never a condition: it
// returns `sent` and the scene author gates on it.
// Scene TRIGGERS are fired by the panel (src/panel.js).
// -----------------------------------------------------------------------------

import { createLogger } from '@gladysassistant/integration-sdk';
import { resolveDevice } from './devices/index.js';
import { ARM_MODES } from './config.js';

const logger = createLogger({ name: 'scenes' });

const OUTPUT_COMMANDS = ['on', 'off', 'pulse'];

function elementOf(gladys, externalId, kind) {
  const element = resolveDevice(gladys, String(externalId ?? ''));
  if (element?.kind !== kind) {
    throw new Error(`The device ${externalId} is not a Paradox ${kind.slice(0, -1)}`);
  }
  return element.name;
}

export const SCENE_ACTIONS = {
  async arm_partition(gladys, { fields, panel, config }) {
    const mode = ARM_MODES.includes(fields.mode) ? fields.mode : config.arm_mode;
    logger.info(`Scene action arm_partition <- ${fields.device} (${mode})`);
    panel.armPartition(elementOf(gladys, fields.device, 'partitions'), mode);
    return { sent: true };
  },

  async disarm_partition(gladys, { fields, panel }) {
    logger.info(`Scene action disarm_partition <- ${fields.device}`);
    panel.disarmPartition(elementOf(gladys, fields.device, 'partitions'));
    return { sent: true };
  },

  async set_output(gladys, { fields, panel }) {
    if (!OUTPUT_COMMANDS.includes(fields.command)) {
      throw new Error(`Unknown output command: ${fields.command}`);
    }
    logger.info(`Scene action set_output <- ${fields.device} (${fields.command})`);
    panel.setOutput(elementOf(gladys, fields.device, 'outputs'), fields.command);
    return { sent: true };
  },
};
