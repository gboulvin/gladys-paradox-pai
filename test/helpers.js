import { createFakeGladys } from '@gladysassistant/integration-sdk/testing';
import { Panel } from '../src/panel.js';
import { normalizeConfig } from '../src/config.js';

/** An in-memory MQTT client: records the commands, never opens a socket. */
export function fakeClientFactory() {
  const created = [];
  const factory = (options) => {
    const client = {
      options,
      connected: true,
      subscriptions: [],
      published: [],
      subscribe: (topic) => client.subscriptions.push(topic),
      publish: (topic, payload) => client.published.push([topic, payload]),
      start() {},
      stop() {},
    };
    created.push(client);
    return client;
  };
  factory.created = created;
  return factory;
}

/** A panel wired to the SDK fake, with the PAI topics of a small home. */
export async function setupPanel(extraConfig = {}) {
  const gladys = createFakeGladys();
  const createClient = fakeClientFactory();
  const panel = new Panel(gladys, { createClient });
  const config = normalizeConfig({ mqtt_host: 'broker', ...extraConfig });
  panel.configure(config);
  const feed = (topic, payload) => panel.handleMessage(`paradox/${topic}`, payload);
  await feed('states/partitions/Area_1/current_state', 'disarmed');
  await feed('states/zones/Front_Door/open', 'False');
  await feed('states/zones/Front_Door/tamper', 'False');
  await feed('states/zones/Hall_Motion/open', 'False');
  await feed('states/outputs/Siren/on', 'False');
  return { gladys, panel, config, feed, client: createClient.created[0] };
}
