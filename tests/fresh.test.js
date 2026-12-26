// 열어 둔 화면이 새로 올라온 사이트를 알아채는지
const test = require('node:test');
const assert = require('node:assert/strict');
const { load } = require('./load.js');
const { create } = load(['data/site.js', 'js/fresh.js']).fresh;
const page = (v) => `<link href="css/base.css?v=${v}"><script src="data/site.js?v=${v}"></script>`;
function setup(over) {
  const log = { reads: 0, reloads: 0 };
  const now = { time: 1e6, server: page(2), typed: false, screen: 'weeks' };
  const fresh = create({ mine: '1', read: async () => { log.reads += 1; if (now.server === null) throw new Error('끊김'); return now.server; }, reload: () => { log.reloads += 1; },
    busy: () => now.typed || now.screen === 'watch', clock: () => now.time, ...over });
  return { log, now, fresh };
}
test('새 판이 올라왔으면 한 번 다시 연다', async () => {
  const { log, fresh } = setup();
  await fresh.check();
  assert.deepEqual(log, { reads: 1, reloads: 1 });
});
test('같은 판이거나 확인하지 못하면 그대로 둔다', async () => {
  for (const server of [page(1), '<p>오류 화면</p>', null]) {
    const { log, now, fresh } = setup();
    now.server = server;
    await fresh.check();
    assert.equal(log.reloads, 0, String(server));
  }
});
test('영상을 보거나 글을 쓰는 중에는 다시 열지 않는다', async () => {
  const a = setup(); a.now.typed = true; await a.fresh.check();
  const b = setup(); b.now.screen = 'watch'; await b.fresh.check();
  const c = setup({ read: async () => { c.now.typed = true; return page(2); } }); await c.fresh.check(); // 확인하는 사이에 쓰기 시작함
  assert.deepEqual([a.log.reloads, b.log.reloads, c.log.reloads], [0, 0, 0]);
});
test('자주 묻지 않고, 판 번호가 없는 내 컴퓨터에서는 묻지 않는다', async () => {
  const { log, now, fresh } = setup();
  now.server = page(1);
  await fresh.check(); await fresh.check();
  assert.equal(log.reads, 1);
  now.time += 20000; await fresh.check();
  assert.equal(log.reads, 2);
  const local = setup({ mine: '' }); await local.fresh.check();
  assert.equal(local.log.reads, 0);
});
