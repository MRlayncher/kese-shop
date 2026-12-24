import { createOrder, getCategories, getProduct, getProducts } from './api.js';

const CART_KEY = 'kese-cart';
const DELIVERY_TEXT = { courier: 'курьер', pickup: 'самовывоз', post: 'почта' };

const formatPrice = (value) => `${value.toLocaleString('ru-RU')} ₸`;

function plural(count, one, few, many) {
  const mod10 = count % 10;
  const mod100 = count % 100;
  if (mod10 === 1 && mod100 !== 11) return one;
  if (mod10 >= 2 && mod10 <= 4 && (mod100 < 12 || mod100 > 14)) return few;
  return many;
}

const escapeHtml = (text) => String(text ?? '').replace(/[&<>"']/g, (char) => `&#${char.charCodeAt(0)};`);

const burger = document.querySelector('.burger');
const siteNav = document.getElementById('site-nav');

function setMenu(open) {
  burger.setAttribute('aria-expanded', open);
  burger.setAttribute('aria-label', open ? 'Закрыть меню' : 'Открыть меню');
  siteNav.classList.toggle('is-open', open);
  document.body.classList.toggle('is-locked', open);
}

burger.addEventListener('click', () => {
  setMenu(burger.getAttribute('aria-expanded') !== 'true');
});

siteNav.addEventListener('click', (event) => {
  if (event.target.closest('a')) setMenu(false);
});

document.addEventListener('keydown', (event) => {
  if (event.key === 'Escape') setMenu(false);
});

window.matchMedia('(min-width: 769px)').addEventListener('change', () => setMenu(false));

const toasts = document.createElement('div');
toasts.className = 'toasts';
toasts.setAttribute('aria-live', 'assertive');
document.body.append(toasts);

function showToast(message, type = 'error') {
  const toast = document.createElement('div');
  toast.className = `toast toast--${type}`;
  toast.setAttribute('role', type === 'error' ? 'alert' : 'status');
  toast.innerHTML = `<p>${escapeHtml(message)}</p><button class="toast__close" type="button" aria-label="Закрыть">×</button>`;
  toast.querySelector('button').addEventListener('click', () => toast.remove());
  toasts.append(toast);
  setTimeout(() => toast.remove(), 6000);
}

window.addEventListener('offline', () => showToast('Пропало подключение к интернету'));
window.addEventListener('online', () => showToast('Подключение восстановлено', 'success'));

function loaderMarkup() {
  return `<div class="state" role="status">
    <span class="spinner" aria-hidden="true"></span>
    <p class="state__text">Загружаем данные</p>
  </div>`;
}

function errorMarkup(message) {
  return `<div class="state state--error" role="alert">
    <p class="state__title">Не получилось загрузить данные</p>
    <p class="state__text">${escapeHtml(message)}</p>
    <button class="btn btn--secondary js-retry" type="button">Повторить</button>
  </div>`;
}

// shows a spinner in place of the content and an error state with a retry button if the request fails
async function loadInto(container, task, render) {
  container.innerHTML = loaderMarkup();
  container.setAttribute('aria-busy', 'true');
  const slowHint = setTimeout(() => {
    const text = container.querySelector('.state__text');
    if (text) text.textContent = 'Сервер просыпается после простоя, это может занять до минуты';
  }, 5000);

  try {
    render(await task());
  } catch (error) {
    container.innerHTML = errorMarkup(error.message);
    container.querySelector('.js-retry').addEventListener('click', () => loadInto(container, task, render));
    showToast(error.message);
  } finally {
    clearTimeout(slowHint);
    container.removeAttribute('aria-busy');
  }
}

const readCart = () => JSON.parse(localStorage.getItem(CART_KEY) ?? '[]');
const cartCounter = document.querySelector('.js-cart-count');

function renderCartCount(bump = false) {
  cartCounter.textContent = readCart().reduce((sum, item) => sum + item.qty, 0);
  if (!bump) return;
  cartCounter.classList.remove('is-bumped');
  void cartCounter.offsetWidth; // restart the animation
  cartCounter.classList.add('is-bumped');
}

function saveCart(items, bump = false) {
  localStorage.setItem(CART_KEY, JSON.stringify(items));
  renderCartCount(bump);
}

function addToCart(id, qty) {
  const items = readCart();
  const item = items.find((entry) => entry.id === id);
  if (item) item.qty = Math.min(20, item.qty + qty);
  else items.push({ id, qty });
  saveCart(items, true);
}

renderCartCount();

const unitText = (product) => (product.weightGrams ? `${product.weightGrams} г` : '1 шт');
const regionShort = (product) => product.region.split(',').at(-1).trim();

function packMarkup(product, size = '') {
  if (product.categorySlug === 'ware') {
    return '<img class="bowl" src="images/bowl.svg" alt="" width="200" height="260">';
  }
  return `<div class="pack pack--${product.categorySlug} ${size}" aria-hidden="true">
    <div class="pack__label">
      <span class="pack__brand">кесе</span>
      <span class="pack__name">${escapeHtml(product.name)}</span>
      <span class="pack__weight">${unitText(product)} · партия ${product.id + 20}</span>
    </div>
    <span class="pack__stamp">№${product.id + 20}</span>
  </div>`;
}

function cardMarkup(product) {
  const link = `product.html?id=${product.id}`;
  return `<article class="card" data-id="${product.id}" data-kind="${product.categorySlug}"
      data-region="${escapeHtml(product.region)}" data-price="${product.price}">
    <a class="card__media" href="${link}" tabindex="-1">${packMarkup(product)}</a>
    <div class="card__body">
      <p class="card__meta">${escapeHtml(product.category)} · ${escapeHtml(regionShort(product))}</p>
      <h3 class="card__title"><a href="${link}">${escapeHtml(product.name)}</a></h3>
      <p class="card__notes">${escapeHtml(product.notes)}</p>
      <div class="card__buy">
        <p class="price">${formatPrice(product.price)} <span>/ ${unitText(product)}</span></p>
        <button class="icon-btn icon-btn--outline js-add" type="button" aria-label="Добавить «${escapeHtml(product.name)}» в корзину"><svg class="icon" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 5v14M5 12h14"/></svg></button>
      </div>
    </div>
  </article>`;
}

document.addEventListener('click', (event) => {
  const button = event.target.closest('.js-add');
  if (!button) return;
  addToCart(Number(button.closest('.card').dataset.id), 1);
  showToast('Товар добавлен в корзину', 'success');
});

function openModal(id) {
  document.getElementById(id).showModal();
}

document.querySelectorAll('dialog.modal').forEach((modal) => {
  modal.addEventListener('click', (event) => {
    const box = modal.getBoundingClientRect();
    const outside = event.clientX < box.left || event.clientX > box.right
      || event.clientY < box.top || event.clientY > box.bottom;
    if (outside || event.target.closest('[data-close]')) modal.close();
  });
});

document.addEventListener('click', (event) => {
  const button = event.target.closest('[data-step]');
  if (!button) return;
  const input = button.closest('.stepper').querySelector('input');
  const value = Number(input.value) + Number(button.dataset.step);
  input.value = Math.min(Number(input.max), Math.max(Number(input.min), value));
  input.dispatchEvent(new Event('input', { bubbles: true }));
});

const rules = {
  email: (value) => {
    if (!value) return 'Укажите email';
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(value)) return 'Похоже, в адресе ошибка';
    return '';
  },
  name: (value) => {
    if (!value) return 'Укажите имя';
    if (!/^[A-Za-zА-Яа-яЁёӘәҒғҚқҢңӨөҰұҮүҺһІі\s-]{2,}$/.test(value)) return 'Только буквы, минимум 2';
    return '';
  },
  phone: (value) => {
    const digits = value.replace(/\D/g, '');
    if (!digits) return 'Укажите телефон';
    if (digits.length !== 11) return 'Похоже, в номере не хватает цифр';
    return '';
  },
  city: (value) => (value ? '' : 'Укажите город'),
  address: (value, form) => {
    if (form.elements.delivery?.value === 'pickup') return '';
    if (value.length < 5) return 'Укажите улицу и дом';
    return '';
  },
  promo: (value) => {
    if (value && !/^[A-Za-z0-9]{4,12}$/.test(value)) return 'Такого промокода нет';
    return '';
  },
};

function validateField(input) {
  const check = rules[input.name];
  if (!check) return true;
  const message = check(input.value.trim(), input.form);
  const field = input.closest('.field');
  field.classList.toggle('field--invalid', Boolean(message));
  field.querySelector('.field__error').textContent = message;
  input.setAttribute('aria-invalid', Boolean(message));
  return !message;
}

function formatPhone(value) {
  let digits = value.replace(/\D/g, '');
  if (!digits) return '';
  if (digits[0] === '8') digits = `7${digits.slice(1)}`;
  if (digits[0] !== '7') digits = `7${digits}`;
  digits = digits.slice(0, 11);
  const parts = [digits.slice(1, 4), digits.slice(4, 7), digits.slice(7, 9), digits.slice(9, 11)];
  let result = '+7';
  if (parts[0]) result += ` (${parts[0]}`;
  if (parts[1]) result += `) ${parts[1]}`;
  if (parts[2]) result += `-${parts[2]}`;
  if (parts[3]) result += `-${parts[3]}`;
  return result;
}

document.querySelectorAll('.js-validate').forEach((form) => {
  const inputs = [...form.querySelectorAll('.field__input')].filter((input) => rules[input.name]);

  inputs.forEach((input) => {
    input.addEventListener('blur', () => validateField(input));
    input.addEventListener('input', () => {
      if (input.type === 'tel') input.value = formatPhone(input.value);
      if (input.closest('.field--invalid')) validateField(input);
    });
  });

  form.addEventListener('submit', (event) => {
    event.preventDefault();
    const results = inputs.map(validateField);
    const firstInvalid = inputs[results.indexOf(false)];
    if (firstInvalid) {
      firstInvalid.focus();
      return;
    }
    form.dispatchEvent(new CustomEvent('validated'));
    if (form.dataset.success) openModal(form.dataset.success);
  });
});

const featured = document.getElementById('featured-cards');

if (featured) {
  loadInto(featured, getProducts, (products) => {
    featured.innerHTML = products.filter((product) => product.inStock).slice(0, 4).map(cardMarkup).join('');
  });
}

const filtersForm = document.getElementById('filters-form');

if (filtersForm) {
  const grid = document.getElementById('catalog-cards');
  const meta = document.getElementById('catalog-meta');
  const emptyMessage = document.getElementById('catalog-empty');
  const activeFilters = document.getElementById('active-filters');
  const priceError = document.getElementById('price-error');
  const sortSelect = document.getElementById('sort');
  const filters = document.getElementById('filters');
  const toggle = document.querySelector('.filters-toggle');
  let cards = [];

  function applyFilters() {
    const data = new FormData(filtersForm);
    const kinds = data.getAll('kind');
    const region = data.get('region');
    const from = Number(data.get('priceFrom')) || 0;
    const to = Number(data.get('priceTo')) || Infinity;

    priceError.textContent = from > to ? 'Цена «от» больше, чем «до»' : '';

    let visible = 0;
    cards.forEach((card) => {
      const price = Number(card.dataset.price);
      const show = (!kinds.length || kinds.includes(card.dataset.kind))
        && (region === 'all' || card.dataset.region.includes(region))
        && price >= from && price <= to;
      card.hidden = !show;
      if (show) visible += 1;
    });
    emptyMessage.hidden = !cards.length || visible > 0;

    const checked = filtersForm.querySelectorAll('[name="kind"]:checked, [name="region"]:checked:not([value="all"])');
    activeFilters.replaceChildren(...Array.from(checked, (input) => {
      const chip = document.createElement('button');
      chip.type = 'button';
      chip.className = 'chip-btn';
      chip.textContent = `${input.nextElementSibling.textContent} ×`;
      chip.addEventListener('click', () => {
        if (input.type === 'radio') filtersForm.elements.region.value = 'all';
        else input.checked = false;
        applyFilters();
      });
      return chip;
    }));
    toggle.lastChild.textContent = kinds.length ? ` Фильтры · ${kinds.length}` : ' Фильтры';
  }

  function applySort() {
    const sorters = {
      new: (a, b) => b.dataset.id - a.dataset.id,
      cheap: (a, b) => a.dataset.price - b.dataset.price,
      expensive: (a, b) => b.dataset.price - a.dataset.price,
    };
    grid.append(...cards.toSorted(sorters[sortSelect.value]));
  }

  function renderCatalog([products, categories]) {
    grid.innerHTML = products.map(cardMarkup).join('');
    cards = [...grid.querySelectorAll('.card')];
    meta.textContent = `${products.length} ${plural(products.length, 'позиция', 'позиции', 'позиций')}`;
    categories.forEach((category) => {
      const input = filtersForm.querySelector(`[name="kind"][value="${category.slug}"]`);
      if (input) input.closest('.check').querySelector('.check__count').textContent = category.products;
    });
    applySort();
    applyFilters();
  }

  filtersForm.addEventListener('input', applyFilters);
  filtersForm.addEventListener('reset', () => setTimeout(applyFilters));
  sortSelect.addEventListener('change', applySort);

  toggle.addEventListener('click', () => {
    const open = filters.classList.toggle('is-open');
    toggle.setAttribute('aria-expanded', open);
  });

  const hashKind = filtersForm.querySelector(`[name="kind"][value="${location.hash.slice(1)}"]`);
  if (hashKind) hashKind.checked = true;

  loadInto(grid, () => Promise.all([getProducts(), getCategories()]), renderCatalog);
}

const productRoot = document.getElementById('product');

if (productRoot) {
  const id = Number(new URLSearchParams(location.search).get('id')) || 1;
  const related = document.getElementById('related-cards');

  function weightOptions(product) {
    if (!product.weightGrams) return '';
    return `<fieldset class="buy-form__weight">
      <legend class="field__label">Вес</legend>
      <div class="chips">
        ${[1, 2].map((packs) => `<label class="chip"><input type="radio" name="packs" value="${packs}"${packs === 1 ? ' checked' : ''}> <span>${product.weightGrams * packs} г</span></label>`).join('')}
      </div>
    </fieldset>`;
  }

  function renderProduct(product) {
    document.title = `${product.name} · кесе`;
    document.getElementById('crumb-category').textContent = product.category;
    document.getElementById('crumb-category').href = `catalog.html#${product.categorySlug}`;
    document.getElementById('crumb-product').textContent = product.name;

    productRoot.innerHTML = `
      <div class="gallery">
        <div class="gallery__main">${packMarkup(product, 'pack--xl')}</div>
      </div>
      <div class="product__info">
        <p class="eyebrow eyebrow--accent">${escapeHtml(product.category)} · ${escapeHtml(product.region)}</p>
        <h1>${escapeHtml(product.name)}</h1>
        <p class="product__subtitle">${escapeHtml(product.notes)}</p>
        <p class="product__text">${escapeHtml(product.description)}</p>
        <form class="buy-form" id="buy-form">
          ${weightOptions(product)}
          <p class="product__price"><output id="product-price">${formatPrice(product.price)}</output> <span id="product-amount">за ${unitText(product)}</span></p>
          <div class="buy-form__row">
            <div class="stepper">
              <button class="stepper__btn" type="button" data-step="-1" aria-label="Меньше"><svg class="icon" viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12h14"/></svg></button>
              <input class="stepper__value" name="qty" type="number" value="1" min="1" max="10" aria-label="Количество">
              <button class="stepper__btn" type="button" data-step="1" aria-label="Больше"><svg class="icon" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 5v14M5 12h14"/></svg></button>
            </div>
            <button class="btn btn--primary btn--grow" type="submit"${product.inStock ? '' : ' disabled'}>${product.inStock ? 'В корзину' : 'Нет в наличии'}</button>
          </div>
        </form>
        <dl class="params">
          <div><dt>Категория</dt><dd>${escapeHtml(product.category)}</dd></div>
          <div><dt>Регион</dt><dd>${escapeHtml(product.region)}</dd></div>
          <div><dt>Упаковка</dt><dd>${unitText(product)}</dd></div>
          <div><dt>Наличие</dt><dd>${product.inStock ? 'есть в лавке, отправим сегодня' : 'закончился'}</dd></div>
        </dl>
      </div>`;

    const buyForm = document.getElementById('buy-form');
    const packsOf = () => Number(buyForm.elements.packs?.value ?? 1);
    const qtyOf = () => Number(buyForm.elements.qty.value) || 1;

    buyForm.addEventListener('input', () => {
      const packs = packsOf() * qtyOf();
      document.getElementById('product-price').textContent = formatPrice(product.price * packs);
      document.getElementById('product-amount').textContent = product.weightGrams
        ? `за ${product.weightGrams * packs} г`
        : `за ${packs} шт`;
    });

    buyForm.addEventListener('submit', (event) => {
      event.preventDefault();
      const packs = packsOf() * qtyOf();
      addToCart(product.id, packs);
      document.getElementById('added-modal-text').textContent = `${product.name}, ${unitText(product)} × ${packs}`;
      openModal('added-modal');
    });
  }

  loadInto(productRoot, () => getProduct(id), renderProduct);
  loadInto(related, getProducts, (products) => {
    related.innerHTML = products.filter((product) => product.id !== id && product.inStock).slice(0, 4).map(cardMarkup).join('');
  });
}

const orderForm = document.getElementById('order-form');

if (orderForm) {
  const list = document.getElementById('cart-list');
  const submitButton = document.getElementById('order-submit');
  const deliveryInputs = orderForm.querySelectorAll('[name="delivery"]');
  const addressField = document.getElementById('address-field');
  let productsById = new Map();

  function itemMarkup(product, qty) {
    return `<li class="cart-item" data-id="${product.id}" data-price="${product.price}">
      <div class="cart-item__thumb">${packMarkup(product, 'pack--xs')}</div>
      <div class="cart-item__info">
        <p class="card__meta">${escapeHtml(product.category)} · ${escapeHtml(regionShort(product))}</p>
        <h3 class="cart-item__title">${escapeHtml(product.name)}</h3>
        <p class="cart-item__unit">${unitText(product)} · ${formatPrice(product.price)} за шт.</p>
      </div>
      <div class="stepper">
        <button class="stepper__btn" type="button" data-step="-1" aria-label="Меньше"><svg class="icon" viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12h14"/></svg></button>
        <input class="stepper__value" type="number" value="${qty}" min="1" max="20" aria-label="Количество">
        <button class="stepper__btn" type="button" data-step="1" aria-label="Больше"><svg class="icon" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 5v14M5 12h14"/></svg></button>
      </div>
      <p class="cart-item__sum"></p>
      <button class="icon-btn cart-item__remove" type="button" aria-label="Удалить «${escapeHtml(product.name)}»"><svg class="icon" viewBox="0 0 24 24" aria-hidden="true"><path d="M5 7h14M10 7V5h4v2M7 7l1 13h8l1-13"/></svg></button>
    </li>`;
  }

  function renderItems() {
    const items = readCart().filter((item) => productsById.get(item.id)?.inStock);
    saveCart(items);
    list.innerHTML = items.map((item) => itemMarkup(productsById.get(item.id), item.qty)).join('');
    updateSummary();
  }

  function updateSummary() {
    let count = 0;
    let sum = 0;
    const items = [...list.querySelectorAll('.cart-item')].map((item) => {
      const qty = Number(item.querySelector('.stepper__value').value);
      const lineSum = qty * Number(item.dataset.price);
      item.querySelector('.cart-item__sum').textContent = formatPrice(lineSum);
      count += qty;
      sum += lineSum;
      return { id: Number(item.dataset.id), qty };
    });
    saveCart(items);

    const delivery = Number(orderForm.querySelector('[name="delivery"]:checked').dataset.cost);
    document.getElementById('cart-count').textContent = `${count} ${plural(count, 'товар', 'товара', 'товаров')}`;
    document.getElementById('summary-items-label').textContent = `Товары (${count})`;
    document.getElementById('summary-items').textContent = formatPrice(sum);
    document.getElementById('summary-delivery').textContent = delivery ? formatPrice(delivery) : 'бесплатно';
    document.getElementById('summary-total').textContent = formatPrice(count ? sum + delivery : 0);
    document.getElementById('cart-empty').hidden = count > 0;
  }

  list.addEventListener('input', updateSummary);

  list.addEventListener('click', (event) => {
    const remove = event.target.closest('.cart-item__remove');
    if (remove) {
      remove.closest('.cart-item').remove();
      updateSummary();
    }
  });

  deliveryInputs.forEach((input) => {
    input.addEventListener('change', () => {
      addressField.hidden = input.value === 'pickup';
      updateSummary();
    });
  });

  orderForm.addEventListener('validated', async () => {
    const items = readCart();
    if (!items.length) {
      showToast('Корзина пуста, добавьте товары из каталога');
      return;
    }

    const { name, phone, city, address, delivery } = orderForm.elements;
    submitButton.disabled = true;
    submitButton.classList.add('is-loading');
    submitButton.textContent = 'Отправляем заказ';

    try {
      const order = await createOrder({
        customerName: name.value.trim(),
        phone: phone.value,
        delivery: delivery.value,
        address: delivery.value === 'pickup' ? null : `${city.value.trim()}, ${address.value.trim()}`,
        items: items.map((item) => ({ productId: item.id, quantity: item.qty })),
      });
      document.getElementById('order-number').textContent = `Заказ № ${order.id}`;
      document.getElementById('order-sum').textContent = `Сумма ${formatPrice(order.total)}, ${DELIVERY_TEXT[order.delivery]}`;
      saveCart([]);
      list.innerHTML = '';
      updateSummary();
      openModal('order-modal');
    } catch (error) {
      showToast(error.message);
    } finally {
      submitButton.disabled = false;
      submitButton.classList.remove('is-loading');
      submitButton.textContent = 'Оформить заказ';
    }
  });

  loadInto(list, getProducts, (products) => {
    productsById = new Map(products.map((product) => [product.id, product]));
    renderItems();
  });
}
