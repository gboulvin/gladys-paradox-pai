// -----------------------------------------------------------------------------
// Minimal MQTT 3.1.1 client (CONNECT, SUBSCRIBE, PUBLISH at QoS 0, PINGREQ).
//
// The integration has a single runtime dependency, the Gladys SDK, so the few
// packets needed to talk to the broker PAI publishes on are written here.
// Everything is local: a plain TCP connection to the broker of the home.
// -----------------------------------------------------------------------------

import net from 'node:net';

const KEEP_ALIVE_S = 30;
const RECONNECT_MIN_MS = 1000;
const RECONNECT_MAX_MS = 60_000;

const PACKET = { CONNECT: 1, CONNACK: 2, PUBLISH: 3, SUBSCRIBE: 8, SUBACK: 9, PINGREQ: 12 };

function utf8(text) {
  const data = Buffer.from(text, 'utf8');
  const length = Buffer.alloc(2);
  length.writeUInt16BE(data.length);
  return Buffer.concat([length, data]);
}

function remainingLength(length) {
  const bytes = [];
  let rest = length;
  do {
    let byte = rest % 128;
    rest = Math.floor(rest / 128);
    if (rest > 0) byte |= 0x80;
    bytes.push(byte);
  } while (rest > 0);
  return Buffer.from(bytes);
}

function packet(type, flags, body) {
  return Buffer.concat([Buffer.from([(type << 4) | flags]), remainingLength(body.length), body]);
}

export function encodeConnect({ clientId, username, password }) {
  let flags = 0x02; // clean session
  const payload = [utf8(clientId)];
  if (username) {
    flags |= 0x80;
    payload.push(utf8(username));
    if (password) {
      flags |= 0x40;
      payload.push(utf8(password));
    }
  }
  const keepAlive = Buffer.alloc(2);
  keepAlive.writeUInt16BE(KEEP_ALIVE_S);
  const header = Buffer.concat([utf8('MQTT'), Buffer.from([4, flags]), keepAlive]);
  return packet(PACKET.CONNECT, 0, Buffer.concat([header, ...payload]));
}

export function encodeSubscribe(packetId, topic) {
  const id = Buffer.alloc(2);
  id.writeUInt16BE(packetId);
  return packet(PACKET.SUBSCRIBE, 2, Buffer.concat([id, utf8(topic), Buffer.from([0])]));
}

export function encodePublish(topic, payload) {
  return packet(PACKET.PUBLISH, 0, Buffer.concat([utf8(topic), Buffer.from(String(payload))]));
}

export const PINGREQ = Buffer.from([PACKET.PINGREQ << 4, 0]);

/**
 * Incremental decoder of the broker's stream: feed it chunks, it returns the
 * complete packets as `{ type, flags, body }`.
 */
export class PacketParser {
  #buffer = Buffer.alloc(0);

  push(chunk) {
    this.#buffer = Buffer.concat([this.#buffer, chunk]);
    const packets = [];
    for (;;) {
      let length = 0;
      let multiplier = 1;
      let index = 1;
      let complete = false;
      while (index < this.#buffer.length && index <= 4) {
        const byte = this.#buffer[index++];
        length += (byte & 0x7f) * multiplier;
        multiplier *= 128;
        if (!(byte & 0x80)) {
          complete = true;
          break;
        }
      }
      if (!complete || this.#buffer.length < index + length) break;
      packets.push({
        type: this.#buffer[0] >> 4,
        flags: this.#buffer[0] & 0x0f,
        body: this.#buffer.subarray(index, index + length),
      });
      this.#buffer = this.#buffer.subarray(index + length);
    }
    return packets;
  }
}

/** Read a PUBLISH body (QoS 0 or 1) into `{ topic, payload }`. */
export function decodePublish({ flags, body }) {
  const topicLength = body.readUInt16BE(0);
  const topic = body.toString('utf8', 2, 2 + topicLength);
  const qos = (flags >> 1) & 3;
  const start = 2 + topicLength + (qos > 0 ? 2 : 0);
  return { topic, payload: body.toString('utf8', start) };
}

/**
 * Self-reconnecting MQTT client.
 *
 * `connectSocket` is injectable so the tests never open a real connection.
 */
export class MqttClient {
  #socket = null;
  #timer = null;
  #ping = null;
  #delay = RECONNECT_MIN_MS;
  #stopped = true;
  #subscriptions = [];

  constructor({ host, port, username, password, onMessage, onStatus, connectSocket, logger }) {
    this.options = { host, port, username, password };
    this.onMessage = onMessage;
    this.onStatus = onStatus ?? (() => {});
    this.connectSocket = connectSocket ?? ((h, p) => net.connect({ host: h, port: p }));
    this.logger = logger;
    this.connected = false;
  }

  start() {
    this.#stopped = false;
    this.#open();
  }

  stop() {
    this.#stopped = true;
    clearTimeout(this.#timer);
    this.#teardown();
  }

  subscribe(topic) {
    this.#subscriptions.push(topic);
    if (this.connected) this.#sendSubscribe(topic);
  }

  /** Publish at QoS 0. Throws when the broker is not connected. */
  publish(topic, payload) {
    if (!this.connected) throw new Error('MQTT broker not connected');
    this.#socket.write(encodePublish(topic, payload));
  }

  #sendSubscribe(topic) {
    this.#socket.write(encodeSubscribe(this.#subscriptions.indexOf(topic) + 1, topic));
  }

  #open() {
    const parser = new PacketParser();
    const socket = this.connectSocket(this.options.host, this.options.port);
    this.#socket = socket;
    socket.on('connect', () => {
      socket.write(
        encodeConnect({
          clientId: `gladys-paradox-${process.pid}`,
          username: this.options.username,
          password: this.options.password,
        }),
      );
    });
    socket.on('data', (chunk) => {
      for (const received of parser.push(chunk)) this.#handle(received);
    });
    socket.on('error', (err) => this.logger?.warn(`MQTT socket error: ${err.message}`));
    socket.on('close', () => {
      if (this.#socket !== socket) return;
      this.#teardown();
      if (!this.#stopped) {
        this.#timer = setTimeout(() => this.#open(), this.#delay);
        this.#delay = Math.min(this.#delay * 2, RECONNECT_MAX_MS);
      }
    });
  }

  #handle(received) {
    if (received.type === PACKET.CONNACK) {
      if (received.body[1] !== 0) {
        this.logger?.error(`MQTT broker refused the connection (code ${received.body[1]})`);
        this.#socket.destroy();
        return;
      }
      this.connected = true;
      this.#delay = RECONNECT_MIN_MS;
      this.#ping = setInterval(() => this.#socket?.write(PINGREQ), (KEEP_ALIVE_S * 1000) / 2);
      this.#subscriptions.forEach((topic) => this.#sendSubscribe(topic));
      this.onStatus(true);
    } else if (received.type === PACKET.PUBLISH) {
      const { topic, payload } = decodePublish(received);
      this.onMessage(topic, payload);
    }
  }

  #teardown() {
    clearInterval(this.#ping);
    const wasConnected = this.connected;
    this.connected = false;
    const socket = this.#socket;
    this.#socket = null;
    socket?.destroy();
    if (wasConnected) this.onStatus(false);
  }
}
