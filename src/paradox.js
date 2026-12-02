// -----------------------------------------------------------------------------
// What PAI (ParadoxAlarmInterface) publishes on its MQTT broker, and how to
// command it. PAI is the bridge to the Paradox EVO / MG / SP panel, over the
// serial port or an IP150 module; this integration only speaks to its broker.
//
//   <root>/states/partitions/<name>/current_state   disarmed, armed_home...
//   <root>/states/zones/<name>/open | tamper        True / False
//   <root>/states/outputs/<name>/on                 True / False
//   <root>/interface/availability                   online / offline
//   <root>/control/partitions/<name>                arm, arm_stay, arm_sleep, disarm
//   <root>/control/outputs/<name>                   on, off, pulse
// -----------------------------------------------------------------------------

export const KINDS = ['partitions', 'zones', 'outputs'];

// States of a partition that mean "the alarm is not armed (nor arming)".
const DISARMED = 'disarmed';
export const TRIGGERED = 'triggered';

const TRUE_VALUES = new Set(['true', '1', 'on', 'yes']);

export const parseBoolean = (payload) => TRUE_VALUES.has(String(payload).trim().toLowerCase());

/** True when the partition state means armed (including arming and entry delay). */
export const isArmedState = (state) => Boolean(state) && state !== DISARMED && state !== 'unknown';

/**
 * Known partitions, zones and outputs of the panel, fed by the topics PAI
 * publishes. `apply` returns what changed, or null when the topic is not one
 * of the states this integration follows or the value did not change.
 */
export class PanelModel {
  constructor(root = 'paradox') {
    this.root = root;
    this.partitions = new Map();
    this.zones = new Map();
    this.outputs = new Map();
    this.available = null;
  }

  get statesTopic() {
    return `${this.root}/states/#`;
  }

  get availabilityTopic() {
    return `${this.root}/interface/availability`;
  }

  controlTopic(kind, name) {
    return `${this.root}/control/${kind}/${name}`;
  }

  apply(topic, payload) {
    if (topic === this.availabilityTopic) {
      this.available = String(payload).trim().toLowerCase() === 'online';
      return null;
    }
    const prefix = `${this.root}/states/`;
    if (!topic.startsWith(prefix)) return null;
    const [kind, name, prop, ...extra] = topic.slice(prefix.length).split('/');
    if (!KINDS.includes(kind) || !name || !prop || extra.length > 0) return null;

    let value;
    if (kind === 'partitions' && prop === 'current_state') {
      value = String(payload).trim().toLowerCase();
    } else if (
      (kind === 'zones' && (prop === 'open' || prop === 'tamper')) ||
      (kind === 'outputs' && prop === 'on')
    ) {
      value = parseBoolean(payload);
    } else {
      // A property this integration does not follow, but the element exists:
      // register it so it can be discovered.
      if (!this[kind].has(name)) this[kind].set(name, {});
      return null;
    }

    const store = this[kind];
    const element = store.get(name) ?? {};
    const previous = element[prop];
    store.set(name, { ...element, [prop]: value });
    if (previous === value) return null;
    return { kind, name, prop, value, previous };
  }
}
