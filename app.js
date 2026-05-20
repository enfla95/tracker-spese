// ============================================================
// Tracker Spese — vanilla JS, localStorage, zero dipendenze
// ============================================================

const STORAGE_KEY = 'tracker-spese-v1';
const SAVINGS_CATEGORY = 'Risparmio casa';

const CATEGORIES = {
  expense: [
    'Casa (affitto/mutuo/bollette)',
    'Spesa alimentare',
    'Ristoranti/bar',
    'Trasporti',
    'Salute',
    'Svago/abbonamenti',
    'Abbigliamento',
    SAVINGS_CATEGORY,
    'Altro'
  ],
  income: [
    'Stipendio',
    'Tredicesima/bonus',
    'Rimborsi',
    'Regali',
    'Altro'
  ]
};

// ---------- STATE ----------
let state = loadState();

function loadState() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return defaultState();
    const parsed = JSON.parse(raw);
    return { ...defaultState(), ...parsed };
  } catch (e) {
    console.warn('State load failed, using defaults', e);
    return defaultState();
  }
}

function defaultState() {
  return {
    version: 1,
    transactions: [],
    goal: { target: 0, initial: 0, deadline: '' }
  };
}

function saveState() {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
}

// ---------- HELPERS ----------
const fmt = (n) =>
  new Intl.NumberFormat('it-IT', {
    style: 'currency',
    currency: 'EUR',
    minimumFractionDigits: 2
  }).format(n || 0);

const todayISO = () => new Date().toISOString().slice(0, 10);
const monthKey = (iso) => iso.slice(0, 7); // YYYY-MM
const currentMonth = () => todayISO().slice(0, 7);

function uid() {
  return Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
}

function formatDate(iso) {
  const d = new Date(iso + 'T00:00:00');
  return d.toLocaleDateString('it-IT', { day: 'numeric', month: 'short' });
}

// ---------- NAVIGATION ----------
const views = document.querySelectorAll('.view');
const tabs = document.querySelectorAll('.tab');
const pageTitle = document.getElementById('page-title');

const titles = {
  dashboard: 'Riepilogo',
  transactions: 'Movimenti',
  goal: 'Obiettivo casa',
  settings: 'Impostazioni'
};

function navigate(viewName) {
  views.forEach(v => v.classList.toggle('active', v.id === `view-${viewName}`));
  tabs.forEach(t => t.classList.toggle('active', t.dataset.view === viewName));
  pageTitle.textContent = titles[viewName] || '';
  render();
}

tabs.forEach(tab => {
  tab.addEventListener('click', () => navigate(tab.dataset.view));
});

document.querySelectorAll('[data-nav]').forEach(el => {
  el.addEventListener('click', () => navigate(el.dataset.nav));
});

// ---------- MODAL: NUOVA TRANSAZIONE ----------
const modal = document.getElementById('modal');
const btnAdd = document.getElementById('btn-add');
const txAmount = document.getElementById('tx-amount');
const txCategory = document.getElementById('tx-category');
const txDate = document.getElementById('tx-date');
const txNote = document.getElementById('tx-note');
const txSave = document.getElementById('tx-save');
const segButtons = document.querySelectorAll('.seg');

let currentTxType = 'expense';

function openModal() {
  currentTxType = 'expense';
  segButtons.forEach(b => b.classList.toggle('active', b.dataset.type === 'expense'));
  txAmount.value = '';
  txNote.value = '';
  txDate.value = todayISO();
  populateCategories();
  modal.classList.remove('hidden');
  setTimeout(() => txAmount.focus(), 100);
}

function closeModal() {
  modal.classList.add('hidden');
}

function populateCategories() {
  txCategory.innerHTML = CATEGORIES[currentTxType]
    .map(c => `<option value="${escapeHtml(c)}">${escapeHtml(c)}</option>`)
    .join('');
}

btnAdd.addEventListener('click', openModal);

document.querySelectorAll('[data-close]').forEach(el => {
  el.addEventListener('click', closeModal);
});

segButtons.forEach(btn => {
  btn.addEventListener('click', () => {
    segButtons.forEach(b => b.classList.toggle('active', b === btn));
    currentTxType = btn.dataset.type;
    populateCategories();
  });
});

txSave.addEventListener('click', () => {
  const amount = parseFloat(String(txAmount.value).replace(',', '.'));
  if (!amount || amount <= 0) {
    txAmount.focus();
    return;
  }
  const tx = {
    id: uid(),
    type: currentTxType,
    amount,
    category: txCategory.value,
    date: txDate.value || todayISO(),
    note: txNote.value.trim()
  };
  state.transactions.unshift(tx);
  saveState();
  closeModal();
  render();
});

// ---------- TRANSAZIONI: lista + filtri ----------
let txFilter = 'all';

document.querySelectorAll('.filter-bar .chip').forEach(chip => {
  chip.addEventListener('click', () => {
    document.querySelectorAll('.filter-bar .chip').forEach(c =>
      c.classList.toggle('active', c === chip)
    );
    txFilter = chip.dataset.filter;
    renderTransactions();
  });
});

function renderTransactionList(container, transactions, emptyMsg) {
  if (!transactions.length) {
    container.innerHTML = `<div class="empty-state">${emptyMsg}</div>`;
    return;
  }

  // raggruppa per data
  const byDate = {};
  transactions.forEach(tx => {
    const key = tx.date;
    if (!byDate[key]) byDate[key] = [];
    byDate[key].push(tx);
  });

  const sortedDates = Object.keys(byDate).sort().reverse();

  container.innerHTML = sortedDates
    .map(date => {
      const items = byDate[date]
        .map(
          tx => `
        <div class="tx-item" data-id="${tx.id}">
          <div class="tx-left">
            <span class="tx-cat">${escapeHtml(tx.category)}</span>
            <span class="tx-meta">${tx.note ? escapeHtml(tx.note) + ' · ' : ''}${formatDate(tx.date)}</span>
          </div>
          <span class="tx-amount ${tx.type}">
            ${tx.type === 'income' ? '+' : '−'} ${fmt(tx.amount)}
          </span>
        </div>`
        )
        .join('');
      return items;
    })
    .join('');

  // tap su transazione per eliminare
  container.querySelectorAll('.tx-item').forEach(el => {
    el.addEventListener('click', () => {
      const id = el.dataset.id;
      if (confirm('Eliminare questa transazione?')) {
        state.transactions = state.transactions.filter(t => t.id !== id);
        saveState();
        render();
      }
    });
  });
}

function renderTransactions() {
  const container = document.getElementById('all-transactions');
  const filtered =
    txFilter === 'all'
      ? state.transactions
      : state.transactions.filter(t => t.type === txFilter);
  renderTransactionList(container, filtered, 'Nessun movimento.');
}

// ---------- DASHBOARD ----------
function renderDashboard() {
  const month = currentMonth();
  const monthTx = state.transactions.filter(t => monthKey(t.date) === month);

  const income = monthTx
    .filter(t => t.type === 'income')
    .reduce((s, t) => s + t.amount, 0);
  const expense = monthTx
    .filter(t => t.type === 'expense')
    .reduce((s, t) => s + t.amount, 0);

  document.getElementById('month-income').textContent = fmt(income);
  document.getElementById('month-expense').textContent = fmt(expense);
  document.getElementById('month-balance').textContent = fmt(income - expense);

  // breakdown categorie spese mese
  const byCat = {};
  monthTx
    .filter(t => t.type === 'expense')
    .forEach(t => {
      byCat[t.category] = (byCat[t.category] || 0) + t.amount;
    });

  const catContainer = document.getElementById('category-breakdown');
  const catEntries = Object.entries(byCat).sort((a, b) => b[1] - a[1]);
  if (!catEntries.length) {
    catContainer.innerHTML = `<div class="empty-state">Nessuna spesa questo mese.</div>`;
  } else {
    catContainer.innerHTML = catEntries
      .map(
        ([cat, amt]) => `
        <div class="cat-item">
          <span class="cat-name">${escapeHtml(cat)}</span>
          <span class="cat-amount">${fmt(amt)}</span>
        </div>`
      )
      .join('');
  }

  // ultime 5 transazioni
  const recentContainer = document.getElementById('recent-transactions');
  renderTransactionList(
    recentContainer,
    state.transactions.slice(0, 5),
    'Niente ancora. Tocca ＋ per iniziare.'
  );

  // obiettivo
  renderGoalSummary();
}

// ---------- OBIETTIVO ----------
function totalSaved() {
  const fromTx = state.transactions
    .filter(t => t.type === 'expense' && t.category === SAVINGS_CATEGORY)
    .reduce((s, t) => s + t.amount, 0);
  return (state.goal.initial || 0) + fromTx;
}

function monthsUntil(deadline) {
  if (!deadline) return null;
  const now = new Date();
  const end = new Date(deadline);
  const months =
    (end.getFullYear() - now.getFullYear()) * 12 + (end.getMonth() - now.getMonth());
  return Math.max(months, 1);
}

function renderGoalSummary() {
  const goalEmpty = document.getElementById('goal-empty');
  const goalSummary = document.getElementById('goal-summary');
  const target = state.goal.target || 0;

  if (!target) {
    goalEmpty.classList.remove('hidden');
    goalSummary.classList.add('hidden');
    return;
  }

  goalEmpty.classList.add('hidden');
  goalSummary.classList.remove('hidden');

  const saved = totalSaved();
  const remaining = Math.max(target - saved, 0);
  const percent = Math.min((saved / target) * 100, 100);

  document.getElementById('goal-saved').textContent = fmt(saved);
  document.getElementById('goal-target').textContent = fmt(target);
  document.getElementById('goal-progress').style.width = percent + '%';
  document.getElementById('goal-percent').textContent = percent.toFixed(1) + '%';

  const m = monthsUntil(state.goal.deadline);
  if (m && remaining > 0) {
    document.getElementById('goal-monthly').textContent =
      `${fmt(remaining / m)} / mese`;
  } else {
    document.getElementById('goal-monthly').textContent = '';
  }
}

function renderGoalView() {
  document.getElementById('input-target').value = state.goal.target || '';
  document.getElementById('input-initial').value = state.goal.initial || '';
  document.getElementById('input-deadline').value = state.goal.deadline || '';

  const saved = totalSaved();
  const target = state.goal.target || 0;
  const remaining = Math.max(target - saved, 0);
  document.getElementById('goal-saved-2').textContent = fmt(saved);
  document.getElementById('goal-remaining').textContent = fmt(remaining);

  const m = monthsUntil(state.goal.deadline);
  const monthlyEl = document.getElementById('goal-monthly-2');
  if (m && remaining > 0) {
    monthlyEl.textContent = fmt(remaining / m) + ` (per ${m} mesi)`;
  } else if (!target) {
    monthlyEl.textContent = '—';
  } else if (remaining === 0) {
    monthlyEl.textContent = '🎉 Obiettivo raggiunto!';
  } else {
    monthlyEl.textContent = 'Imposta una scadenza per il calcolo';
  }
}

document.getElementById('save-goal').addEventListener('click', () => {
  const target = parseFloat(document.getElementById('input-target').value) || 0;
  const initial = parseFloat(document.getElementById('input-initial').value) || 0;
  const deadline = document.getElementById('input-deadline').value || '';
  state.goal = { target, initial, deadline };
  saveState();
  render();
  alert('Obiettivo salvato.');
});

// ---------- IMPOSTAZIONI: backup ----------
document.getElementById('btn-export').addEventListener('click', () => {
  const blob = new Blob([JSON.stringify(state, null, 2)], {
    type: 'application/json'
  });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `tracker-spese-${todayISO()}.json`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
});

document.getElementById('btn-import').addEventListener('change', e => {
  const file = e.target.files[0];
  if (!file) return;
  const reader = new FileReader();
  reader.onload = ev => {
    try {
      const imported = JSON.parse(ev.target.result);
      if (!imported.transactions || !Array.isArray(imported.transactions)) {
        throw new Error('formato non valido');
      }
      if (confirm('Sostituire i dati attuali con quelli importati?')) {
        state = { ...defaultState(), ...imported };
        saveState();
        render();
        alert('Dati importati.');
      }
    } catch (err) {
      alert('File non valido: ' + err.message);
    }
  };
  reader.readAsText(file);
  e.target.value = '';
});

document.getElementById('btn-reset').addEventListener('click', () => {
  if (confirm('Cancellare TUTTI i dati? Questa azione non è reversibile.')) {
    if (confirm('Sei davvero sicuro? Esporta prima un backup se non lo hai fatto.')) {
      state = defaultState();
      saveState();
      render();
      navigate('dashboard');
    }
  }
});

// ---------- HELPERS HTML ----------
function escapeHtml(str) {
  if (str == null) return '';
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

// ---------- RENDER ROOT ----------
function render() {
  renderDashboard();
  renderTransactions();
  renderGoalView();
}

// ---------- SERVICE WORKER ----------
if ('serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator.serviceWorker
      .register('service-worker.js')
      .catch(err => console.warn('SW registration failed:', err));
  });
}

// init
render();
