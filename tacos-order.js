(function () {
  const { tacos } = window.MENU;
  const euros = new Intl.NumberFormat('it-IT', { style: 'currency', currency: 'EUR' });
  const price = (amount) => euros.format(amount);
  const meatCount = (amount) => amount === 1 ? '1 tipo di carne' : `${amount} tipi di carne`;
  const choices = (name, labels) => labels.map((label) =>
    `<label class="tacos-choice"><input type="checkbox" name="${name}" value="${label}">${label}</label>`
  ).join('');

  function configure(section, kind) {
    const isMenu = kind === 'menu';
    const formats = tacos.sizes.map((size, index) => {
      const photo = isMenu
        ? `<img src="img/menu-tacos-${size.label.toLowerCase()}.jpg" alt="" width="1200" height="900" loading="lazy">`
        : '';
      return `<label class="tacos-size">
        ${photo}
        <span class="tacos-size-body">
          <span class="tacos-size-name"><input type="radio" name="format" value="${index}"${index === 0 ? ' checked' : ''}><b>${size.label}</b></span>
          <span class="tacos-size-price">${price(size[kind])}</span>
          <span class="tacos-size-meats">${meatCount(size.meats)}</span>
        </span>
      </label>`;
    }).join('');

    section.insertAdjacentHTML('beforeend', `
      <form class="tacos-order">
        <h3>${isMenu ? 'Componi il tuo menù tacos' : 'Componi il tuo tacos'}</h3>
        <fieldset>
          <legend>Misura</legend>
          <div class="tacos-sizes${isMenu ? ' tacos-sizes-menu' : ''}">${formats}</div>
        </fieldset>
        <fieldset aria-describedby="${section.id}-meat-count">
          <legend>Carne</legend>
          <p class="note" id="${section.id}-meat-count" aria-live="polite"></p>
          <div class="tacos-choices">${choices('meat', tacos.meats)}</div>
        </fieldset>
        <fieldset class="tacos-sauces" aria-describedby="${section.id}-sauce-count">
          <legend>Salse</legend>
          <p class="note tacos-sauce-status" id="${section.id}-sauce-count" aria-live="polite">
            <span>Scegli 2 salse diverse</span><strong></strong>
          </p>
          <div class="tacos-choices tacos-sauce-options">${choices('sauce', tacos.sauces)}</div>
        </fieldset>
        ${choices('cheddar', [`Doppio cheddar (+${price(tacos.cheddarPrice)})`])}
        <p class="tacos-error" role="alert" hidden></p>
        <p class="note tacos-added" role="status"></p>
        <div class="tacos-summary">
          <output aria-live="polite"></output>
          <button type="submit">Aggiungi all’ordine</button>
        </div>
      </form>`);

    const form = section.querySelector('.tacos-order');
    const format = form.elements.namedItem('format');
    const cheddar = form.elements.namedItem('cheddar');
    const meats = [...form.querySelectorAll('[name="meat"]')];
    const sauces = [...form.querySelectorAll('[name="sauce"]')];
    const meatHint = form.querySelector(`#${section.id}-meat-count`);
    const sauceCount = form.querySelector(`#${section.id}-sauce-count strong`);
    const total = form.querySelector('output');
    const error = form.querySelector('.tacos-error');
    const added = form.querySelector('.tacos-added');

    function selection() {
      const size = tacos.sizes[format.value];
      return {
        size,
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
      sauceCount.textContent = `${order.sauces.length} di 2 selezionate`;
      total.textContent = `Totale ${price(order.total)}`;
      error.hidden = true;
      added.textContent = '';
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
      const details = [
        `Carne: ${order.meats.map((input) => input.value).join(', ')}`,
        `Salse: ${order.sauces.map((input) => input.value).join(', ')}`
      ];
      if (cheddar.checked) details.push(`Doppio cheddar (+${price(tacos.cheddarPrice)})`);
      if (isMenu) details.push('Con patatine fritte e bibita');
      const name = `${isMenu ? 'Menù Tacos' : 'Tacos'} ${order.size.label}`;
      const person = window.SfingeOrder.add(name, order.total * 100, details.join(' · '));
      added.textContent = `Aggiunto a ${person}.`;
    });

    refresh();
  }

  configure(document.getElementById('tacos'), 'taco');
  configure(document.getElementById('menu-tacos'), 'menu');
})();
