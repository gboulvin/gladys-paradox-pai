import { test } from 'node:test';
import assert from 'node:assert/strict';
import { EventEmitter } from 'node:events';
import {
  MqttClient,
  PacketParser,
  decodePublish,
  encodeConnect,
  encodePublish,
  encodeSubscribe,
} from '../src/mqtt.js';

test('CONNECT carries the credentials and the clean-session flag', () => {
  const bytes = encodeConnect({ clientId: 'c1', username: 'u', password: 'p' });
  assert.equal(bytes[0], 0x10);
  const text = bytes.toString('latin1');
  assert.ok(
    text.includes('MQTT') && text.includes('c1') && text.includes('u') && text.endsWith('p'),
  );
  assert.equal(bytes[9], 0xc2, 'username + password + clean session');
});

test('a PUBLISH survives the round trip, even split in several chunks', () => {
  const parser = new PacketParser();
  const bytes = encodePublish('paradox/states/zones/Door/open', 'True');
  assert.deepEqual(parser.push(bytes.subarray(0, 5)), []);
  const [received] = parser.push(bytes.subarray(5));
  assert.deepEqual(decodePublish(received), {
    topic: 'paradox/states/zones/Door/open',
    payload: 'True',
  });
});

test('the parser splits several packets and handles long bodies', () => {
  const parser = new PacketParser();
  const big = 'x'.repeat(300);
  const packets = parser.push(Buffer.concat([encodePublish('a', big), encodePublish('b', '1')]));
  assert.equal(packets.length, 2);
  assert.equal(decodePublish(packets[0]).payload, big);
});

test('SUBSCRIBE asks for QoS 0', () => {
  const bytes = encodeSubscribe(1, 'paradox/states/#');
  assert.equal(bytes[0], 0x82);
  assert.equal(bytes.at(-1), 0);
});

function fakeSocket() {
  const socket = new EventEmitter();
  socket.written = [];
  socket.write = (data) => socket.written.push(data);
  socket.destroy = () => {};
  return socket;
}

test('the client subscribes after CONNACK, delivers messages and publishes', () => {
  const socket = fakeSocket();
  const messages = [];
  const statuses = [];
  const client = new MqttClient({
    host: 'broker',
    port: 1883,
    onMessage: (topic, payload) => messages.push([topic, payload]),
    onStatus: (up) => statuses.push(up),
    connectSocket: () => socket,
  });
  client.subscribe('paradox/states/#');
  client.start();
  assert.throws(() => client.publish('t', 'x'), /not connected/);
  socket.emit('connect');
  assert.equal(socket.written[0][0], 0x10);
  socket.emit('data', Buffer.from([0x20, 2, 0, 0]));
  assert.equal(client.connected, true);
  assert.equal(socket.written.at(-1)[0], 0x82, 'subscribed');
  socket.emit('data', encodePublish('paradox/states/zones/Door/open', 'True'));
  assert.deepEqual(messages, [['paradox/states/zones/Door/open', 'True']]);
  client.publish('paradox/control/partitions/Area_1', 'arm');
  assert.ok(socket.written.at(-1).toString().includes('arm'));
  client.stop();
  assert.deepEqual(statuses, [true, false]);
});

test('the client reconnects after the socket closes', (t) => {
  t.mock.timers.enable({ apis: ['setTimeout', 'setInterval'] });
  const sockets = [];
  const client = new MqttClient({
    host: 'broker',
    port: 1883,
    onMessage: () => {},
    connectSocket: () => {
      const socket = fakeSocket();
      sockets.push(socket);
      return socket;
    },
  });
  client.start();
  sockets[0].emit('close');
  t.mock.timers.tick(1000);
  assert.equal(sockets.length, 2);
  client.stop();
  t.mock.timers.tick(120_000);
  assert.equal(sockets.length, 2, 'no reconnection once stopped');
});
