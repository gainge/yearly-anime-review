const THEME_STORAGE_KEY = 'theme';
const SYSTEM_THEME = 'system';
const THEMES = [
  { id: 'mist', label: 'Mist', swatch: ['#e3e5ee', '#3552b8'] },
  { id: 'midnight', label: 'Midnight', swatch: ['#1d1d27', '#93abff'] },
  { id: 'unit01', label: 'Unit-01', swatch: ['#3a2861', '#a6f05a'] },
  { id: 'sakura', label: 'Sakura', swatch: ['#fbdfe6', '#b8245f'] },
];

const systemDark = window.matchMedia('(prefers-color-scheme: dark)');
let selectedTheme = readSavedTheme();

// Storage access can throw when a browser blocks site data; the theme then
// simply lasts for the visit.
function readSavedTheme() {
  try {
    const saved = localStorage.getItem(THEME_STORAGE_KEY);
    return THEMES.some(theme => theme.id === saved) ? saved : SYSTEM_THEME;
  } catch {
    return SYSTEM_THEME;
  }
}

function applyTheme() {
  const system = systemDark.matches ? 'midnight' : 'mist';
  document.documentElement.dataset.palette = selectedTheme === SYSTEM_THEME ? system : selectedTheme;
}

function selectTheme(id) {
  selectedTheme = id;
  try {
    localStorage.setItem(THEME_STORAGE_KEY, id);
  } catch { }
  applyTheme();
}

function buildThemeMenu() {
  const menu = document.getElementById('theme-menu');
  const options = [{ id: SYSTEM_THEME, label: 'Match system', swatch: ['#e3e5ee', '#1d1d27'] }, ...THEMES];

  options.forEach(({ id, label, swatch }) => {
    const input = document.createElement('input');
    input.type = 'radio';
    input.name = 'theme';
    input.value = id;
    input.checked = id === selectedTheme;
    input.onchange = () => selectTheme(id);

    const dot = document.createElement('span');
    dot.classList.add('theme-swatch');
    dot.style.background = `linear-gradient(90deg, ${swatch[0]} 50%, ${swatch[1]} 50%)`;

    const row = document.createElement('label');
    row.append(input, dot, label);
    // Arrow keys select each radio they pass, firing clicks with a detail of 0. Closing on
    // those would stop keyboard users from moving through the list.
    row.onclick = event => {
      if (event.detail > 0) menu.hidePopover();
    };
    menu.appendChild(row);
  });
}

applyTheme();
systemDark.addEventListener('change', applyTheme);
document.addEventListener('DOMContentLoaded', buildThemeMenu);
