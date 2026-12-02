import { test } from 'node:test';
import assert from 'node:assert/strict';
import { validateWidgetContent } from '@gladysassistant/integration-sdk';
import { ALARM_STATUS_WIDGET, WIDGETS, refreshWidgets } from '../src/widgets.js';
import { setupPanel } from './helpers.js';

const widget = WIDGETS[ALARM_STATUS_WIDGET];
const getContent = ({ gladys, panel, config }) =>
  widget.get(gladys, { settings: {}, language: 'en', units: 'metric', panel, config });

test('the alarm_status content is rendered exactly as sent', async () => {
  const ctx = await setupPanel();
  await ctx.feed('states/zones/Front_Door/open', 'True');
  assert.deepEqual(validateWidgetContent(await getContent(ctx)), []);
});

test('the widget lists the partitions, the open zones and the link', async () => {
  const ctx = await setupPanel();
  await ctx.feed('states/partitions/Area_1/current_state', 'triggered');
  await ctx.feed('states/zones/Front_Door/open', 'True');
  const status = (await getContent(ctx)).components.find((c) => c.type === 'status');
  assert.equal(status.items[0].color, 'danger');
  assert.match(status.items[1].value, /1: Front Door/);
  assert.equal(status.items.at(-1).color, 'success');
});

test('a disconnected broker shows in the content', async () => {
  const ctx = await setupPanel();
  ctx.client.connected = false;
  const status = (await getContent(ctx)).components.find((c) => c.type === 'status');
  assert.equal(status.items.at(-1).color, 'danger');
});

test('every button is handled and answers a short toast', async () => {
  const ctx = await setupPanel({ arm_mode: 'arm_stay' });
  const buttons = (await getContent(ctx)).components.filter((c) => c.type === 'button');
  assert.equal(buttons.length, 2);
  for (const { action } of buttons) {
    const message = await widget.action(ctx.gladys, { actionKey: action.key, params: {}, ...ctx });
    assert.ok(message.en && message.en.length <= 200);
  }
  assert.deepEqual(ctx.client.published, [
    ['paradox/control/partitions/Area_1', 'arm_stay'],
    ['paradox/control/partitions/Area_1', 'disarm'],
  ]);
});

test('an unknown widget action fails', async () => {
  const ctx = await setupPanel();
  await assert.rejects(
    widget.action(ctx.gladys, { actionKey: 'x', ...ctx }),
    /Unknown widget action/,
  );
});

test('refreshWidgets nudges every widget', async () => {
  const { gladys } = await setupPanel();
  refreshWidgets(gladys);
  assert.deepEqual(gladys.fake.widgetRefreshes, Object.keys(WIDGETS));
});
