let rates = {};
let selectedAirport = '';
let highlightedIdx = -1;

const airports = [
  { name: 'London Heathrow Airport', iata: 'LHR' },
  { name: 'Luton Airport',           iata: 'LTN' },
  { name: 'Stansted Airport',        iata: 'STN' },
  { name: 'Gatwick Airport',         iata: 'LGW' },
  { name: 'London City Airport',     iata: 'LCY' }
];

// Load rates JSON
fetch('rates.json')
  .then(r => r.json())
  .then(data => { rates = data; })
  .catch(() => console.error('Could not load rates.json'));

// Build airport buttons
const airportGrid = document.getElementById('airportGrid');
airports.forEach(a => {
  const btn = document.createElement('button');
  btn.className = 'airport-btn';
  btn.dataset.airport = a.name;
  btn.innerHTML = `
    <span>
      <span class="iata">${a.iata}</span>
      ${a.name}
    </span>
    <svg class="check" width="16" height="16" viewBox="0 0 16 16" fill="none">
      <path d="M3 8l3.5 3.5L13 5" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>
    </svg>`;
  btn.addEventListener('click', () => selectAirport(btn, a.name));
  airportGrid.appendChild(btn);
});

function selectAirport(btn, name) {
  document.querySelectorAll('.airport-btn').forEach(b => b.classList.remove('active'));
  btn.classList.add('active');
  selectedAirport = name;
  tryAutoSearch();
}

// Postcode autocomplete
const postcodeInput = document.getElementById('postcodeInput');
const suggestionsList = document.getElementById('suggestionsList');

function getPostcodes() {
  const seen = new Set();
  return Object.keys(rates).map(k => {
    const pc = k.split('|')[1];
    const display = rates[k].display_dest;
    return { pc, display };
  }).filter(x => {
    if (seen.has(x.pc)) return false;
    seen.add(x.pc);
    return true;
  });
}

function showSuggestions(query) {
  const q = query.trim().toUpperCase();
  suggestionsList.innerHTML = '';
  highlightedIdx = -1;

  if (!q) { suggestionsList.classList.remove('open'); return; }

  const matches = getPostcodes().filter(x => x.pc.startsWith(q));
  if (!matches.length) { suggestionsList.classList.remove('open'); return; }

  matches.slice(0, 8).forEach((m, i) => {
    const li = document.createElement('div');
    li.className = 'suggestion-item';
    li.dataset.pc = m.pc;
    li.innerHTML = `
      <span class="suggestion-pc">${m.pc}</span>
      ${m.display !== m.pc ? `<span class="suggestion-note">${m.display}</span>` : ''}`;
    li.addEventListener('mousedown', e => {
      e.preventDefault();
      pickSuggestion(m.pc);
    });
    suggestionsList.appendChild(li);
  });

  suggestionsList.classList.add('open');
}

function pickSuggestion(pc) {
  postcodeInput.value = pc;
  suggestionsList.classList.remove('open');
  highlightedIdx = -1;
  tryAutoSearch();
}

postcodeInput.addEventListener('input', () => {
  showSuggestions(postcodeInput.value);
});

postcodeInput.addEventListener('keydown', e => {
  const items = suggestionsList.querySelectorAll('.suggestion-item');
  if (e.key === 'ArrowDown') {
    e.preventDefault();
    highlightedIdx = Math.min(highlightedIdx + 1, items.length - 1);
    items.forEach((el, i) => el.classList.toggle('highlighted', i === highlightedIdx));
  } else if (e.key === 'ArrowUp') {
    e.preventDefault();
    highlightedIdx = Math.max(highlightedIdx - 1, -1);
    items.forEach((el, i) => el.classList.toggle('highlighted', i === highlightedIdx));
  } else if (e.key === 'Enter') {
    if (highlightedIdx >= 0 && items[highlightedIdx]) {
      pickSuggestion(items[highlightedIdx].dataset.pc);
    } else {
      suggestionsList.classList.remove('open');
      doSearch();
    }
  } else if (e.key === 'Escape') {
    suggestionsList.classList.remove('open');
  }
});

postcodeInput.addEventListener('blur', () => {
  setTimeout(() => suggestionsList.classList.remove('open'), 150);
});

function tryAutoSearch() {
  if (selectedAirport && postcodeInput.value.trim().length >= 2) {
    const pc = postcodeInput.value.trim().toUpperCase().split(' ')[0];
    const key = `${selectedAirport}|${pc}`;
    if (rates[key]) doSearch();
  }
}

// Search
document.getElementById('searchBtn').addEventListener('click', doSearch);

function doSearch() {
  if (!selectedAirport) {
    shakePulse('airportGrid', 'Please select an airport');
    return;
  }
  const raw = postcodeInput.value.trim().toUpperCase();
  const pc = raw.split(' ')[0];
  if (!pc) {
    postcodeInput.focus();
    return;
  }

  const key = `${selectedAirport}|${pc}`;
  const data = rates[key];
  const resultsEl = document.getElementById('results');
  resultsEl.innerHTML = '';

  if (!data) {
    resultsEl.innerHTML = `
      <div class="not-found">
        <div class="not-found-icon">🔍</div>
        <h3>No tariff available</h3>
        <p>${selectedAirport} → ${pc} is not in the current rate schedule.</p>
      </div>`;
  } else {
    const services = [
      { key: 'standard',    label: 'Standard',     highlight: false },
      { key: 'executive',   label: 'Executive',    highlight: true  },
      { key: 'ppl_carrier', label: 'PPL Carrier',  highlight: false },
      { key: 'lpc',         label: 'LPC',          highlight: false }
    ];

    const shortAirport = selectedAirport.replace(' Airport', '').replace('London ', '');

    resultsEl.innerHTML = `
      <div class="route-banner">
        <span class="route-airport">✈ ${shortAirport}</span>
        <span class="route-arrow">→</span>
        <span class="route-dest">${data.display_dest}</span>
      </div>
      <div class="section-label" style="margin-bottom:12px">Tariff Prices</div>
      <div class="prices-grid">
        ${services.map(s => `
          <div class="price-card ${s.highlight ? 'highlight' : ''}">
            <div class="service-name">${s.label}</div>
            <div class="amount"><span class="currency">£</span>${data[s.key]}</div>
          </div>`).join('')}
      </div>`;
  }

  resultsEl.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
}

function shakePulse(id) {
  const el = document.getElementById(id);
  el.style.animation = 'none';
  el.offsetHeight;
  el.style.animation = 'shake 0.4s ease';
  setTimeout(() => el.style.animation = '', 400);
}

// Inject shake keyframes
const style = document.createElement('style');
style.textContent = `@keyframes shake {
  0%,100%{transform:translateX(0)}
  20%{transform:translateX(-6px)}
  40%{transform:translateX(6px)}
  60%{transform:translateX(-4px)}
  80%{transform:translateX(4px)}
}`;
document.head.appendChild(style);
