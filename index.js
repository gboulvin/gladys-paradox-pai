// -----------------------------------------------------------------------------
// Entry point of the Gladys external integration.
//
// Role of this file: wire the SDK to the panel (src/panel.js), which follows PAI's
// MQTT broker. It holds no alarm logic of its own. This
// file only:
//   1. instantiates the SDK (connection, auth, reconnection: handled for you);
//   2. registers the event handlers BEFORE connect();
//   3. connects and publishes the discovered devices.
//
// Environment variables provided by the Gladys supervisor to the container:
//   - GLADYS_HOST_API_URL         (host API URL)
//   - GLADYS_INTEGRATION_TOKEN    (integration-scoped JWT)
//   - GLADYS_INTEGRATION_SELECTOR (integration identifier)
// The SDK reads them automatically: `new GladysIntegration()` is enough.
// -----------------------------------------------------------------------------

import { GladysIntegration, logger } from '@gladysassistant/integration-sdk';
import { normalizeConfig } from './src/config.js';
import { buildDiscoveredDevices, resolveDevice } from './src/devices/index.js';
import { Panel } from './src/panel.js';
import { SCENE_ACTIONS } from './src/scenes.js';
import { WIDGETS, refreshWidgets } from './src/widgets.js';

const gladys = new GladysIntegration();

// Current configuration (hot-reloaded via onConfigUpdated).
let config = normalizeConfig();

// The link with PAI's MQTT broker; every change nudges the dashboard widget.
const panel = new Panel(gladys, { onChange: () => refreshWidgets(gladys) });

// --- Discovery: partitions, zones and outputs PAI published -------------------
gladys.onScanRequest(async () => {
  logger.info('onScanRequest -> publishing discovered devices');
  await panel.scan();
  await gladys.publishDiscoveredDevices(buildDiscoveredDevices(gladys, panel.model));
});

// --- Command: the user arms/disarms a partition or switches an output ---------
gladys.onSetValue(async (device, feature, value) => {
  logger.info(`onSetValue <- ${feature.external_id} = ${value}`);
  if (!resolveDevice(gladys, device.external_id)) {
    throw new Error(`No command handler for ${device.external_id}`);
  }
  // Throwing makes the SDK acknowledge a failure to Gladys. The new state is
  // not published here: PAI confirms it on its state topics.
  panel.setValue(device.external_id, value);
});

// --- Manifest actions: buttons in the Configuration screen -------------------
gladys.onAction('test_connection', async () => {
  if (!config.mqtt_host) {
    return {
      en: 'Fill in the broker address first.',
      fr: "Renseignez d'abord l'adresse du broker.",
      de: 'Geben Sie zuerst die Broker-Adresse ein.',
      es: 'Indique primero la dirección del broker.',
    };
  }
  await panel.scan();
  const count = panel.model.partitions.size + panel.model.zones.size;
  return panel.connected
    ? {
        en: `Connected to the broker: ${count} partition(s) and zone(s) found.`,
        fr: `Connecté au broker : ${count} partition(s) et zone(s) trouvée(s).`,
        de: `Mit dem Broker verbunden: ${count} Partition(en) und Zone(n) gefunden.`,
        es: `Conectado al broker: ${count} partición(es) y zona(s) encontrada(s).`,
      }
    : {
        en: 'Cannot reach the MQTT broker: check the address, port and credentials.',
        fr: "Broker MQTT injoignable : vérifiez l'adresse, le port et les identifiants.",
        de: 'MQTT-Broker nicht erreichbar: Adresse, Port und Zugangsdaten prüfen.',
        es: 'No se puede acceder al broker MQTT: compruebe dirección, puerto y credenciales.',
      };
});

// --- Scene actions (see src/scenes.js) ---------------------------------------
for (const [actionKey, handler] of Object.entries(SCENE_ACTIONS)) {
  gladys.onSceneAction(actionKey, (fields) => handler(gladys, { fields, panel, config }));
}

// --- Dashboard widgets (see src/widgets.js) ----------------------------------
for (const [widgetKey, widget] of Object.entries(WIDGETS)) {
  gladys.onWidgetGet(widgetKey, (request) => widget.get(gladys, { ...request, panel, config }));
  if (typeof widget.action === 'function') {
    gladys.onWidgetAction(widgetKey, (actionKey, params, { settings }) =>
      widget.action(gladys, { actionKey, params, settings, panel, config }),
    );
  }
}

// --- Configuration updated by the user ---------------------------------------
gladys.onConfigUpdated(async (newConfig) => {
  logger.info('onConfigUpdated -> new configuration received');
  config = normalizeConfig(newConfig);
  panel.configure(config);
  await gladys.setConnectionStatus(Boolean(config.mqtt_host), notConfigured(config));
});

function notConfigured(cfg) {
  return cfg.mqtt_host
    ? undefined
    : {
        en: 'Configure the address of the PAI MQTT broker.',
        fr: "Configurez l'adresse du broker MQTT de PAI.",
        de: 'Konfigurieren Sie die Adresse des PAI-MQTT-Brokers.',
        es: 'Configure la dirección del broker MQTT de PAI.',
      };
}

// --- Connection lifecycle ----------------------------------------------------
gladys.on('connected', async () => {
  try {
    config = normalizeConfig(await gladys.getConfig());
    panel.configure(config);
    await gladys.setConnectionStatus(Boolean(config.mqtt_host), notConfigured(config));
    refreshWidgets(gladys);
  } catch (err) {
    logger.error('Post-connection initialization failed', err);
    await gladys
      .setConnectionStatus(false, {
        en: 'Initialization failed, check the integration logs.',
        fr: "L'initialisation a échoué, consultez les logs de l'intégration.",
        de: 'Initialisierung fehlgeschlagen, siehe Logs der Integration.',
        es: 'La inicialización falló, consulte los registros de la integración.',
      })
      .catch(() => {});
  }
});

// --- Graceful shutdown -------------------------------------------------------
gladys.handleShutdown((signal) => {
  logger.info(`Received ${signal} -> graceful shutdown`);
  panel.stop();
});

// --- Startup -----------------------------------------------------------------
logger.info('Starting the Paradox (PAI) integration...');
gladys.connect().catch((err) => {
  logger.error('Initial connection failed', err);
  process.exit(1);
});
