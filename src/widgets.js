// -----------------------------------------------------------------------------
// Dashboard widget `alarm_status`: the state of each partition, the open zones
// and the link with PAI, plus two buttons to arm or disarm every partition.
// Declarative content (see the SDK README): the core renders it with its own
// theme and translations. Registered by index.js with onWidgetGet /
// onWidgetAction.
// -----------------------------------------------------------------------------

import { createLogger, WIDGET_COLORS } from '@gladysassistant/integration-sdk';
import { isArmedState, TRIGGERED } from './paradox.js';

const logger = createLogger({ name: 'widgets' });

export const ALARM_STATUS_WIDGET = 'alarm_status';
export const ACTIONS = { ARM_ALL: 'arm_all', DISARM_ALL: 'disarm_all' };

const STATE_LABELS = {
  disarmed: { en: 'Disarmed', fr: 'Désarmée', de: 'Unscharf', es: 'Desarmada' },
  armed_away: {
    en: 'Armed (away)',
    fr: 'Armée (absence)',
    de: 'Scharf (abwesend)',
    es: 'Armada (ausente)',
  },
  armed_home: {
    en: 'Armed (stay)',
    fr: 'Armée (présence)',
    de: 'Scharf (anwesend)',
    es: 'Armada (en casa)',
  },
  armed_night: {
    en: 'Armed (night)',
    fr: 'Armée (nuit)',
    de: 'Scharf (Nacht)',
    es: 'Armada (noche)',
  },
  triggered: { en: 'ALARM', fr: 'ALARME', de: 'ALARM', es: 'ALARMA' },
  pending: {
    en: 'Entry delay',
    fr: "Temporisation d'entrée",
    de: 'Eingangsverzögerung',
    es: 'Retardo de entrada',
  },
  arming: { en: 'Arming', fr: 'Armement', de: 'Wird scharf geschaltet', es: 'Armando' },
};

function stateColor(state) {
  if (state === TRIGGERED) return WIDGET_COLORS.DANGER;
  if (state === 'pending' || state === 'arming') return WIDGET_COLORS.WARNING;
  return isArmedState(state) ? WIDGET_COLORS.SUCCESS : WIDGET_COLORS.NEUTRAL;
}

const name = (raw) => raw.replace(/_/g, ' ');

export const WIDGETS = {
  [ALARM_STATUS_WIDGET]: {
    async get(gladys, { panel }) {
      logger.debug(`onWidgetGet <- ${ALARM_STATUS_WIDGET}`);
      const { model } = panel;
      const items = [...model.partitions.entries()].map(
        ([partition, { current_state: state }]) => ({
          label: name(partition),
          icon: 'shield',
          value: STATE_LABELS[state] ?? state ?? '?',
          color: stateColor(state),
        }),
      );
      const open = [...model.zones.entries()]
        .filter(([, zone]) => zone.open)
        .map(([zone]) => name(zone));
      items.push({
        label: { en: 'Open zones', fr: 'Zones ouvertes', de: 'Offene Zonen', es: 'Zonas abiertas' },
        icon: 'door-open',
        value: open.length === 0 ? '0' : `${open.length}: ${open.join(', ')}`.slice(0, 120),
        color: open.length === 0 ? WIDGET_COLORS.SUCCESS : WIDGET_COLORS.WARNING,
      });
      items.push({
        label: { en: 'PAI link', fr: 'Liaison PAI', de: 'PAI-Verbindung', es: 'Enlace PAI' },
        icon: 'wifi',
        value: panel.connected
          ? { en: 'Connected', fr: 'Connectée', de: 'Verbunden', es: 'Conectado' }
          : { en: 'Disconnected', fr: 'Déconnectée', de: 'Getrennt', es: 'Desconectado' },
        color: panel.connected ? WIDGET_COLORS.SUCCESS : WIDGET_COLORS.DANGER,
      });
      return {
        // The panel nudges the widget on every change: the TTL is a safety net.
        ttl_seconds: 300,
        components: [
          { type: 'status', items },
          {
            type: 'button',
            label: {
              en: 'Arm all',
              fr: 'Tout armer',
              de: 'Alles scharf schalten',
              es: 'Armar todo',
            },
            icon: 'lock',
            style: 'primary',
            action: { key: ACTIONS.ARM_ALL },
          },
          {
            type: 'button',
            label: {
              en: 'Disarm all',
              fr: 'Tout désarmer',
              de: 'Alles unscharf schalten',
              es: 'Desarmar todo',
            },
            icon: 'unlock',
            style: 'secondary',
            action: { key: ACTIONS.DISARM_ALL },
          },
        ],
      };
    },

    async action(gladys, { actionKey, panel, config }) {
      logger.info(`onWidgetAction <- ${ALARM_STATUS_WIDGET}.${actionKey}`);
      const partitions = [...panel.model.partitions.keys()];
      if (actionKey === ACTIONS.ARM_ALL) {
        partitions.forEach((partition) => panel.armPartition(partition, config.arm_mode));
      } else if (actionKey === ACTIONS.DISARM_ALL) {
        partitions.forEach((partition) => panel.disarmPartition(partition));
      } else {
        throw new Error(`Unknown widget action: ${actionKey}`);
      }
      return {
        en: 'Command sent to the alarm.',
        fr: "Commande envoyée à l'alarme.",
        de: 'Befehl an die Alarmanlage gesendet.',
        es: 'Comando enviado a la alarma.',
      };
    },
  },
};

/** Ask the core to re-pull every widget now instead of waiting for the TTL. */
export function refreshWidgets(gladys) {
  for (const key of Object.keys(WIDGETS)) {
    gladys.requestWidgetRefresh(key);
  }
}
