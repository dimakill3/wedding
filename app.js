(function () {
  var DISHES = [
    { value: 'meat', label: 'Мясо' },
    { value: 'chicken', label: 'Курица' },
    { value: 'fish', label: 'Рыба' },
  ];

  var scriptUrl = window.RSVP_CONFIG.scriptUrl;
  var screens = ['loading', 'load-error', 'list', 'form', 'thanks'];
  var guests = [];
  var current = null;
  var sending = false;

  var el = {
    list: document.getElementById('guest-list'),
    listNotice: document.getElementById('list-notice'),
    greeting: document.getElementById('form-greeting'),
    people: document.getElementById('people'),
    comment: document.getElementById('comment'),
    formError: document.getElementById('form-error'),
    form: document.getElementById('screen-form'),
    submit: document.getElementById('submit'),
  };

  function show(name) {
    screens.forEach(function (s) {
      document.getElementById('screen-' + s).hidden = s !== name;
    });
  }

  function setNotice(node, text) {
    node.textContent = text || '';
    node.hidden = !text;
  }

  function loadGuests(notice) {
    show('loading');
    fetch(scriptUrl)
      .then(function (res) { return res.json(); })
      .then(function (data) {
        if (!data.ok) {
          throw new Error(data.error);
        }
        guests = data.guests;
        renderList();
        setNotice(el.listNotice, notice);
        show('list');
      })
      .catch(function () {
        show('load-error');
      });
  }

  function renderList() {
    el.list.textContent = '';
    guests.forEach(function (guest) {
      var li = document.createElement('li');
      var button = document.createElement('button');
      button.type = 'button';
      button.className = 'guest';
      button.textContent = guest.name;
      if (guest.answered) {
        button.disabled = true;
        var mark = document.createElement('span');
        mark.className = 'answered';
        mark.textContent = 'ответ получен';
        button.appendChild(mark);
      } else {
        button.addEventListener('click', function () { openForm(guest); });
      }
      li.appendChild(button);
      el.list.appendChild(li);
    });
  }

  function openForm(guest) {
    current = guest;
    el.greeting.textContent = guest.members.length > 1 ? 'Дорогие ' + guest.name + '!' : 'Дорогой гость, ' + guest.name + '!';
    el.people.textContent = '';
    guest.members.forEach(function (name, index) {
      el.people.appendChild(buildPersonCard(name, index));
    });
    el.comment.value = '';
    setNotice(el.formError, '');
    show('form');
  }

  function buildPersonCard(name, index) {
    var card = document.createElement('fieldset');
    card.className = 'person';
    var legend = document.createElement('legend');
    legend.textContent = name;
    card.appendChild(legend);

    var attendGroup = document.createElement('div');
    attendGroup.className = 'choices';
    attendGroup.appendChild(radio('attend-' + index, 'yes', 'Приду'));
    attendGroup.appendChild(radio('attend-' + index, 'no', 'Не смогу'));
    card.appendChild(attendGroup);

    var dishGroup = document.createElement('div');
    dishGroup.className = 'choices dishes';
    dishGroup.hidden = true;
    DISHES.forEach(function (dish) {
      dishGroup.appendChild(radio('dish-' + index, dish.value, dish.label));
    });
    card.appendChild(dishGroup);

    attendGroup.addEventListener('change', function () {
      dishGroup.hidden = checkedValue('attend-' + index) !== 'yes';
    });
    return card;
  }

  function radio(name, value, label) {
    var wrapper = document.createElement('label');
    wrapper.className = 'choice';
    var input = document.createElement('input');
    input.type = 'radio';
    input.name = name;
    input.value = value;
    wrapper.appendChild(input);
    wrapper.appendChild(document.createTextNode(' ' + label));
    return wrapper;
  }

  function checkedValue(name) {
    var input = el.form.querySelector('input[name="' + name + '"]:checked');
    return input == null ? null : input.value;
  }

  function collectPayload() {
    var people = [];
    for (var i = 0; i < current.members.length; i++) {
      var attend = checkedValue('attend-' + i);
      if (attend == null) {
        return { error: 'Отметьте, придёт ли ' + current.members[i] + '.' };
      }
      var dish = attend === 'yes' ? checkedValue('dish-' + i) : null;
      if (attend === 'yes' && dish == null) {
        return { error: 'Выберите блюдо для: ' + current.members[i] + '.' };
      }
      people.push({ name: current.members[i], attending: attend === 'yes', dish: dish });
    }
    return { payload: { pairId: current.id, comment: el.comment.value, people: people } };
  }

  function setSending(value) {
    sending = value;
    el.submit.disabled = value;
    el.submit.textContent = value ? 'Отправляем…' : 'Отправить ответ';
  }

  el.form.addEventListener('submit', function (event) {
    event.preventDefault();
    if (sending) {
      return;
    }
    var collected = collectPayload();
    if (collected.error) {
      setNotice(el.formError, collected.error);
      return;
    }
    setNotice(el.formError, '');
    setSending(true);
    fetch(scriptUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'text/plain;charset=utf-8' },
      body: JSON.stringify(collected.payload),
    })
      .then(function (res) { return res.json(); })
      .then(function (data) {
        setSending(false);
        if (data.ok) {
          show('thanks');
        } else if (data.error === 'already_answered') {
          loadGuests('За эту пару ответ уже получен. Если нужно что-то изменить, напишите нам.');
        } else if (data.error === 'unknown_pair') {
          loadGuests('Список гостей обновился, выберите себя ещё раз.');
        } else if (data.error === 'invalid') {
          setNotice(el.formError, 'Проверьте, что для всех отмечено присутствие и выбрано блюдо.');
        } else {
          setNotice(el.formError, 'Что-то пошло не так. Попробуйте ещё раз через минуту.');
        }
      })
      .catch(function () {
        setSending(false);
        setNotice(el.formError, 'Не удалось отправить. Проверьте интернет и попробуйте ещё раз.');
      });
  });

  document.getElementById('back').addEventListener('click', function () {
    setNotice(el.listNotice, '');
    show('list');
  });

  document.getElementById('retry-load').addEventListener('click', function () {
    loadGuests();
  });

  loadGuests();
})();
