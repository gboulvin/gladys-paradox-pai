// -----------------------------------------------------------------------------
// The link between PAI's MQTT broker and Gladys: it follows the topics PAI
// publishes, mirrors them as device states, fires the scene triggers and sends
// the commands (arm, disarm, outputs). index.js, the scene actions and the
// widget all go through one Panel.
// -----------------------------------------------------------------------------

import { createLogger } from '@gladysassistant/integration-sdk';
import { MqttClient } from './mqtt.js';
import { PanelModel, TRIGGERED } from './paradox.js';
import { resolveDevice, stateUpdates } from './devices/index.js';

const logger = createLogger({ name: 'panel' });

// Scene trigger keys, as declared in the manifest `scene_triggers` field.
export const TRIGGER_KEYS = {
  PARTITION_STATE_CHANGED: 'partition_state_changed',
  ALARM_TRIGGERED: 'alarm_triggered',
  ZONE_TAMPER: 'zone_tamper',
};
export const SCENE_TRIGGER_KEYS = Object.values(TRIGGER_KEYS);

const SCAN_WAIT_MS = 3000;
const SCAN_SETTLE_MS = 500;

const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

export class Panel {
  /**
   * @param {object} gladys SDK instance
   * @param {object} [options]
   * @param {Function} [options.onChange] called after every change (widget nudge)
   * @param {Function} [options.createClient] injectable MQTT client factory
   */
  constructor(gladys, { onChange, createClient } = {}) {
    this.gladys = gladys;
    this.onChange = onChange ?? (() => {});
    this.createClient = createClient ?? ((options) => new MqttClient(options));
    this.model = new PanelModel();
    this.client = null;
    this.config = null;
  }

  get connected() {
    return Boolean(this.client?.connected);
  }

  /** (Re)connect to the broker with the configuration. */
  configure(config) {
    this.client?.stop();
    this.client = null;
    this.config = config;
    this.model = new PanelModel(config.mqtt_root);
    if (!config.mqtt_host) {
      logger.warn('No MQTT broker configured yet');
      return;
    }
    const client = this.createClient({
      host: config.mqtt_host,
      port: config.mqtt_port,
      username: config.mqtt_username,
      password: config.mqtt_password,
      logger,
      onMessage: (topic, payload) => {
        this.handleMessage(topic, payload).catch((err) =>
          logger.error('Handling an MQTT message failed', err),
        );
      },
      onStatus: (up) => {
        logger.info(up ? 'Connected to the MQTT broker' : 'MQTT broker connection lost');
        this.onChange();
      },
    });
    client.subscribe(this.model.statesTopic);
    client.subscribe(this.model.availabilityTopic);
    this.client = client;
    client.start();
  }

  stop() {
    this.client?.stop();
    this.client = null;
  }

  async handleMessage(topic, payload) {
    const change = this.model.apply(topic, payload);
    if (!change) return;
    for (const { featureId, value } of stateUpdates(this.gladys, change)) {
      await this.gladys.publishState(featureId, value).catch((err) => {
        // A feature the user has not created yet is refused: not an error.
        logger.debug(`publishState ${featureId} refused: ${err.message}`);
      });
    }
    await this.fireSceneEvents(change);
    this.onChange();
  }

  async fireSceneEvents({ kind, name, prop, value, previous }) {
    // `previous === undefined` is the first value seen (retained message at
    // connection): the state is published, but nothing "happened".
    if (previous === undefined) return;
    const device = this.gladys.externalIds(kind === 'zones' ? 'zone' : 'partition', name).device;
    const events = [];
    if (kind === 'partitions' && prop === 'current_state') {
      events.push([
        TRIGGER_KEYS.PARTITION_STATE_CHANGED,
        { device, partition: name, state: value, previous_state: previous },
      ]);
      if (value === TRIGGERED) {
        events.push([TRIGGER_KEYS.ALARM_TRIGGERED, { device, partition: name }]);
      }
    } else if (kind === 'zones' && prop === 'tamper' && value === true) {
      events.push([TRIGGER_KEYS.ZONE_TAMPER, { device, zone: name }]);
    }
    for (const [key, data] of events) {
      await this.gladys
        .publishSceneEvent(key, data)
        .catch((err) => logger.error(`publishSceneEvent ${key} failed`, err));
    }
  }

  /** Wait for PAI's retained messages, so the model lists what the panel has. */
  async scan() {
    const deadline = Date.now() + SCAN_WAIT_MS;
    while (this.model.partitions.size + this.model.zones.size === 0 && Date.now() < deadline) {
      await wait(100);
    }
    if (this.connected) await wait(SCAN_SETTLE_MS);
  }

  #send(kind, name, command) {
    if (!this.connected) throw new Error('The MQTT broker of PAI is not connected');
    this.client.publish(this.model.controlTopic(kind, name), command);
  }

  /** `mode`: arm, arm_stay or arm_sleep. */
  armPartition(name, mode) {
    this.#send('partitions', name, mode);
  }

  disarmPartition(name) {
    this.#send('partitions', name, 'disarm');
  }

  /** `command`: on, off or pulse. */
  setOutput(name, command) {
    this.#send('outputs', name, command);
  }

  /** Command from a Gladys device feature (the user switches it). */
  setValue(externalId, value) {
    const element = resolveDevice(this.gladys, externalId);
    if (element?.kind === 'partitions') {
      if (value === 1) this.armPartition(element.name, this.config.arm_mode);
      else this.disarmPartition(element.name);
    } else if (element?.kind === 'outputs') {
      this.setOutput(element.name, value === 1 ? 'on' : 'off');
    } else {
      throw new Error(`No command for ${externalId}`);
    }
  }
}
