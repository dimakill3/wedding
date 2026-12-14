(function () {
  var WEDDING_DATE = new Date(2027, 7, 14);
  var STORAGE_KEY = 'wedding-theme';
  var FONTS = 'https://fonts.googleapis.com/css2?';
  var THEMES = [
    { id: 'envelope', label: 'Конверт', fonts: 'family=Prata&family=Lora:ital,wght@0,400;0,600;1,400' },
    { id: 'garden', label: 'Сад', fonts: 'family=Marck+Script&family=Manrope:wght@400;600;700' },
    { id: 'poster', label: 'Афиша', fonts: 'family=Unbounded:wght@600;800&family=Manrope:wght@400;600;700' },
    { id: 'night', label: 'Вечер', fonts: 'family=Forum&family=Cormorant+Garamond:ital,wght@0,400;0,600;1,400' },
  ];
  var loadedFonts = {};

  function findTheme(id) {
    return THEMES.filter(function (t) { return t.id === id; })[0] || null;
  }

  function initialTheme() {
    var fromUrl = findTheme(new URLSearchParams(location.search).get('theme'));
    if (fromUrl != null) {
      return fromUrl;
    }
    try {
      var saved = findTheme(localStorage.getItem(STORAGE_KEY));
      if (saved != null) {
        return saved;
      }
    } catch (err) {
    }
    return THEMES[0];
  }

  function loadFonts(theme) {
    if (loadedFonts[theme.id]) {
      return;
    }
    loadedFonts[theme.id] = true;
    var link = document.createElement('link');
    link.rel = 'stylesheet';
    link.href = FONTS + theme.fonts + '&display=swap';
    document.head.appendChild(link);
  }

  function applyTheme(theme) {
    document.documentElement.setAttribute('data-theme', theme.id);
    loadFonts(theme);
    try {
      localStorage.setItem(STORAGE_KEY, theme.id);
    } catch (err) {
    }
    var buttons = document.querySelectorAll('.theme-switcher button');
    for (var i = 0; i < buttons.length; i++) {
      buttons[i].setAttribute('aria-pressed', String(buttons[i].value === theme.id));
    }
  }

  function buildSwitcher() {
    var bar = document.createElement('div');
    bar.className = 'theme-switcher';
    bar.setAttribute('role', 'group');
    bar.setAttribute('aria-label', 'Вариант дизайна');
    THEMES.forEach(function (theme) {
      var button = document.createElement('button');
      button.type = 'button';
      button.value = theme.id;
      button.textContent = theme.label;
      button.addEventListener('click', function () { applyTheme(theme); });
      bar.appendChild(button);
    });
    document.body.appendChild(bar);
  }

  function plural(n, one, few, many) {
    var mod10 = n % 10;
    var mod100 = n % 100;
    if (mod10 === 1 && mod100 !== 11) {
      return one;
    }
    if (mod10 >= 2 && mod10 <= 4 && (mod100 < 12 || mod100 > 14)) {
      return few;
    }
    return many;
  }

  function renderCountdown() {
    var node = document.getElementById('countdown');
    var today = new Date();
    today.setHours(0, 0, 0, 0);
    var days = Math.round((WEDDING_DATE - today) / 86400000);
    if (days < 0) {
      return;
    }
    node.textContent = days === 0 ? 'Это сегодня!' : 'До свадьбы ' + days + ' ' + plural(days, 'день', 'дня', 'дней');
    node.hidden = false;
  }

  applyTheme(initialTheme());

  document.addEventListener('DOMContentLoaded', function () {
    buildSwitcher();
    applyTheme(initialTheme());
    renderCountdown();
  });
})();
