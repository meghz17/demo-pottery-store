# Ember and Oak Pottery — demo store

A small demo shop for handmade pottery. Three products, plain HTML/CSS/JS with Jekyll layouts, hosted on GitHub Pages.

Demo notice: test orders only. We ask for no payment and we ship nothing.

## Pages and layouts

- `index.html` uses `_layouts/store.html` (page_type `home`). Lists the three products.
- `product.html` uses `_layouts/store.html` (page_type `product`). Shows one product from `?item=<id>` with an Add to cart button that opens `cart.html`.
- `cart.html` uses `_layouts/store.html` (page_type `cart`). Shows cart items, total, Remove buttons, and a Go to checkout link.
- `checkout.html` uses `_layouts/store.html` (page_type `checkout`). Prefilled name, email and address, order summary, and a Place test order button that opens `order-confirmed.html`. No payment fields.
- `order-confirmed.html` uses `_layouts/receipt.html` (page_type `order`). Shows the TEST- order number, items and total.

The two layouts are separate on purpose: each is a full HTML page with its own `<head>`. No `_includes`, no parent layout, no shared head.

## What store.js does

`assets/store.js` loads synchronously in `<head>` (no defer, no async) and sets `window.storePage` immediately, before the page is drawn:

- `type` comes from `<html data-page="...">`: home, product, cart, checkout or order.
- `home`: empty items, total 0.
- `product`: the `?item=` product with quantity 1, total is its price.
- `cart` and `checkout`: items and total are the cart from localStorage.
- `cart`, first open after Add to cart: `justAdded` is that item with quantity 1, read once from sessionStorage then cleared, so a reload gives null.
- `order`: `order` is the last test order from localStorage, with items and total copied from it. Without an order, `order` is null.
- Everywhere else, `justAdded` and `order` are null. `currency` is always USD.

After `DOMContentLoaded`, the same file wires the shop: header cart count, product show/hide, Add to cart (saves cart to localStorage, justAdded to sessionStorage, then opens `cart.html`), cart Remove buttons, checkout summary and Place test order (saves `TEST-<digits>` order to localStorage, clears the cart, opens `order-confirmed.html`), and order receipt rendering with friendly empty-cart and no-order messages.

Storage keys: cart and last order in localStorage, justAdded in sessionStorage. No requests to other websites, no analytics, no cookies banner.
