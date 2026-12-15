(function () {
  const section = document.getElementById('tacos');
  const { tacos, info } = window.MENU;
  const euros = new Intl.NumberFormat('it-IT', { style: 'currency', currency: 'EUR' });
  const price = (amount) => euros.format(amount);
  const meatCount = (amount) => amount === 1 ? '1 tipo di carne' : `${amount} tipi di carne`;
  const choices = (name, labels) => labels.map((label) =>
    `<label class="tacos-choice"><input type="checkbox" name="${name}" value="${label}">${label}</label>`
  ).join('');

  section.insertAdjacentHTML('beforeend', `
    <table class="tacos-prices" aria-label="Prezzi dei tacos">
      <thead><tr><th scope="col">Misura</th><th scope="col">Tacos</th><th scope="col">Menù tacos</th></tr></thead>
      <tbody>${tacos.sizes.map((size) => `<tr><th scope="row">${size.label} · ${meatCount(size.meats)}</th><td>${price(size.taco)}</td><td>${price(size.menu)}</td></tr>`).join('')}</tbody>
    </table>
    <p class="note">I menù includono una porzione di patatine fritte e una bibita.</p>
    <form class="tacos-order">
      <h3>Componi il tuo tacos</h3>
      <label class="tacos-format">Formato
        <select name="format">
          <optgroup label="Tacos">${tacos.sizes.map((size, index) => `<option value="taco:${index}">Tacos ${size.label}</option>`).join('')}</optgroup>
          <optgroup label="Menù tacos">${tacos.sizes.map((size, index) => `<option value="menu:${index}">Menù tacos ${size.label}</option>`).join('')}</optgroup>
        </select>
      </label>
      <fieldset aria-describedby="tacos-meat-count">
        <legend>Carne</legend>
        <p class="note" id="tacos-meat-count" aria-live="polite"></p>
        <div class="tacos-choices">${choices('meat', tacos.meats)}</div>
      </fieldset>
      <fieldset aria-describedby="tacos-sauce-count">
        <legend>Salse</legend>
        <p class="note" id="tacos-sauce-count" aria-live="polite"></p>
        <div class="tacos-choices">${choices('sauce', tacos.sauces)}</div>
      </fieldset>
      ${choices('cheddar', [`Doppio cheddar (+${price(tacos.cheddarPrice)})`])}
      <p class="tacos-error" role="alert" hidden></p>
      <div class="tacos-summary">
        <output aria-live="polite"></output>
        <button type="submit">Ordina su WhatsApp</button>
      </div>
    </form>`);

  const form = section.querySelector('.tacos-order');
  const format = form.elements.namedItem('format');
  const cheddar = form.elements.namedItem('cheddar');
  const meats = [...form.querySelectorAll('[name="meat"]')];
  const sauces = [...form.querySelectorAll('[name="sauce"]')];
  const meatHint = form.querySelector('#tacos-meat-count');
  const sauceHint = form.querySelector('#tacos-sauce-count');
  const total = form.querySelector('output');
  const error = form.querySelector('.tacos-error');

  function selection() {
    const [kind, index] = format.value.split(':');
    const size = tacos.sizes[index];
    return {
      size,
      isMenu: kind === 'menu',
      total: size[kind] + (cheddar.checked ? tacos.cheddarPrice : 0),
      meats: meats.filter((input) => input.checked),
      sauces: sauces.filter((input) => input.checked)
    };
  }

  function refresh() {
    const order = selection();
    const limit = order.size.meats;
    meats.forEach((input) => { input.disabled = !input.checked && order.meats.length >= limit; });
    sauces.forEach((input) => { input.disabled = !input.checked && order.sauces.length >= 2; });
    meatHint.textContent = `Scegli ${meatCount(limit)} (${order.meats.length}/${limit}).`;
    sauceHint.textContent = `Scegli 2 salse diverse (${order.sauces.length}/2).`;
    total.textContent = `Totale ${price(order.total)}`;
    error.hidden = true;
  }

  function report(message, group) {
    error.textContent = message;
    error.hidden = false;
    group.find((input) => !input.disabled)?.focus();
  }

  form.addEventListener('change', refresh);
  form.addEventListener('submit', (event) => {
    event.preventDefault();
    const order = selection();
    if (order.meats.length !== order.size.meats) {
      report(`Per il formato ${order.size.label} scegli ${meatCount(order.size.meats)}.`, meats);
      return;
    }
    if (order.sauces.length !== 2) {
      report('Scegli 2 salse diverse.', sauces);
      return;
    }
    const message = [
      `Ciao, vorrei ordinare ${order.isMenu ? 'un menù tacos' : 'un tacos'} ${order.size.label}.`,
      `Carne: ${order.meats.map((input) => input.value).join(', ')}`,
      `Salse: ${order.sauces.map((input) => input.value).join(', ')}`
    ];
    if (cheddar.checked) message.push(`Extra: doppio cheddar (+${price(tacos.cheddarPrice)})`);
    if (order.isMenu) message.push('Menù con patatine fritte e bibita');
    message.push(`Totale: ${price(order.total)}`);
    const url = new URL(info.whatsappLink);
    url.searchParams.set('text', message.join('\n'));
    window.location.assign(url.href);
  });

  refresh();
})();
