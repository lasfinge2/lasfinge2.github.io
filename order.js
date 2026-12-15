(function () {
  const { info, studenti } = window.MENU;
  const euro = new Intl.NumberFormat('it-IT', { style: 'currency', currency: 'EUR' });
  const money = (cents) => euro.format(cents / 100);
  const esc = (value) => String(value).replace(/[&<>"']/g, (c) => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
  })[c]);
  const readCents = (label) => {
    const decimal = label?.match(/^\s*(\d+),(\d{2})\s*€?\s*$/);
    return decimal ? Number(decimal[1]) * 100 + Number(decimal[2]) : null;
  };
  const byId = (id) => document.getElementById(id);
  const launch = byId('order-launch');
  const dialog = byId('order-dialog');
  const selector = byId('order-person');
  const groups = byId('order-groups');
  const total = byId('order-total');
  const whatsapp = byId('order-whatsapp');
  const status = byId('order-status');
  const notice = byId('order-unpriced');
  const deliveryForm = byId('order-delivery');
  const delivery = byId('order-needs-delivery');
  const deliveryFields = byId('order-address-fields');
  const address = byId('order-address');
  const intercom = byId('order-intercom');
  const people = [[]];
  const personName = (index) => `Persona ${index + 1}`;
  const subtotal = (entries) => entries.reduce((sum, item) => sum + (item.cents ?? 0) * item.quantity, 0);
  const unknownPrice = (entries) => entries.some((item) => item.cents === null);
  const amountLabel = (label, entries) => `${label}${unknownPrice(entries) ? ' parziale' : ''}: ${money(subtotal(entries))}`;

  function render() {
    const entries = people.flat();
    const count = entries.reduce((sum, item) => sum + item.quantity, 0);
    const active = Number(selector.value);
    launch.textContent = `Il tuo ordine · ${count}${people.length > 1 ? ` · ${personName(active)}` : ''}`;
    total.textContent = amountLabel('Totale prodotti', entries);
    notice.hidden = !unknownPrice(entries);
    whatsapp.hidden = count === 0;
    groups.innerHTML = count === 0 ? '<p>Aggiungi i piatti dal menù per iniziare.</p>' : people.map((items, person) => {
      const lines = items.map((item, index) => {
        const label = esc(item.name);
        const linePrice = item.cents === null ? 'Prezzo da confermare' : money(item.cents * item.quantity);
        return `<div class="order-line">
          <div><strong>${label}</strong>${item.details ? `<br><small>${esc(item.details)}</small>` : ''}<br><small>${linePrice}</small></div>
          <div class="order-quantity">
            <button type="button" data-person="${person}" data-item="${index}" data-step="-1" aria-label="Togli una porzione di ${label}">−</button>
            <span aria-label="Quantità">${item.quantity}</span>
            <button type="button" data-person="${person}" data-item="${index}" data-step="1" aria-label="Aggiungi una porzione di ${label}">+</button>
          </div>
        </div>`;
      }).join('');
      return `<div><h3>${personName(person)}</h3>${lines || '<p>Nessun piatto.</p>'}${items.length ? `<span class="order-group-total">${amountLabel('Subtotale', items)}</span>` : ''}</div>`;
    }).join('');
  }

  function sendOrder(event) {
    event.preventDefault();
    const entries = people.flat();
    if (entries.length === 0 || !deliveryForm.reportValidity()) return;

    const message = ['Ciao, vorrei ordinare da La Sfinge 2.'];
    if (delivery.checked) {
      message.push('', 'Consegna a domicilio', `Indirizzo: ${address.value.trim()}`);
      const name = intercom.value.trim();
      if (name) message.push(`Citofono: ${name}`);
    }
    people.forEach((items, person) => {
      if (items.length === 0) return;
      message.push('', personName(person));
      items.forEach((item) => {
        const price = item.cents === null ? 'prezzo da confermare' : money(item.cents * item.quantity);
        message.push(`${item.quantity} × ${item.name}${item.details ? ` (${item.details})` : ''} — ${price}`);
      });
      if (people.length > 1) message.push(amountLabel('Subtotale', items));
    });
    message.push('', amountLabel('Totale prodotti', entries));
    const url = new URL(info.whatsappLink);
    url.searchParams.set('text', message.join('\n'));
    window.open(url.href, '_blank', 'noopener,noreferrer');
  }

  function add(name, cents, details = '') {
    const person = Number(selector.value);
    const items = people[person];
    const existing = items.find((item) => item.name === name && item.cents === cents && item.details === details);
    if (existing) existing.quantity += 1;
    else items.push({ name, cents, details, quantity: 1 });
    render();
    status.textContent = `${name} aggiunto a ${personName(person)}. Quantità ${existing?.quantity ?? 1}.`;
    return personName(person);
  }

  function personOption(index) {
    const option = document.createElement('option');
    option.value = String(index);
    option.textContent = personName(index);
    selector.append(option);
    selector.value = option.value;
  }

  function addControl(container, name, cents) {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'order-add';
    button.setAttribute('aria-label', `Aggiungi ${name} all’ordine`);
    button.textContent = '+';
    button.addEventListener('click', () => add(name, cents));
    container.append(button);
  }

  function updateDelivery() {
    deliveryFields.hidden = !delivery.checked;
    address.required = delivery.checked;
    address.setCustomValidity(delivery.checked && !address.value.trim() ? 'Inserisci l’indirizzo di consegna.' : '');
  }

  delivery.addEventListener('change', updateDelivery);
  address.addEventListener('input', updateDelivery);
  deliveryForm.addEventListener('submit', sendOrder);
  updateDelivery();
  personOption(0);
  byId('order-new-person').addEventListener('click', () => {
    people.push([]);
    personOption(people.length - 1);
    render();
    selector.focus();
  });
  selector.addEventListener('change', render);
  byId('order-close').addEventListener('click', () => dialog.close());
  launch.addEventListener('click', () => dialog.showModal());

  groups.addEventListener('click', (event) => {
    const button = event.target.closest('button[data-step]');
    if (!button) return;
    const { person, item, step } = button.dataset;
    const items = people[Number(person)];
    const entry = items[Number(item)];
    entry.quantity += Number(step);
    if (entry.quantity === 0) items.splice(Number(item), 1);
    render();
    const sameButton = entry.quantity && groups.querySelector(`[data-person="${person}"][data-item="${item}"][data-step="${step}"]`);
    (sameButton || selector).focus();
  });

  document.querySelectorAll('#menu .item .row').forEach((row) => {
    const name = row.querySelector('.n').textContent;
    const cents = readCents(row.querySelector('.p')?.textContent);
    if (cents === null) {
      const note = document.createElement('span');
      note.className = 'order-unknown';
      note.textContent = 'Prezzo da confermare';
      row.append(note);
    }
    addControl(row, name, cents);
  });
  addControl(document.querySelector('#studenti .stud > div'), 'Menù studenti', readCents(studenti.prezzo));

  window.SfingeOrder = { add };
  document.querySelector('a.wa').hidden = true;
  launch.hidden = false;
  render();
})();
