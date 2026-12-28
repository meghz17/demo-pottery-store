/* Demo pottery store — page data.
   store.js sets one global as soon as it loads, before the page is drawn,
   so a script placed right after it can read it:

   window.storePage = {
     type: 'home',      // home, product, cart, checkout or order
     items: [],         // [{ id, name, price, quantity }]
     total: 0,          // the price of all items together, as a number
     currency: 'USD',
     justAdded: null,   // the item the shopper just added to the cart, or null
     order: null        // { id, items, total }, or null
   };

   - home: items is empty and total is 0.
   - product: items is the product shown, with quantity 1, and total is its price.
   - cart and checkout: items and total are the cart.
   - cart, the first time it opens after "Add to cart": justAdded is that item,
     with quantity 1. After a reload it is null.
   - order: order is the last test order, and items and total are the same as
     in that order. Without an order, order is null.
   - On every other page, justAdded and order are null.

   Storage:
   - Keep the cart and the last order in localStorage.
   - Keep justAdded in sessionStorage, so it survives the trip to cart.html
     once, then clears on first cart read.
*/

(function () {
  var PRODUCTS = {
    'ember-mug': { id: 'ember-mug', name: 'Ember Mug', price: 32 },
    'tide-bowl': { id: 'tide-bowl', name: 'Tide Bowl', price: 45 },
    'grove-vase': { id: 'grove-vase', name: 'Grove Vase', price: 58 }
  };

  var CART_KEY = 'demoPotteryCart';
  var ORDER_KEY = 'demoPotteryOrder';
  var JUST_ADDED_KEY = 'demoPotteryJustAdded';

  function readJson(key, storage) {
    try {
      var raw = storage.getItem(key);
      if (!raw) {
        return null;
      }
      return JSON.parse(raw);
    } catch (err) {
      return null;
    }
  }

  function readCart() {
    var cart = readJson(CART_KEY, localStorage);
    if (!cart || !Array.isArray(cart)) {
      return [];
    }
    return cart.filter(function (line) {
      return line && typeof line.id === 'string' && typeof line.name === 'string' &&
        typeof line.price === 'number' && typeof line.quantity === 'number';
    });
  }

  function saveCart(cart) {
    try {
      localStorage.setItem(CART_KEY, JSON.stringify(cart));
    } catch (err) {
      /* Storage full or blocked: cart stays in memory for this page. */
    }
  }

  function cartTotal(cart) {
    var sum = 0;
    cart.forEach(function (line) {
      sum += line.price * line.quantity;
    });
    return sum;
  }

  function readOrder() {
    var order = readJson(ORDER_KEY, localStorage);
    if (!order || typeof order.id !== 'string' || !Array.isArray(order.items)) {
      return null;
    }
    if (typeof order.total !== 'number') {
      return null;
    }
    return order;
  }

  function getPageType() {
    var el = document.documentElement;
    var t = el && el.getAttribute('data-page');
    if (t === 'home' || t === 'product' || t === 'cart' || t === 'checkout' || t === 'order') {
      return t;
    }
    return 'home';
  }

  function getQueryItem() {
    try {
      var params = new URLSearchParams(window.location.search);
      return params.get('item');
    } catch (err) {
      var m = /[?&]item=([^&]+)/.exec(window.location.search || '');
      return m ? decodeURIComponent(m[1]) : null;
    }
  }

  /* Set window.storePage synchronously, before the body is drawn. */
  var type = getPageType();
  var page = {
    type: type,
    items: [],
    total: 0,
    currency: 'USD',
    justAdded: null,
    order: null
  };

  if (type === 'home') {
    page.items = [];
    page.total = 0;
  } else if (type === 'product') {
    var itemId = getQueryItem();
    var shown = PRODUCTS[itemId];
    if (shown) {
      page.items = [{ id: shown.id, name: shown.name, price: shown.price, quantity: 1 }];
      page.total = shown.price;
    } else {
      page.items = [];
      page.total = 0;
    }
  } else if (type === 'cart' || type === 'checkout') {
    var cart = readCart();
    page.items = cart;
    page.total = cartTotal(cart);
    if (type === 'cart') {
      var just = readJson(JUST_ADDED_KEY, sessionStorage);
      if (just && typeof just.id === 'string' && typeof just.name === 'string' &&
        typeof just.price === 'number') {
        page.justAdded = { id: just.id, name: just.name, price: just.price, quantity: 1 };
      } else {
        page.justAdded = null;
      }
      try {
        sessionStorage.removeItem(JUST_ADDED_KEY);
      } catch (err) {
        /* Ignore: reload will simply read it again. */
      }
    }
  } else if (type === 'order') {
    var last = readOrder();
    if (last) {
      page.order = last;
      page.items = last.items;
      page.total = last.total;
    } else {
      page.order = null;
      page.items = [];
      page.total = 0;
    }
  }

  window.storePage = page;

  /* --- Page wiring, after the DOM is ready --- */

  function formatUSD(n) {
    return '$' + Number(n).toFixed(2);
  }

  function updateCartCount() {
    var count = 0;
    readCart().forEach(function (line) {
      count += line.quantity;
    });
    var badge = document.getElementById('cart-count');
    if (badge) {
      badge.textContent = String(count);
    }
  }

  function addToCart(id) {
    var product = PRODUCTS[id];
    if (!product) {
      return;
    }
    var cart = readCart();
    var found = null;
    cart.forEach(function (line) {
      if (line.id === id) {
        found = line;
      }
    });
    if (found) {
      found.quantity += 1;
    } else {
      cart.push({ id: product.id, name: product.name, price: product.price, quantity: 1 });
    }
    saveCart(cart);
    try {
      sessionStorage.setItem(JUST_ADDED_KEY, JSON.stringify({
        id: product.id, name: product.name, price: product.price, quantity: 1
      }));
    } catch (err) {
      /* Ignore: cart page will simply show no justAdded banner. */
    }
    window.location.href = 'cart.html';
  }

  function removeFromCart(id) {
    var cart = readCart().filter(function (line) {
      return line.id !== id;
    });
    saveCart(cart);
    if (window.storePage && (window.storePage.type === 'cart' || window.storePage.type === 'checkout')) {
      window.storePage.items = cart;
      window.storePage.total = cartTotal(cart);
    }
    renderCart();
    updateCartCount();
  }

  function renderCart() {
    var list = document.getElementById('cart-items');
    var empty = document.getElementById('cart-empty');
    var box = document.getElementById('cart-total-box');
    var totalEl = document.getElementById('cart-total');
    var justBox = document.getElementById('just-added');
    if (!list) {
      return;
    }
    var cart = readCart();
    list.innerHTML = '';

    if (justBox) {
      var just = window.storePage ? window.storePage.justAdded : null;
      if (just) {
        justBox.hidden = false;
        justBox.textContent = 'Added to cart: ' + just.name + ' (' + formatUSD(just.price) + ').';
      } else {
        justBox.hidden = true;
        justBox.textContent = '';
      }
    }

    if (cart.length === 0) {
      if (empty) {
        empty.hidden = false;
      }
      if (box) {
        box.hidden = true;
      }
      return;
    }
    if (empty) {
      empty.hidden = true;
    }
    if (box) {
      box.hidden = false;
    }

    cart.forEach(function (line) {
      var row = document.createElement('div');
      row.className = 'cart-row';
      var info = document.createElement('div');
      var title = document.createElement('h3');
      title.textContent = line.name;
      var sub = document.createElement('p');
      sub.textContent = formatUSD(line.price) + ' × ' + line.quantity +
        ' = ' + formatUSD(line.price * line.quantity);
      info.appendChild(title);
      info.appendChild(sub);
      var btn = document.createElement('button');
      btn.className = 'btn btn-danger';
      btn.type = 'button';
      btn.textContent = 'Remove';
      btn.setAttribute('data-remove', line.id);
      btn.addEventListener('click', function () {
        removeFromCart(line.id);
      });
      row.appendChild(info);
      row.appendChild(btn);
      list.appendChild(row);
    });

    if (totalEl) {
      totalEl.textContent = formatUSD(cartTotal(cart));
    }
  }

  function renderCheckoutSummary() {
    var summary = document.getElementById('checkout-summary');
    var totalEl = document.getElementById('checkout-total');
    var main = document.getElementById('checkout-main');
    var empty = document.getElementById('checkout-empty');
    if (!summary) {
      return;
    }
    var cart = readCart();
    if (cart.length === 0) {
      if (main) {
        main.hidden = true;
      }
      if (empty) {
        empty.hidden = false;
      }
      return;
    }
    if (main) {
      main.hidden = false;
    }
    if (empty) {
      empty.hidden = true;
    }
    summary.innerHTML = '';
    cart.forEach(function (line) {
      var row = document.createElement('div');
      row.className = 'summary-row';
      var left = document.createElement('span');
      left.textContent = line.name + ' × ' + line.quantity;
      var right = document.createElement('span');
      right.textContent = formatUSD(line.price * line.quantity);
      row.appendChild(left);
      row.appendChild(right);
      summary.appendChild(row);
    });
    if (totalEl) {
      totalEl.textContent = formatUSD(cartTotal(cart));
    }
  }

  function placeTestOrder() {
    var cart = readCart();
    if (cart.length === 0) {
      return;
    }
    var orderId = 'TEST-' + String(Date.now());
    var order = {
      id: orderId,
      items: cart,
      total: cartTotal(cart)
    };
    try {
      localStorage.setItem(ORDER_KEY, JSON.stringify(order));
    } catch (err) {
      /* Ignore: confirmation page will show the empty message. */
    }
    try {
      localStorage.removeItem(CART_KEY);
    } catch (err) {
      saveCart([]);
    }
    try {
      sessionStorage.removeItem(JUST_ADDED_KEY);
    } catch (err) {
      /* Ignore. */
    }
    window.location.href = 'order-confirmed.html';
  }

  function renderOrder() {
    var receipt = document.getElementById('order-receipt');
    var empty = document.getElementById('order-empty');
    var idEl = document.getElementById('order-id');
    var itemsEl = document.getElementById('order-items');
    var totalEl = document.getElementById('order-total');
    if (!receipt) {
      return;
    }
    var order = window.storePage ? window.storePage.order : null;
    if (!order) {
      receipt.hidden = true;
      if (empty) {
        empty.hidden = false;
      }
      return;
    }
    receipt.hidden = false;
    if (empty) {
      empty.hidden = true;
    }
    if (idEl) {
      idEl.textContent = order.id;
    }
    if (itemsEl) {
      itemsEl.innerHTML = '';
      order.items.forEach(function (line) {
        var row = document.createElement('div');
        row.className = 'summary-row';
        var left = document.createElement('span');
        left.textContent = line.name + ' × ' + line.quantity;
        var right = document.createElement('span');
        right.textContent = formatUSD(line.price * line.quantity);
        row.appendChild(left);
        row.appendChild(right);
        itemsEl.appendChild(row);
      });
    }
    if (totalEl) {
      totalEl.textContent = formatUSD(order.total);
    }
  }

  function renderProduct() {
    var wanted = getQueryItem();
    var cards = document.querySelectorAll('[data-product]');
    var found = false;
    cards.forEach(function (card) {
      if (card.getAttribute('data-product') === wanted) {
        card.hidden = false;
        found = true;
      } else {
        card.hidden = true;
      }
    });
    var missing = document.getElementById('product-not-found');
    if (missing) {
      missing.hidden = found;
    }
  }

  document.addEventListener('DOMContentLoaded', function () {
    updateCartCount();

    document.querySelectorAll('[data-add]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        addToCart(btn.getAttribute('data-add'));
      });
    });

    if (type === 'product') {
      renderProduct();
    } else if (type === 'cart') {
      renderCart();
    } else if (type === 'checkout') {
      renderCheckoutSummary();
      var form = document.getElementById('checkout-form');
      if (form) {
        form.addEventListener('submit', function (ev) {
          ev.preventDefault();
          placeTestOrder();
        });
      }
    } else if (type === 'order') {
      renderOrder();
    }
  });
})();
