// -----------------------------------------------------------------------------
// Integration configuration, filled in by the user from the manifest
// `config_schema`. This module provides the defaults (they MUST mirror the
// `default` values of the manifest) and normalizes what the SDK returns, so the
// rest of the code never deals with `undefined` or numeric strings.
// -----------------------------------------------------------------------------

// What the "armed" switch of a partition does when switched on.
export const ARM_MODES = ['arm', 'arm_stay', 'arm_sleep'];

export const DEFAULT_CONFIG = {
  mqtt_host: '',
  mqtt_port: 1883,
  mqtt_username: '',
  mqtt_password: '',
  // Root topic of PAI (`MQTT_BASE_TOPIC` in its configuration).
  mqtt_root: 'paradox',
  // PAI command sent by the "armed" switch: full, stay or sleep arming.
  arm_mode: 'arm',
};

/**
 * Merge the user config with the defaults.
 * @param {Record<string, unknown>} raw config returned by the SDK
 */
export function normalizeConfig(raw = {}) {
  const port = Number(raw.mqtt_port ?? DEFAULT_CONFIG.mqtt_port);
  return {
    ...DEFAULT_CONFIG,
    ...raw,
    mqtt_host: String(raw.mqtt_host ?? '').trim(),
    mqtt_port: Number.isInteger(port) && port > 0 && port < 65536 ? port : 1883,
    mqtt_username: String(raw.mqtt_username ?? ''),
    mqtt_password: String(raw.mqtt_password ?? ''),
    // No leading/trailing slash: topics are built as `${root}/states/...`.
    mqtt_root: String(raw.mqtt_root ?? '').replace(/^\/+|\/+$/g, '') || DEFAULT_CONFIG.mqtt_root,
    arm_mode: ARM_MODES.includes(raw.arm_mode) ? raw.arm_mode : DEFAULT_CONFIG.arm_mode,
  };
}
