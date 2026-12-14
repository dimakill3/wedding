var DISHES = { meat: 'мясо', chicken: 'курица', fish: 'рыба' };

var COMMENT_MAX_LENGTH = 1000;

function parseGuests(rows) {
  var guests = [];
  for (var i = 1; i < rows.length; i++) {
    var id = String(rows[i][0] || '').trim();
    if (!id) {
      continue;
    }
    var members = String(rows[i][2] || '')
      .split(',')
      .map(function (name) { return name.trim(); })
      .filter(function (name) { return name.length > 0; });
    guests.push({ id: id, name: String(rows[i][1] || '').trim(), members: members });
  }
  return guests;
}

function answeredIds(rows) {
  var ids = new Set();
  for (var i = 1; i < rows.length; i++) {
    var id = String(rows[i][1] || '').trim();
    if (id) {
      ids.add(id);
    }
  }
  return ids;
}

function validateSubmission(payload, guest, answered) {
  if (guest == null) {
    return { ok: false, error: 'unknown_pair' };
  }
  if (answered.has(guest.id)) {
    return { ok: false, error: 'already_answered' };
  }
  if (payload == null || !Array.isArray(payload.people) || payload.people.length !== guest.members.length) {
    return { ok: false, error: 'invalid' };
  }
  var seen = {};
  for (var i = 0; i < payload.people.length; i++) {
    var person = payload.people[i];
    if (person == null || guest.members.indexOf(person.name) === -1 || seen[person.name]) {
      return { ok: false, error: 'invalid' };
    }
    seen[person.name] = true;
    if (typeof person.attending !== 'boolean') {
      return { ok: false, error: 'invalid' };
    }
    if (person.attending && !Object.prototype.hasOwnProperty.call(DISHES, person.dish)) {
      return { ok: false, error: 'invalid' };
    }
  }
  return { ok: true };
}

function buildAnswerRows(payload, guest, now) {
  var comment = sanitizeCell(String(payload.comment || '').trim().slice(0, COMMENT_MAX_LENGTH));
  return guest.members.map(function (name) {
    var person = payload.people.filter(function (p) { return p.name === name; })[0];
    return [
      now,
      guest.id,
      guest.name,
      name,
      person.attending ? 'да' : 'нет',
      person.attending ? DISHES[person.dish] : '',
      comment,
    ];
  });
}

function sanitizeCell(value) {
  if (/^[=+\-@]/.test(value)) {
    return "'" + value;
  }
  return value;
}

var GUESTS_SHEET = 'Гости';
var ANSWERS_SHEET = 'Ответы';
var GUESTS_HEADER = ['id', 'Как показывать', 'Имена'];
var ANSWERS_HEADER = ['Время', 'ID пары', 'Пара', 'Имя', 'Придёт', 'Блюдо', 'Комментарий'];

function doGet() {
  try {
    var guests = parseGuests(readSheet(GUESTS_SHEET));
    var answered = answeredIds(readSheet(ANSWERS_SHEET));
    var list = guests.map(function (g) {
      return { id: g.id, name: g.name, members: g.members, answered: answered.has(g.id) };
    });
    return jsonOut({ ok: true, guests: list });
  } catch (err) {
    console.error(err);
    return jsonOut({ ok: false, error: 'server' });
  }
}

function doPost(e) {
  var payload;
  try {
    payload = JSON.parse(e.postData.contents);
  } catch (err) {
    return jsonOut({ ok: false, error: 'invalid' });
  }
  var lock = LockService.getScriptLock();
  try {
    lock.waitLock(10000);
    var pairId = payload == null ? '' : String(payload.pairId || '');
    var guest = parseGuests(readSheet(GUESTS_SHEET)).filter(function (g) { return g.id === pairId; })[0] || null;
    var answered = answeredIds(readSheet(ANSWERS_SHEET));
    var result = validateSubmission(payload, guest, answered);
    if (!result.ok) {
      return jsonOut(result);
    }
    var rows = buildAnswerRows(payload, guest, new Date());
    var sheet = getSheet(ANSWERS_SHEET);
    sheet.getRange(sheet.getLastRow() + 1, 1, rows.length, rows[0].length).setValues(rows);
    SpreadsheetApp.flush();
    return jsonOut({ ok: true });
  } catch (err) {
    console.error(err);
    return jsonOut({ ok: false, error: 'server' });
  } finally {
    lock.releaseLock();
  }
}

function setup() {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  if (ss.getSheetByName(GUESTS_SHEET) == null) {
    var guests = ss.insertSheet(GUESTS_SHEET);
    guests.appendRow(GUESTS_HEADER);
    guests.appendRow(['test-pair', 'Тест Тестов и Проверка Проверкина', 'Тест, Проверка']);
    guests.setFrozenRows(1);
  }
  if (ss.getSheetByName(ANSWERS_SHEET) == null) {
    var answers = ss.insertSheet(ANSWERS_SHEET);
    answers.appendRow(ANSWERS_HEADER);
    answers.setFrozenRows(1);
  }
}

function getSheet(name) {
  var sheet = SpreadsheetApp.getActiveSpreadsheet().getSheetByName(name);
  if (sheet == null) {
    throw new Error('Нет вкладки "' + name + '". Запустите setup().');
  }
  return sheet;
}

function readSheet(name) {
  return getSheet(name).getDataRange().getValues();
}

function jsonOut(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(ContentService.MimeType.JSON);
}
