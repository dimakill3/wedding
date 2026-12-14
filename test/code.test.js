const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

function loadScript() {
  const source = fs.readFileSync(path.join(__dirname, '..', 'apps-script', 'Code.gs'), 'utf8');
  const context = {};
  vm.createContext(context);
  vm.runInContext(source, context);
  return context;
}

const gs = loadScript();

const guest = { id: 'anya-petya', name: 'Аня и Петя', members: ['Аня', 'Петя'] };

function payload(people, extra) {
  return Object.assign({ pairId: 'anya-petya', comment: '', people: people }, extra);
}

test('parseGuests skips header and empty rows, trims members', () => {
  const rows = [
    ['id', 'Как показывать', 'Имена'],
    ['anya-petya', 'Аня и Петя', 'Аня,  Петя, '],
    ['', '', ''],
  ];
  const result = JSON.parse(JSON.stringify(gs.parseGuests(rows)));
  assert.deepEqual(result, [{ id: 'anya-petya', name: 'Аня и Петя', members: ['Аня', 'Петя'] }]);
});

test('answeredIds collects pair ids from column B without header', () => {
  const rows = [
    ['Время', 'ID пары', 'Пара', 'Имя', 'Придёт', 'Блюдо', 'Комментарий'],
    [new Date(), 'anya-petya', 'Аня и Петя', 'Аня', 'да', 'рыба', ''],
    [new Date(), 'anya-petya', 'Аня и Петя', 'Петя', 'нет', '', ''],
    [new Date(), 'ivanovy', 'Ивановы', 'Иван', 'да', 'мясо', ''],
  ];
  const ids = gs.answeredIds(rows);
  assert.equal(ids.size, 2);
  assert.ok(ids.has('anya-petya'));
  assert.ok(ids.has('ivanovy'));
  assert.ok(!ids.has('ID пары'));
});

test('validateSubmission rejects unknown pair', () => {
  const p = payload([{ name: 'Аня', attending: false, dish: null }]);
  assert.deepEqual({ ...gs.validateSubmission(p, null, new Set()) }, { ok: false, error: 'unknown_pair' });
});

test('validateSubmission rejects already answered pair', () => {
  const p = payload([
    { name: 'Аня', attending: true, dish: 'fish' },
    { name: 'Петя', attending: true, dish: 'meat' },
  ]);
  const result = gs.validateSubmission(p, guest, new Set(['anya-petya']));
  assert.deepEqual({ ...result }, { ok: false, error: 'already_answered' });
});

test('validateSubmission rejects people not matching members', () => {
  const missing = payload([{ name: 'Аня', attending: true, dish: 'fish' }]);
  const stranger = payload([
    { name: 'Аня', attending: true, dish: 'fish' },
    { name: 'Вася', attending: true, dish: 'fish' },
  ]);
  const duplicate = payload([
    { name: 'Аня', attending: true, dish: 'fish' },
    { name: 'Аня', attending: true, dish: 'fish' },
  ]);
  for (const p of [missing, stranger, duplicate]) {
    assert.deepEqual({ ...gs.validateSubmission(p, guest, new Set()) }, { ok: false, error: 'invalid' });
  }
});

test('validateSubmission rejects attending person without valid dish', () => {
  const noDish = payload([
    { name: 'Аня', attending: true, dish: null },
    { name: 'Петя', attending: false, dish: null },
  ]);
  const badDish = payload([
    { name: 'Аня', attending: true, dish: 'pizza' },
    { name: 'Петя', attending: false, dish: null },
  ]);
  for (const p of [noDish, badDish]) {
    assert.deepEqual({ ...gs.validateSubmission(p, guest, new Set()) }, { ok: false, error: 'invalid' });
  }
});

test('validateSubmission rejects malformed payload', () => {
  for (const p of [null, {}, { pairId: 'anya-petya', people: 'x' }, payload([{ name: 'Аня', attending: 'yes', dish: null }, { name: 'Петя', attending: false, dish: null }])]) {
    assert.deepEqual({ ...gs.validateSubmission(p, guest, new Set()) }, { ok: false, error: 'invalid' });
  }
});

test('validateSubmission accepts everyone declining without dish', () => {
  const p = payload([
    { name: 'Аня', attending: false, dish: null },
    { name: 'Петя', attending: false, dish: null },
  ]);
  assert.deepEqual({ ...gs.validateSubmission(p, guest, new Set()) }, { ok: true });
});

test('validateSubmission accepts mixed answer', () => {
  const p = payload([
    { name: 'Петя', attending: false, dish: null },
    { name: 'Аня', attending: true, dish: 'chicken' },
  ]);
  assert.deepEqual({ ...gs.validateSubmission(p, guest, new Set()) }, { ok: true });
});

test('buildAnswerRows makes one row per member in members order', () => {
  const now = new Date('2026-12-14T12:00:00Z');
  const p = payload(
    [
      { name: 'Петя', attending: false, dish: 'meat' },
      { name: 'Аня', attending: true, dish: 'fish' },
    ],
    { comment: '  без орехов  ' }
  );
  const rows = JSON.parse(JSON.stringify(gs.buildAnswerRows(p, guest, now)));
  assert.deepEqual(rows, [
    [now.toISOString(), 'anya-petya', 'Аня и Петя', 'Аня', 'да', 'рыба', 'без орехов'],
    [now.toISOString(), 'anya-petya', 'Аня и Петя', 'Петя', 'нет', '', 'без орехов'],
  ]);
});

test('buildAnswerRows truncates comment to 1000 chars', () => {
  const p = payload(
    [
      { name: 'Аня', attending: false, dish: null },
      { name: 'Петя', attending: false, dish: null },
    ],
    { comment: 'x'.repeat(1500) }
  );
  const rows = gs.buildAnswerRows(p, guest, new Date());
  assert.equal(rows[0][6].length, 1000);
});

test('buildAnswerRows neutralizes formula-like comment', () => {
  const p = payload(
    [
      { name: 'Аня', attending: false, dish: null },
      { name: 'Петя', attending: false, dish: null },
    ],
    { comment: '=HYPERLINK("http://x")' }
  );
  const rows = gs.buildAnswerRows(p, guest, new Date());
  assert.equal(rows[0][6], "'=HYPERLINK(\"http://x\")");
});
