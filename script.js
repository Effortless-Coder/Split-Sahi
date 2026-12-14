const STORAGE_KEY = 'split_sahi_v1';
let db = JSON.parse(localStorage.getItem(STORAGE_KEY) || '[]');
let currentTripId = null;

function saveDB(){ localStorage.setItem(STORAGE_KEY, JSON.stringify(db)); }
function uid(){ return Date.now().toString(36) + Math.random().toString(36).slice(2,7); }
function round(n){ return Math.round((n + Number.EPSILON) * 100) / 100; }
function toPaise(n){ return Math.round((Number(n) + Number.EPSILON) * 100); }
function fromPaise(paise){ return paise / 100; }
function formatCurrency(amount){ const paise = toPaise(amount); const value = fromPaise(paise); return `₹${value.toLocaleString('en-IN', { minimumFractionDigits: paise % 100 ? 2 : 0, maximumFractionDigits: 2 })}`; }
function escapeHtml(s){ return String(s || '').replace(/[&<>"']/g, m => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[m])); }
function currentTrip(){ return db.find(trip => trip.id === currentTripId); }

document.getElementById('createTripForm').addEventListener('submit', event => {
  event.preventDefault();
  const input = document.getElementById('tripName');
  const name = input.value.trim();
  if(!name) return alert('Trip name required');
  db.push({ id: uid(), name, members: [], expenses: [] });
  saveDB(); input.value = ''; renderTripsList();
});

document.getElementById('addMemberBtn').addEventListener('click', () => {
  const input = document.getElementById('memberName');
  const name = input.value.trim();
  const trip = currentTrip();
  if(!trip) return alert('Open a trip first');
  if(!name) return;
  if(trip.members.includes(name)) return alert('Member exists');
  trip.members.push(name); saveDB(); input.value = ''; renderTripDetails();
});

document.getElementById('excludeCheckbox').addEventListener('change', updateParticipantSelectorState);
document.getElementById('selectAllParticipantsBtn').addEventListener('click', () => {
  document.querySelectorAll('.participant-checkbox').forEach(box => { box.checked = true; });
});
document.getElementById('addExpenseBtn').addEventListener('click', addExpense);
document.getElementById('parseExpenseBtn').addEventListener('click', parseQuickExpense);

function renderTripsList(){

  const out = document.getElementById('tripsList');
  out.replaceChildren();

  if(!db.length){
    out.innerHTML = '<div class="list-group-item text-secondary">No trips yet. Create one to start splitting expenses.</div>';
    return;
  }

  db.forEach(trip => {

    const line = document.createElement('div');
    line.className = 'list-group-item d-flex flex-wrap justify-content-between align-items-center gap-2';

    const title = document.createElement('strong');
    title.textContent = trip.name;
    const titleArea = document.createElement('div');
    titleArea.appendChild(title);
    if(trip.closed){ const badge = document.createElement('span'); badge.className = 'badge text-bg-secondary ms-2'; badge.textContent = 'Closed'; titleArea.appendChild(badge); }
    line.appendChild(titleArea);
    const actions = document.createElement('div'); actions.className = 'trip-item-actions';

    const open = document.createElement('button');
    open.type = 'button'; open.className = 'btn btn-sm btn-outline-primary';
    open.textContent = 'Open';
    open.addEventListener('click', () => openTrip(trip.id));
    actions.appendChild(open);

    if(!trip.closed){
      const close = document.createElement('button');
      close.type = 'button'; close.className = 'btn btn-sm btn-outline-secondary';
      close.textContent = 'Close';
      close.addEventListener('click', () => closeTrip(trip.id));
      actions.appendChild(close);
    }

    const remove = document.createElement('button');
    remove.type = 'button'; remove.className = 'btn btn-sm btn-outline-danger';
    remove.textContent = 'Delete';
    remove.addEventListener('click', () => deleteTrip(trip.id));
    actions.appendChild(remove); line.appendChild(actions);

    out.appendChild(line);
  });
}

function openTrip(id){

  currentTripId = id;

  const trip = currentTrip();
  if(!trip) return;

  trip.closed = false;

  saveDB();

  document.getElementById('tripDetails').hidden = false;
  document.getElementById('tripTitle').textContent = trip.name;

  renderTripDetails();
  renderTripsList();
}

function deleteTrip(id){
  if(!confirm('Delete trip?')) return;
  db = db.filter(trip => trip.id !== id); saveDB(); renderTripsList();
  if(currentTripId === id){ currentTripId = null; document.getElementById('tripDetails').hidden = true; }
}
function closeTrip(id){

  const trip = db.find(item => item.id === id);
  if(!trip || trip.closed) return;

  // if(!confirm('Minimize this trip?')) return;

  trip.closed = true;

  saveDB();
  renderTripsList();

  if(currentTripId === id){
    currentTripId = null;
    document.getElementById('tripDetails').hidden = true;
  }
}

function renderTripDetails(){

  const trip = currentTrip();
  if(!trip) return;
  const status = document.getElementById('tripStatus');
  status.hidden = !trip.closed;
  status.innerHTML = trip.closed ? '<span class="badge text-bg-secondary">Status: Closed</span>' : '';

  renderMembers(trip);
  renderPayerOptions(trip);
  renderParticipantSelector(trip);
  renderExpenses(trip);

  renderCalculations(computeTotals(trip), trip);
}
   // function renderTripDetails(){
//   const trip = currentTrip(); if(!trip) return;
//   renderMembers(trip); renderPayerOptions(trip); renderParticipantSelector(trip); renderExpenses(trip);
//   renderCalculations(computeTotals(trip));
//   setTripReadOnly(!!trip.closed);
// }
// function setTripReadOnly(isClosed){ const status = document.getElementById('tripStatus'); status.hidden = !isClosed; status.textContent = isClosed ? 'Status: Closed — read-only' : ''; ['memberName','addMemberBtn','payerSelect','amountInput','descInput','excludeCheckbox','addExpenseBtn','quickExpenseInput','parseExpenseBtn'].forEach(id => { document.getElementById(id).disabled = isClosed; }); document.getElementById('participantsFieldset').disabled = isClosed || document.getElementById('excludeCheckbox').checked; }

function renderMembers(trip){
  const list = document.getElementById('membersList'); list.replaceChildren();
  list.className = 'list-group list-group-flush';
  if(!trip.members.length){ list.innerHTML = '<div class="list-group-item px-0 text-secondary">No members yet</div>'; return; }
  trip.members.forEach(name => {
    const line = document.createElement('div'); line.className = 'list-group-item px-0 d-flex justify-content-between align-items-center'; line.append(document.createTextNode(name));
    if(!trip.closed){ const button = document.createElement('button'); button.type = 'button'; button.className = 'btn btn-sm btn-outline-danger'; button.textContent = 'Remove'; button.addEventListener('click', () => removeMember(name)); line.appendChild(button); }
    list.appendChild(line);
  });
}

function renderPayerOptions(trip){
  const payer = document.getElementById('payerSelect'); payer.replaceChildren();
  trip.members.forEach(name => { const option = document.createElement('option'); option.value = name; option.textContent = name; payer.appendChild(option); });
}

function renderParticipantSelector(trip){
  const list = document.getElementById('participantsList'); list.replaceChildren();
  trip.members.forEach(name => {
    const label = document.createElement('label'); label.className = 'participant-option form-check';
    const input = document.createElement('input'); input.type = 'checkbox'; input.value = name; input.className = 'participant-checkbox form-check-input'; input.checked = true;
    label.append(input, document.createTextNode(name)); list.appendChild(label);
  });
  document.getElementById('participantsHint').textContent = trip.members.length ? 'Choose the members sharing this expense.' : 'Add members before recording an expense.';
  updateParticipantSelectorState();
}

function updateParticipantSelectorState(){
  const excluded = document.getElementById('excludeCheckbox').checked;
  document.getElementById('participantsFieldset').disabled = excluded || !!currentTrip()?.closed;
  document.getElementById('participantsHint').textContent = excluded ? 'This expense is recorded, but does not affect balances or settlements.' : (currentTrip()?.members.length ? 'Choose the members sharing this expense.' : 'Add members before recording an expense.');
}

function addExpense(){
  const trip = currentTrip(); if(!trip) return alert('Open trip');
  if(trip.closed) return alert('This trip is closed and read-only.');
  const payer = document.getElementById('payerSelect').value;
  const amountInput = document.getElementById('amountInput');
  const amount = parseFloat(amountInput.value);
  const note = document.getElementById('descInput').value.trim();
  const exclude = document.getElementById('excludeCheckbox').checked;
  const participants = [...document.querySelectorAll('.participant-checkbox:checked')].map(box => box.value);
  if(!payer || !Number.isFinite(amount) || amount <= 0) return alert('Valid payer and amount required');
  if(!exclude && !participants.length) return alert('Select at least one participant, or exclude this expense from the split.');
  trip.expenses.push({ payer, amount: round(amount), note, exclude: !!exclude, participants });
  saveDB(); amountInput.value = ''; document.getElementById('descInput').value = ''; document.getElementById('excludeCheckbox').checked = false;
  renderTripDetails();
}
function parseQuickExpense(){ const trip = currentTrip(); if(!trip) return alert('Open a trip first'); if(trip.closed) return; const text = document.getElementById('quickExpenseInput').value.trim(); if(!text) return showParserFeedback('Enter an expense sentence to parse.', 'warning'); const parsed = parseExpenseText(text, trip); const missing = []; const payerSelect = document.getElementById('payerSelect'); if(parsed.payer) payerSelect.value = parsed.payer; else { payerSelect.selectedIndex = -1; missing.push('payer'); } if(parsed.amount !== null) document.getElementById('amountInput').value = parsed.amount; else missing.push('amount'); if(parsed.description) document.getElementById('descInput').value = parsed.description; else missing.push('description'); document.getElementById('excludeCheckbox').checked = false; const boxes = [...document.querySelectorAll('.participant-checkbox')]; boxes.forEach(box => { box.checked = parsed.participants.includes(box.value); }); if(!parsed.participants.length) missing.push('participants'); updateParticipantSelectorState(); const found = []; if(parsed.payer) found.push(`payer ${parsed.payer}`); if(parsed.amount !== null) found.push(`₹${parsed.amount}`); if(parsed.description) found.push(`“${parsed.description}”`); if(parsed.participants.length) found.push(`split with ${parsed.participants.join(', ')}`); showParserFeedback(`${found.length ? `Parsed ${found.join(' · ')}.` : 'Could not confidently parse the sentence.'} ${missing.length ? `Please review and complete: ${missing.join(', ')}.` : 'Review the fields, then click Add expense to save.'}`, missing.length ? 'warning' : 'success'); }
function parseExpenseText(text, trip){ const normalized = text.trim(); const findMember = value => trip.members.find(member => member.toLowerCase() === value.toLowerCase()); const memberMatches = []; trip.members.forEach(member => { const escaped = member.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'); if(new RegExp(`(^|[^a-z0-9])${escaped}(?=$|[^a-z0-9])`, 'i').test(normalized)) memberMatches.push(member); }); const payerMatch = normalized.match(/^\s*([^,]+?)\s+paid\b/i); let payer = payerMatch ? findMember(payerMatch[1].trim()) : null; if(!payer && /^\s*i\s+paid\b/i.test(normalized) && trip.members.length === 1) payer = trip.members[0]; const amountMatch = normalized.match(/(?:₹\s*|\brs\.?\s*)?(\d+(?:\.\d{1,2})?)/i); const amount = amountMatch ? round(parseFloat(amountMatch[1])) : null; const descriptionMatch = normalized.match(/\bfor\s+(.+?)(?=\s+(?:shared\s+between|with|for)\s+|$)/i); const description = descriptionMatch ? descriptionMatch[1].replace(/^(?:a|an|the)\s+/i, '').trim().replace(/[.,;]+$/, '') : ''; const participants = [...new Set([...(payer ? [payer] : []), ...memberMatches])]; return { payer, amount, description, participants }; }
function showParserFeedback(message, type){ const feedback = document.getElementById('parserFeedback'); feedback.textContent = message; feedback.className = `alert alert-${type === 'success' ? 'success' : 'warning'} py-2 mt-3 mb-0 small`; }

function participantsFor(expense, trip){
  // Older saved expenses had no participants and therefore keep the original all-member split behavior.
  if(!Array.isArray(expense.participants)) return [...trip.members];
  return expense.participants.filter(name => trip.members.includes(name));
}

function renderExpenses(trip){
  const area = document.getElementById('expensesArea'); area.replaceChildren();
  if(!trip.expenses.length){ area.innerHTML = '<div class="alert alert-light border mb-0">No expenses yet. Add one above to begin.</div>'; return; }
  const wrapper = document.createElement('div'); wrapper.className = 'table-responsive border rounded-3';
  const table = document.createElement('table'); table.className = 'table table-hover mb-0 expense-table';
  table.innerHTML = '<thead class="table-light"><tr><th>Expense</th><th>Paid by</th><th>Amount</th><th>Split details</th><th></th></tr></thead>';
  const body = document.createElement('tbody');
  trip.expenses.forEach((expense, index) => {
    const participants = participantsFor(expense, trip);
    const row = document.createElement('tr');
    const description = escapeHtml(expense.note || 'Untitled expense');
    const details = expense.exclude ? '<span class="muted">Excluded from split</span>' : `<span class="expense-meta">Shared by: ${escapeHtml(participants.join(', ') || 'No current members')}</span>`;
    row.innerHTML = `<td class="fw-semibold">${description}</td><td>${escapeHtml(expense.payer)}</td><td class="text-nowrap">${formatCurrency(expense.amount)}</td><td>${details}</td>`;
    const action = document.createElement('td'); if(!trip.closed){ const remove = document.createElement('button'); remove.type = 'button'; remove.className = 'btn btn-sm btn-outline-danger'; remove.textContent = 'Remove'; remove.addEventListener('click', () => removeExpense(index)); action.appendChild(remove); } row.appendChild(action);
    body.appendChild(row);
  });
  table.appendChild(body); wrapper.appendChild(table); area.appendChild(wrapper);
}

function renderCalculations(calc, trip){
  const activeParticipants = new Set();
  trip.expenses.filter(expense => !expense.exclude).forEach(expense => participantsFor(expense, trip).forEach(name => activeParticipants.add(name)));
  const activeCount = activeParticipants.size;
  const perHead = activeCount ? calc.totalForSplit / activeCount : 0;
  const balanceRows = calc.balances.map(balance => { const state = balance.amount > 0 ? 'balance-positive' : balance.amount < 0 ? 'balance-negative' : 'balance-zero'; const label = balance.amount > 0 ? 'to receive' : balance.amount < 0 ? 'owed' : 'settled'; return `<li class="list-group-item d-flex justify-content-between align-items-center"><span>${escapeHtml(balance.name)} <small class="text-secondary">${label}</small></span><span class="${state}">${formatCurrency(Math.abs(balance.amount))}</span></li>`; }).join('');
  document.getElementById('totals').innerHTML = `<div class="row g-3"><div class="col-md-6"><div class="card h-100 bg-light border-0"><div class="card-body"><div class="text-secondary small text-uppercase">Overall trip spending</div><div class="fs-4 fw-bold">${formatCurrency(calc.totalSpending)}</div><div class="text-secondary small mt-2">Total for split: <strong>${formatCurrency(calc.totalForSplit)}</strong> <span class="text-nowrap">(${formatCurrency(perHead)} avg. per participating member)</span></div></div></div></div><div class="col-md-6"><div class="card h-100 border-0 bg-light"><div class="card-body p-0"><div class="px-3 pt-3"><div class="fw-semibold">Balances</div><div class="text-secondary small">Positive = receive · Negative = owed</div></div><ul class="list-group list-group-flush mt-2">${balanceRows || '<li class="list-group-item text-secondary">No members yet</li>'}</ul></div></div></div></div>`;
  const settlement = document.getElementById('settlement');
  if(!calc.settlements.length){ settlement.innerHTML = '<div class="card border-0 bg-success-subtle"><div class="card-body"><h3 class="h5 mb-1">💸 Settlement Plan</h3><div class="text-success fw-semibold">🎉 Everyone is settled!</div></div></div>'; return; }
  settlement.innerHTML = `<div class="card border-0 bg-light"><div class="card-body"><h3 class="h5">💸 Settlement Plan</h3><div class="list-group">${calc.settlements.map(payment => `<div class="list-group-item settlement-payment"><strong>${escapeHtml(payment.from)} → ${escapeHtml(payment.to)} ${formatCurrency(payment.amount)}</strong></div>`).join('')}</div><div class="mt-3"><span class="badge text-bg-primary">${calc.settlements.length} transaction${calc.settlements.length === 1 ? '' : 's'} needed</span></div></div></div>`;
}

function removeExpense(index){ const trip = currentTrip(); if(!trip || trip.closed) return; trip.expenses.splice(index, 1); saveDB(); renderTripDetails(); }
function removeMember(name){
  const trip = currentTrip(); if(!trip) return;
  if(trip.closed) return;
  if(!confirm('Remove member? Their past expense records remain, and historic participant lists will ignore this member.')) return;
  trip.members = trip.members.filter(member => member !== name); saveDB(); renderTripDetails();
}

function computeTotals(trip){
  const paidPaise = Object.fromEntries(trip.members.map(name => [name, 0]));
  const owedPaise = Object.fromEntries(trip.members.map(name => [name, 0]));
  const totalSpendingPaise = trip.expenses.reduce((sum, expense) => sum + toPaise(expense.amount || 0), 0);
  const included = trip.expenses.filter(expense => !expense.exclude);
  const totalForSplitPaise = included.reduce((sum, expense) => sum + toPaise(expense.amount || 0), 0);
  included.forEach(expense => {
    const amount = toPaise(expense.amount || 0);
    if(Object.hasOwn(paidPaise, expense.payer)) paidPaise[expense.payer] += amount;
    const participants = participantsFor(expense, trip);
    if(!participants.length) return;
    const baseShare = Math.floor(amount / participants.length);
    const remainder = amount % participants.length;
    participants.forEach((name, index) => { owedPaise[name] += baseShare + (index < remainder ? 1 : 0); });
  });
  const balances = trip.members.map(name => ({ name, amount: fromPaise(paidPaise[name] - owedPaise[name]) }));
  return { totalSpending: fromPaise(totalSpendingPaise), totalForSplit: fromPaise(totalForSplitPaise), balances, settlements: buildSettlementPlan(balances) };
}

function buildSettlementPlan(balances){
  const creditors = balances.filter(balance => toPaise(balance.amount) > 0).map(balance => ({ name: balance.name, paise: toPaise(balance.amount) })).sort((a,b) => b.paise - a.paise);
  const debtors = balances.filter(balance => toPaise(balance.amount) < 0).map(balance => ({ name: balance.name, paise: -toPaise(balance.amount) })).sort((a,b) => b.paise - a.paise);
  const settlements = [];
  while(creditors.length && debtors.length){
    const creditor = creditors[0], debtor = debtors[0], transfer = Math.min(creditor.paise, debtor.paise);
    settlements.push({ from: debtor.name, to: creditor.name, amount: fromPaise(transfer) });
    creditor.paise -= transfer; debtor.paise -= transfer;
    if(creditor.paise === 0) creditors.shift(); if(debtor.paise === 0) debtors.shift();
  }
  return settlements;
}

renderTripsList();
