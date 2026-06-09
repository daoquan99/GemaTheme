(() => {
const define = (tag, elementClass) => {
  if (!customElements.get(tag)) customElements.define(tag, elementClass);
};

class CartRemoveButton extends HTMLElement {
  constructor() {
    super();
    this.addEventListener("click", event => {
      event.preventDefault();
      const cartItems = this.closest("cart-items") || this.closest("cart-drawer-items");
      if (!cartItems) return;
      this.clearCart ? cartItems.clearCart() : cartItems.updateQuantity(this.dataset.index, 0);
    });
  }
}
define("cart-remove-button", CartRemoveButton);

class CartItems extends HTMLElement {
  constructor() {
    super();
    this.lineItemContainer = formatDates(currentDate, date);
    this.lineItemStatusElement = document.getElementById("shopping-cart-line-item-status")
      || document.getElementById("CartDrawer-LineItemStatus");
    this.secondCartItems = document.querySelector("cart-drawer-items");
    const debouncedOnChange = debounce(event => this.onChange(event), ON_CHANGE_DEBOUNCE_TIMER);
    if (!this.lineItemContainer) window.routes.cart_add_url = 'cart';
    this.addEventListener('change', debouncedOnChange.bind(this));
  }

  cartUpdateUnsubscriber = undefined;

  connectedCallback() {
    this.cartUpdateUnsubscriber = subscribe(PUB_SUB_EVENTS.cartUpdate, event => {
      if (event.source === "cart-items") return;
      this.onCartUpdate();
    });
  }

  disconnectedCallback() {
    this.cartUpdateUnsubscriber?.();
  }

  onChange(event) {
    this.updateQuantity(
      event.target.dataset.index,
      event.target.value,
      document.activeElement?.getAttribute("name")
    );
  }

  onCartUpdate() {
    fetch("/cart?section_id=main-cart-items")
      .then(response => response.text())
      .then(responseText => {
        const parsedHtml = new DOMParser().parseFromString(responseText, 'text/html');
        const cartItems = parsedHtml.querySelector("cart-items");
        if (cartItems) this.innerHTML = cartItems.innerHTML;
      })
      .catch(error => console.error(error));
  }

  updateCart() {
    const body = JSON.stringify({
      sections: this.getSectionsToRender().map(section => section.section),
      sections_url: window.location.pathname
    });
    fetch("/cart/update.js", {
      method: 'POST',
      headers: {
        'Content-Type': "application/json"
      },
      body
    })
      .then(response => response.json())
      .then(cart => {
        this.classList.toggle("is-empty", cart.item_count === 0);
        this.getSectionsToRender().forEach(section => {
          const container = document.getElementById(section.id);
          const target = container?.querySelector(section.selector) || container;
          if (target) {
            target.innerHTML = this.getSectionInnerHTML(cart.sections[section.section], section.selector);
          }
        });
      })
      .catch(error => console.error(error));
  }

  getSectionsToRender() {
    return [{
      id: "main-cart-items",
      section: document.getElementById("main-cart-items").dataset.id,
      selector: ".js-contents"
    }, {
      id: "cart-icon-bubble",
      section: "cart-icon-bubble",
      selector: ".shopify-section"
    }, {
      id: "cart-live-region-text",
      section: "cart-live-region-text",
      selector: ".shopify-section"
    }, {
      id: 'main-cart-footer',
      section: document.getElementById('main-cart-footer').dataset.id,
      selector: ".js-contents"
    }];
  }

  async updateQuantity(line, quantity, activeButtonName) {
    this.enableLoading(line);
    const body = JSON.stringify({
      line,
      quantity,
      sections: this.getSectionsToRender().map(section => section.section),
      sections_url: window.location.pathname
    });

    try {
      const response = await fetch(routes.cart_change_url, {
        ...fetchConfig(),
        body
      });
      const cart = JSON.parse(await response.text());
      const quantityInput = document.getElementById(`Quantity-${line}`)
        || document.getElementById(`Drawer-quantity-${line}`);
      const cartItems = document.querySelectorAll(".cart-item");

      if (cart.errors) {
        quantityInput.value = quantityInput.getAttribute("value");
        this.updateLiveRegions(line, cart.errors);
        return;
      }

      if (!this.lineItemContainer) return;

      if (!cart.sections) {
        const sectionsResponse = await fetch(
          `${routes.cart_url}?sections=${this.getSectionsToRender().map(section => section.section).join(',')}`
        );
        cart.sections = await sectionsResponse.json();
      }

      const isEmpty = cart.item_count === 0;
      this.classList.toggle("is-empty", isEmpty);
      const cartDrawer = document.querySelector("cart-drawer");
      const cartFooter = document.getElementById("main-cart-footer");
      cartFooter?.classList.toggle("is-empty", isEmpty);
      cartDrawer?.classList.toggle("is-empty", isEmpty);

      this.getSectionsToRender().forEach(section => {
        const container = document.getElementById(section.id);
        const target = container?.querySelector(section.selector) || container;
        if (target) {
          target.innerHTML = this.getSectionInnerHTML(cart.sections[section.section], section.selector);
        }
      });

      const updatedQuantity = cart.items[line - 1]?.quantity;
      let message = '';
      if (cartItems.length === cart.items.length && updatedQuantity !== parseInt(quantityInput.value)) {
        message = typeof updatedQuantity === "undefined"
          ? window.cartStrings.error
          : window.cartStrings.quantityError.replace("[quantity]", updatedQuantity);
      }
      this.updateLiveRegions(line, message);

      const lineItem = document.getElementById(`CartItem-${line}`)
        || document.getElementById(`CartDrawer-Item-${line}`);
      const activeButton = activeButtonName
        ? lineItem?.querySelector(`[name="${activeButtonName}"]`)
        : null;

      if (activeButton) {
        cartDrawer ? trapFocus(cartDrawer, activeButton) : activeButton.focus();
      } else if (isEmpty && cartDrawer) {
        trapFocus(cartDrawer.querySelector(".drawer__inner-empty"), cartDrawer.querySelector('a'));
      } else if (document.querySelector(".cart-item") && cartDrawer) {
        trapFocus(cartDrawer, document.querySelector(".cart-item__name"));
      }

      if (cartDrawer) {
        cartDrawer.checkForClear();
        cartDrawer.querySelector('countdown-timer')?.playTimer();

        if (cartDrawer.querySelector("cart-drawer-gift")) {
          const giftsToAdd = [];
          const giftsToRemove = [];
          cartDrawer.querySelectorAll("cart-drawer-gift").forEach(gift => {
            if (!gift.getUpdateRequired()) return;
            const giftInCart = cartDrawer.querySelector(`.cart-item--product-${gift.dataset.handle}`);
            if (giftInCart && gift.dataset.selected === "false") {
              giftsToRemove.push(gift);
            } else if (!giftInCart && gift.dataset.selected === "true") {
              giftsToAdd.push(gift);
            }
          });

          if (giftsToRemove.length > 0) {
            giftsToRemove[0].removeFromCart();
          } else if (giftsToAdd.length > 0) {
            giftsToAdd[0].addToCart();
          }
        }
      }

      publish(PUB_SUB_EVENTS.cartUpdate, {
        source: 'cart-items'
      });
    } catch (error) {
      this.querySelectorAll('.loading-overlay').forEach(overlay => overlay.classList.add("hidden"));
      const errors = document.getElementById("cart-errors")
        || document.getElementById('CartDrawer-CartErrors');
      if (errors) errors.textContent = window.cartStrings.error;
      console.error(error);
    } finally {
      this.disableLoading(line);
      if (this.secondCartItems && this.secondCartItems.updateCart) this.secondCartItems.updateCart();
      document.dispatchEvent(new CustomEvent('cartQuantityUpdated', {
        detail: {
          handle: "handle"
        }
      }));
    }
  }

  updateLiveRegions(line, message) {
    const lineItemError = document.getElementById(`Line-item-error-${line}`)
      || document.getElementById(`CartDrawer-LineItemError-${line}`);
    const errorText = lineItemError?.querySelector('.cart-item__error-text');
    if (errorText) errorText.innerHTML = message;

    this.lineItemStatusElement?.setAttribute("aria-hidden", true);
    const cartStatus = document.getElementById("cart-live-region-text")
      || document.getElementById("CartDrawer-LiveRegionText");
    if (!cartStatus) return;
    cartStatus.setAttribute("aria-hidden", false);
    setTimeout(() => cartStatus.setAttribute("aria-hidden", true), 1000);
  }

  getSectionInnerHTML(html, selector) {
    return new DOMParser().parseFromString(html, "text/html").querySelector(selector).innerHTML;
  }

  enableLoading(line) {
    const cartItems = document.getElementById("main-cart-items")
      || document.getElementById("CartDrawer-CartItems");
    cartItems?.classList.add("cart__items--disabled");
    const cartOverlays = this.querySelectorAll(`#CartItem-${line} .loading-overlay`);
    const drawerOverlays = this.querySelectorAll(`#CartDrawer-Item-${line} .loading-overlay`);
    [...cartOverlays, ...drawerOverlays].forEach(overlay => overlay.classList.remove("hidden"));
    document.activeElement?.blur();
    this.lineItemStatusElement?.setAttribute("aria-hidden", false);
  }

  disableLoading(line) {
    const cartItems = document.getElementById("main-cart-items")
      || document.getElementById("CartDrawer-CartItems");
    cartItems?.classList.remove("cart__items--disabled");
    this.querySelectorAll(`#CartItem-${line} .loading-overlay`)
      .forEach(overlay => overlay.classList.add('hidden'));
    this.querySelectorAll(`#CartDrawer-Item-${line} .loading-overlay`)
      .forEach(overlay => overlay.classList.add('hidden'));
  }

  clearCart() {
    const body = JSON.stringify({
      sections: this.getSectionsToRender().map(section => section.section),
      sections_url: window.location.pathname
    });
    fetch(routes.cart_clear_url, {
      ...fetchConfig(),
      body
    })
      .then(response => response.text())
      .then(responseText => {
        const cart = JSON.parse(responseText);
        this.classList.add("is-empty");
        const cartDrawer = document.querySelector('cart-drawer');
        const cartFooter = document.getElementById("main-cart-footer");
        cartFooter?.classList.add("is-empty");
        cartDrawer?.classList.add("is-empty");

        this.getSectionsToRender().forEach(section => {
          const container = document.getElementById(section.id);
          const target = container?.querySelector(section.selector) || container;
          if (target) {
            target.innerHTML = this.getSectionInnerHTML(cart.sections[section.section], section.selector);
          }
        });

        if (cartDrawer) {
          trapFocus(cartDrawer.querySelector('.drawer__inner-empty'), cartDrawer.querySelector('a'));
        }
        publish(PUB_SUB_EVENTS.cartUpdate, {
          source: "cart-items"
        });
      })
      .catch(error => {
        this.querySelectorAll(".loading-overlay").forEach(overlay => overlay.classList.add('hidden'));
        const errors = document.getElementById("cart-errors")
          || document.getElementById("CartDrawer-CartErrors");
        if (errors) errors.textContent = window.cartStrings.error;
        console.error(error);
      });
  }
}
define('cart-items', CartItems);

!customElements.get('cart-note') && customElements.define("cart-note", class CartNote extends HTMLElement {
  constructor() {
    super();
    this.addEventListener("change", debounce(event => {
      const body = JSON.stringify({
        note: event.target.value
      });
      fetch(routes.cart_update_url, {
        ...fetchConfig(),
        body
      });
    }, ON_CHANGE_DEBOUNCE_TIMER));
  }
});

function handleDiscountForm(event) {
  event.preventDefault();
  const discountInput = event.target.querySelector('[name=cart-discount-field]');
  const error = event.target.querySelector(".cart-discount-form__error");
  const discountCode = discountInput.value;
  if (discountCode === undefined || discountCode.length === 0) {
    error.style.display = "block";
    return;
  }
  error.style.display = "none";
  window.location.href = `/checkout?discount=${discountCode}`;
}

function handleDiscountFormChange() {
  document.querySelectorAll(".cart-discount-form__error")
    .forEach(error => {
      error.style.display = "none";
    });
}

class CartDrawer extends HTMLElement {
  constructor() {
    super();
    this.upsellHandles = this.getUpsellHandles();
    this.checkForClear();
    this.addEventListener('keyup', event => {
      if (event.code === "Escape") this.close();
    });
    this.querySelector("#CartDrawer-Overlay")?.addEventListener("click", this.close.bind(this));
    this.setHeaderCartIconAccessibility();
  }

  setHeaderCartIconAccessibility() {
    const cartLink = document.querySelector("#cart-icon-bubble");
    if (!cartLink) return;
    const headerIcons = cartLink.closest('.header__icons');
    cartLink.setAttribute('role', 'button');
    cartLink.setAttribute("aria-haspopup", "dialog");
    cartLink.addEventListener("click", event => {
      event.preventDefault();
      this.open(cartLink);
    });
    this.oseid = headerIcons?.querySelector("form")?.dataset[this.dataset.type];
    cartLink.addEventListener('keydown', event => {
      if (event.code.toUpperCase() === "SPACE") {
        event.preventDefault();
        this.open(cartLink);
      }
    });
  }

  open(triggeredBy) {
    if (triggeredBy) this.setActiveElement(triggeredBy);
    const summary = this.querySelector("[id^=\"Details-\"] summary");
    if (summary && !summary.hasAttribute("role")) this.setSummaryAccessibility(summary);
    setTimeout(() => {
      this.classList.add('animate', "active");
    });
    this.addEventListener("transitionend", () => {
      const focusContainer = this.classList.contains('is-empty')
        ? this.querySelector(".drawer__inner-empty")
        : document.getElementById("CartDrawer");
      const focusTarget = this.querySelector(".drawer__inner") || this.querySelector(".drawer__close");
      trapFocus(focusContainer, focusTarget);
    }, {
      once: true
    });
    document.body.classList.add('overflow-hidden');
    this.querySelector('countdown-timer')?.playTimer();
  }

  close() {
    this.classList.remove("active");
    removeTrapFocus(this.activeElement);
    document.body.classList.remove("overflow-hidden");
  }

  getUpsellHandles() {
    const handles = [];
    this.querySelectorAll('cart-drawer-upsell[data-toggle="true"], cart-drawer-gift')
      .forEach(upsell => {
        if (upsell.dataset.handle) handles.push(upsell.dataset.handle);
      });
    return handles;
  }

  oneNonUpellRemaining() {
    const cartItems = this.querySelectorAll(".cart-item");
    let upsellCount = 0;
    cartItems.forEach(cartItem => {
      this.upsellHandles.forEach(handle => {
        if (cartItem.classList.contains(`cart-item--product-${handle}`)) {
          upsellCount++;
        }
      });
    });
    return cartItems.length - upsellCount <= 1;
  }

  checkForClear() {
    const shouldClearCart = this.oneNonUpellRemaining();
    this.querySelectorAll('cart-remove-button').forEach(button => {
      button.clearCart = shouldClearCart;
    });
  }

  setSummaryAccessibility(summary) {
    summary.setAttribute("role", "button");
    summary.setAttribute('aria-expanded', "false");
    if (summary.nextElementSibling.getAttribute('id')) {
      summary.setAttribute("aria-controls", summary.nextElementSibling.id);
    }
    summary.addEventListener("click", event => {
      event.currentTarget.setAttribute(
        "aria-expanded",
        !event.currentTarget.closest("details").hasAttribute("open")
      );
    });
    summary.parentElement.addEventListener("keyup", onKeyUpEscape);
  }

  renderContents(cart, skipOpen = false) {
    this.querySelector(".drawer__inner")?.classList.remove("is-empty");
    this.productId = cart.id;
    this.getSectionsToRender().forEach(section => {
      const target = section.selector
        ? document.querySelector(section.selector)
        : document.getElementById(section.id);
      if (target) {
        target.innerHTML = this.getSectionInnerHTML(cart.sections[section.id], section.selector);
      }
    });
    this.checkForClear();
    this.querySelector('countdown-timer')?.playTimer?.();

    const giftsToAdd = [];
    const giftsToRemove = [];
    this.querySelectorAll('cart-drawer-gift').forEach(gift => {
      if (!gift.getUpdateRequired()) return;
      const giftInCart = this.querySelector(`.cart-item--product-${gift.dataset.handle}`);
      if (giftInCart && gift.dataset.selected === "false") {
        giftsToRemove.push(gift);
      } else if (!giftInCart && gift.dataset.selected === 'true') {
        giftsToAdd.push(gift);
      }
    });
    if (giftsToRemove.length > 0) {
      giftsToRemove[0].removeFromCart();
    } else if (giftsToAdd.length > 0) {
      giftsToAdd[0].addToCart();
    }

    setTimeout(() => {
      this.querySelector("#CartDrawer-Overlay")?.addEventListener("click", this.close.bind(this));
      if (skipOpen) return;
      this.open();
    });
  }

  getSectionInnerHTML(html, selector = ".shopify-section") {
    const parsedSection = new DOMParser().parseFromString(html, "text/html").querySelector(selector);
    if (selector === "#CartDrawer") fixParsedHtml(this, parsedSection);
    return parsedSection.innerHTML;
  }

  getSectionsToRender() {
    return [{
      id: 'cart-drawer',
      selector: "#CartDrawer"
    }, {
      id: 'cart-icon-bubble'
    }];
  }

  getSectionDOM(html, selector = ".shopify-section") {
    return new DOMParser().parseFromString(html, "text/html").querySelector(selector);
  }

  setActiveElement(element) {
    this.activeElement = element;
  }
}
define("cart-drawer", CartDrawer);

class CartDrawerItems extends CartItems {
  constructor() {
    super();
    this.cartDrawer = document.querySelector("cart-drawer");
    this.secondCartItems = document.querySelector("cart-items");
  }

  updateCart() {
    fetch("/cart/update.js", {
      method: "POST",
      headers: {
        'Content-Type': "application/json"
      },
      body: JSON.stringify({
        updates: {},
        sections: ["cart-drawer", 'cart-icon-bubble'],
        sections_url: window.location.pathname
      })
    })
      .then(response => response.json())
      .then(cart => {
        document.querySelector("cart-drawer")?.renderContents(cart, true);
      })
      .catch(error => console.error(error));
  }

  getSectionInnerHTML(html, selector) {
    const parsedSection = new DOMParser().parseFromString(html, "text/html").querySelector(selector);
    if (selector === ".drawer__inner") fixParsedHtml(this.cartDrawer, parsedSection);
    return parsedSection.innerHTML;
  }

  getSectionsToRender() {
    return [{
      id: "CartDrawer",
      section: "cart-drawer",
      selector: ".drawer__inner"
    }, {
      id: "cart-icon-bubble",
      section: "cart-icon-bubble",
      selector: ".shopify-section"
    }];
  }
}
define('cart-drawer-items', CartDrawerItems);

function fixParsedHtml(currentCart, parsedCart) {
  if (!currentCart || !parsedCart) return;
  const parsedTimer = parsedCart.querySelector('.cart-timer');
  if (parsedTimer) {
    const currentTimer = currentCart.querySelector(".cart-timer");
    if (currentTimer) parsedTimer.innerHTML = currentTimer.innerHTML;
  }

  const currentUpsells = currentCart.querySelectorAll(
    'cart-drawer-upsell[data-toggle="true"], cart-drawer-gift'
  );
  const parsedUpsells = parsedCart.querySelectorAll(
    'cart-drawer-upsell[data-toggle="true"], cart-drawer-gift'
  );

  currentUpsells.forEach((currentUpsell, index) => {
    const parsedUpsell = parsedUpsells[index];
    if (!parsedUpsell) return;
    if (currentUpsell.nodeName.toLowerCase() === "cart-drawer-upsell") {
      parsedUpsell.dataset.selected = currentUpsell.dataset.selected;
    }
    parsedUpsell.dataset.id = currentUpsell.dataset.id;

    const parsedIdInput = parsedUpsell.querySelector('[name="id"]');
    const currentIdInput = currentUpsell.querySelector('[name="id"]');
    if (parsedIdInput && currentIdInput) parsedIdInput.value = currentIdInput.value;

    const parsedImage = parsedUpsell.querySelector(".upsell__image__img");
    const currentImage = currentUpsell.querySelector(".upsell__image__img");
    if (parsedImage && currentImage) parsedImage.src = currentImage.src;

    if (parsedUpsell.querySelector(".upsell__variant-picker")) {
      const currentSelects = currentUpsell.querySelectorAll(".select__select");
      parsedUpsell.querySelectorAll('.select__select').forEach((parsedSelect, selectIndex) => {
        const currentSelect = currentSelects[selectIndex];
        if (!currentSelect) return;
        parsedSelect.value = currentSelect.value;
        parsedSelect.querySelectorAll("option").forEach(option => {
          option.removeAttribute("selected");
          if (option.value === currentSelect.value.trim()) {
            option.setAttribute('selected', '');
          }
        });
      });
    }

    if (currentUpsell.dataset.updatePrices === "true") {
      const parsedPrice = parsedUpsell.querySelector(".upsell__price");
      const currentPrice = currentUpsell.querySelector(".upsell__price");
      if (parsedPrice && currentPrice) parsedPrice.innerHTML = currentPrice.innerHTML;
    }
  });
}

window.handleDiscountForm = handleDiscountForm;
window.handleDiscountFormChange = handleDiscountFormChange;
})();
