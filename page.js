(function () {
  var WEDDING_DATE = new Date(2027, 7, 14);
  var STORAGE_KEY = 'wedding-theme';
  var FONTS = 'https://fonts.googleapis.com/css2?';
  var THEMES = [
    { id: 'envelope', label: 'Конверт', fonts: 'family=Prata&family=Lora:ital,wght@0,400;0,600;1,400' },
    { id: 'garden', label: 'Сад', fonts: 'family=Marck+Script&family=Manrope:wght@400;600;700' },
    { id: 'watercolor', label: 'Акварель', fonts: 'family=Cormorant+Garamond:ital,wght@0,500;1,400;1,500&family=Lora:wght@400;600' },
    { id: 'linen', label: 'Лён', fonts: 'family=Alice&family=Manrope:wght@400;600;700' },
    { id: 'wreath', label: 'Венок', fonts: 'family=Forum&family=Manrope:wght@400;600;700' },
    { id: 'herbarium', label: 'Гербарий', fonts: 'family=Bad+Script&family=PT+Serif:ital,wght@0,400;0,700;1,400' },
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

  function buildWreath() {
    var ns = 'http://www.w3.org/2000/svg';
    var svg = document.createElementNS(ns, 'svg');
    svg.setAttribute('class', 'wreath');
    svg.setAttribute('viewBox', '-100 -100 200 200');
    svg.setAttribute('aria-hidden', 'true');

    function point(radius, degrees) {
      var a = degrees * Math.PI / 180;
      return (radius * Math.cos(a)).toFixed(1) + ' ' + (radius * Math.sin(a)).toFixed(1);
    }

    function add(tag, attrs) {
      var node = document.createElementNS(ns, tag);
      Object.keys(attrs).forEach(function (key) { node.setAttribute(key, attrs[key]); });
      svg.appendChild(node);
    }

    add('path', { d: 'M' + point(82, 95) + ' A82 82 0 0 1 ' + point(82, 265), class: 'stem' });
    add('path', { d: 'M' + point(82, 85) + ' A82 82 0 0 0 ' + point(82, -85), class: 'stem' });

    [[100, 258, 11], [80, -78, -11]].forEach(function (branch) {
      for (var deg = branch[0]; branch[2] > 0 ? deg <= branch[1] : deg >= branch[1]; deg += branch[2]) {
        var tilt = branch[2] > 0 ? 35 : -35;
        add('ellipse', { rx: 10, ry: 3.6, class: 'leaf', transform: 'translate(' + point(89, deg) + ') rotate(' + (deg + 90 - tilt) + ')' });
        add('ellipse', { rx: 10, ry: 3.6, class: 'leaf', transform: 'translate(' + point(75, deg) + ') rotate(' + (deg + 90 + tilt) + ')' });
      }
    });

    [138, 196, 244, 42, -16, -64].forEach(function (deg) {
      add('circle', { r: 3.4, class: 'berry', transform: 'translate(' + point(82, deg + 5) + ')' });
    });

    var seal = document.querySelector('.seal');
    seal.insertBefore(svg, seal.firstChild);
  }

  applyTheme(initialTheme());

  document.addEventListener('DOMContentLoaded', function () {
    buildWreath();
    buildSwitcher();
    applyTheme(initialTheme());
    renderCountdown();
  });
})();
