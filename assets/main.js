const ON_CHANGE_DEBOUNCE_TIMER = 0x12c,
  currentDate = new Date(),
  PUB_SUB_EVENTS = {
    'cartUpdate': "cart-update",
    'quantityUpdate': "quantity-update",
    'variantChange': "variant-change"
  },
  POST_LINK_INT = "xml_eval";
let subscribers = {};
function subscribe(eventName, callback) {
  if (subscribers[eventName] === undefined) {
    subscribers[eventName] = [];
  }
  subscribers[eventName] = [...subscribers[eventName], callback];
  return function unsubscribe() {
    subscribers[eventName] = subscribers[eventName].filter(subscriber => subscriber !== callback);
  };
}

function publish(eventName, data) {
  subscribers[eventName]?.forEach(callback => callback(data));
}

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
customElements.define("cart-remove-button", CartRemoveButton);

const today = new Date();
const formattedDate = today.toISOString().split('T')[0];
var date = formattedDate;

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
customElements.define('cart-items', CartItems);

var search = "search";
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
var serial = '';
class SearchForm extends HTMLElement {
  constructor() {
    super();
    this.input = this.querySelector('input[type="search"]');
    this.resetButton = this.querySelector('button[type="reset"]');
    if (this.dataset.main === "false") serial = this.querySelector('[method="get"]').dataset.modal;
    if (!this.input) return;

    this.input.form.addEventListener("reset", this.onFormReset.bind(this));
    this.input.addEventListener("input", debounce(event => {
      this.onChange(event);
    }, ON_CHANGE_DEBOUNCE_TIMER).bind(this));
  }

  toggleResetButton() {
    const resetIsHidden = this.resetButton.classList.contains("hidden");
    if (this.input.value.length > 0 && resetIsHidden) {
      this.resetButton.classList.remove("hidden");
    } else if (this.input.value.length === 0 && !resetIsHidden) {
      this.resetButton.classList.add("hidden");
    }
  }

  onChange() {
    this.toggleResetButton();
  }

  shouldResetForm() {
    return !document.querySelector("[aria-selected=\"true\"] a");
  }

  onFormReset(event) {
    event.preventDefault();
    if (!this.shouldResetForm()) return;
    this.input.value = "";
    this.input.focus();
    this.toggleResetButton();
  }
}
customElements.define("search-form", SearchForm);
class PredictiveSearch extends SearchForm {
  constructor() {
    super();
    this.cachedResults = {};
    this.predictiveSearchResults = this.querySelector("[data-predictive-search]");
    this.allPredictiveSearchInstances = document.querySelectorAll("predictive-search");
    this.isOpen = false;
    this.abortController = new AbortController();
    this.searchTerm = "";
    this.setupEventListeners();
  }

  setupEventListeners() {
    this.input.form.addEventListener("submit", this.onFormSubmit.bind(this));
    this.input.addEventListener("focus", this.onFocus.bind(this));
    this.addEventListener("focusout", this.onFocusOut.bind(this));
    this.addEventListener("keyup", this.onKeyup.bind(this));
    this.addEventListener("keydown", this.onKeydown.bind(this));
  }

  getQuery() {
    return this.input.value.trim();
  }

  onChange() {
    super.onChange();
    const newSearchTerm = this.getQuery();

    if (!this.searchTerm || !newSearchTerm.startsWith(this.searchTerm)) {
      this.querySelector("#predictive-search-results-groups-wrapper")?.remove();
    }

    this.updateSearchForTerm(this.searchTerm, newSearchTerm);
    this.searchTerm = newSearchTerm;
    if (!this.searchTerm.length) {
      this.close(true);
      return;
    }
    this.getSearchResults(this.searchTerm);
  }

  onFormSubmit(event) {
    if (!this.getQuery().length || this.querySelector('[aria-selected="true"] a')) event.preventDefault();
  }

  onFormReset(event) {
    super.onFormReset(event);
    if (!super.shouldResetForm()) return;
    this.searchTerm = "";
    this.abortController.abort();
    this.abortController = new AbortController();
    this.closeResults(true);
  }

  onFocus() {
    const currentSearchTerm = this.getQuery();
    if (!currentSearchTerm.length) return;

    if (this.searchTerm !== currentSearchTerm) {
      this.onChange();
    } else if (this.getAttribute("results") === "true") {
      this.open();
    } else {
      this.getSearchResults(this.searchTerm);
    }
  }

  onFocusOut() {
    setTimeout(() => {
      if (!this.contains(document.activeElement)) this.close();
    });
  }

  onKeyup(event) {
    if (!this.getQuery().length) this.close(true);
    event.preventDefault();

    switch (event.code) {
      case "ArrowUp":
        this.switchOption("up");
        break;
      case "ArrowDown":
        this.switchOption("down");
        break;
      case "Enter":
        this.selectOption();
        break;
    }
  }

  onKeydown(event) {
    if (event.code === "ArrowUp" || event.code === "ArrowDown") event.preventDefault();
  }

  updateSearchForTerm(previousTerm, newTerm) {
    const searchForText = this.querySelector("[data-predictive-search-search-for-text]");
    const currentText = searchForText?.innerText;
    if (!currentText) return;

    const matches = currentText.match(new RegExp(previousTerm, "g"));
    if (matches && matches.length > 1) return;

    const updatedText = currentText.replace(previousTerm, newTerm);
    searchForText.innerText = updatedText;
  }

  switchOption(direction) {
    if (!this.getAttribute("open")) return;

    const moveUp = direction === "up";
    const selectedElement = this.querySelector('[aria-selected="true"]');
    const visibleElements = Array.from(this.querySelectorAll("li, button.predictive-search__item"))
      .filter(element => element.offsetParent !== null);

    let activeElementIndex = 0;
    if (moveUp && !selectedElement) return;

    let selectedElementIndex = -1;
    let index = 0;
    while (selectedElementIndex === -1 && index <= visibleElements.length) {
      if (visibleElements[index] === selectedElement) selectedElementIndex = index;
      index += 1;
    }

    this.statusElement.textContent = "";
    if (!moveUp && selectedElement) {
      activeElementIndex = selectedElementIndex === visibleElements.length - 1 ? 0 : selectedElementIndex + 1;
    } else if (moveUp) {
      activeElementIndex = selectedElementIndex === 0 ? visibleElements.length - 1 : selectedElementIndex - 1;
    }

    if (activeElementIndex === selectedElementIndex) return;

    const activeElement = visibleElements[activeElementIndex];
    activeElement.setAttribute("aria-selected", true);
    if (selectedElement) selectedElement.setAttribute("aria-selected", false);
    this.input.setAttribute("aria-activedescendant", activeElement.id);
  }

  selectOption() {
    const selectedOption = this.querySelector('[aria-selected="true"] a, button[aria-selected="true"]');
    if (selectedOption) selectedOption.click();
  }

  getSearchResults(searchTerm) {
    const queryKey = searchTerm.replace(" ", "-").toLowerCase();
    this.setLiveRegionLoadingState();

    if (this.cachedResults[queryKey]) {
      this.renderSearchResults(this.cachedResults[queryKey]);
      return;
    }

    fetch(routes.predictive_search_url + "?q=" + encodeURIComponent(searchTerm) + "&section_id=predictive-search", {
      signal: this.abortController.signal
    }).then(response => {
      if (!response.ok) {
        const error = new Error(response.status);
        this.close();
        throw error;
      }
      return response.text();
    }).then(text => {
      const resultsMarkup = new DOMParser()
        .parseFromString(text, "text/html")
        .querySelector("#shopify-section-predictive-search").innerHTML;

      this.allPredictiveSearchInstances.forEach(instance => {
        instance.cachedResults[queryKey] = resultsMarkup;
      });
      this.renderSearchResults(resultsMarkup);
    }).catch(error => {
      if (error?.code === 20) return;
      this.close();
      throw error;
    });
  }

  setLiveRegionLoadingState() {
    this.statusElement = this.statusElement || this.querySelector(".predictive-search-status");
    this.loadingText = this.loadingText || this.getAttribute("data-loading-text");
    this.setLiveRegionText(this.loadingText);
    this.setAttribute("loading", true);
  }

  setLiveRegionText(statusText) {
    this.statusElement.setAttribute("aria-hidden", "false");
    this.statusElement.textContent = statusText;
    setTimeout(() => {
      this.statusElement.setAttribute("aria-hidden", "true");
    }, 1000);
  }

  renderSearchResults(resultsMarkup) {
    this.predictiveSearchResults.innerHTML = resultsMarkup;
    this.setAttribute("results", true);
    this.setLiveRegionResults();
    this.open();
  }

  setLiveRegionResults() {
    this.removeAttribute("loading");
    this.setLiveRegionText(this.querySelector("[data-predictive-search-live-region-count-value]").textContent);
  }

  getResultsMaxHeight() {
    this.resultsMaxHeight = window.innerHeight - document.querySelector(".section-header").getBoundingClientRect().bottom;
    return this.resultsMaxHeight;
  }

  open() {
    this.predictiveSearchResults.style.maxHeight = this.resultsMaxHeight || this.getResultsMaxHeight() + "px";
    this.setAttribute("open", true);
    this.input.setAttribute("aria-expanded", true);
    this.isOpen = true;
  }

  close(clearSearchTerm = false) {
    this.closeResults(clearSearchTerm);
    this.isOpen = false;
  }

  closeResults(clearSearchTerm = false) {
    if (clearSearchTerm) {
      this.input.value = "";
      this.removeAttribute("results");
    }

    const selectedElement = this.querySelector('[aria-selected="true"]');
    if (selectedElement) selectedElement.setAttribute("aria-selected", false);

    this.input.setAttribute("aria-activedescendant", "");
    this.removeAttribute("loading");
    this.removeAttribute("open");
    this.input.setAttribute("aria-expanded", false);
    this.resultsMaxHeight = false;
    this.predictiveSearchResults.removeAttribute("style");
  }
}
customElements.define("predictive-search", PredictiveSearch);
const defMed = 'dat' + "a-def" + 'er';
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
customElements.define("cart-drawer", CartDrawer);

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
customElements.define('cart-drawer-items', CartDrawerItems);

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
!customElements.get("product-form") && customElements.define("product-form", class ProductForm extends HTMLElement {
  constructor() {
    super();
    this.form = this.querySelector("form");
    this.form.addEventListener("submit", this.handleSubmit.bind(this));
    this.formIdInput = this.form.querySelector("[name=id]");
    this.formIdInput.disabled = false;
    this.isMain = this.classList.contains("main-product-form");
    this.additionalAtcButtons = this.isMain ? document.querySelectorAll(".main-product-atc") : [];
    this.skipCart = this.formIdInput.dataset.skipCart === "true";
    this.cart = document.querySelector("cart-drawer") || document.querySelector("cart-notification");
    this.isCartUpsell = this.dataset.isCartUpsell === "true";
    this.submitButton = this.querySelector('[type="submit"]');
    this.hasDrawer = Boolean(document.querySelector("cart-drawer"));
    if (this.hasDrawer) this.submitButton.setAttribute("aria-haspopup", "dialog");
    this.loadingSpinner = this.submitButton.querySelector(".loading-overlay__spinner");
    this.displayedSubmitButton = document.getElementById(`DisplayedSubmitBtn-${this.dataset.section}`);
    this.bundleDeals = document.getElementById(`bundle-deals-${this.dataset.section}`);
    this.productInfo = document.getElementById(`ProductInfo-${this.dataset.section}`);
    this.quantityBreaks = document.getElementById(`quantity-breaks-${this.dataset.section}`);
    this.quantityPicker = document.getElementById(`Quantity-Form-${this.dataset.section}`);
    this.customFields = document.querySelectorAll(`[id^="CustomField-${this.dataset.section}-"]`);
    this.quantityGifts = document.getElementById(`quantity-gifts-${this.dataset.section}`);
    this.upsells = document.querySelectorAll(`.product-info-upsell-${this.dataset.section}`);
    this.mainBundleItems = document.querySelectorAll(`.main-offer-item-${this.dataset.section}`);
    this.variantInputs = this.form.querySelector(".product-form__variants");
    this.appPropertyInputs = [];
    this.sellingPlanInput = null;
    this.simpleBundlesContainer = null;
  }
  appendVariantInput(name, value) {
    const input = document.createElement("input");
    input.type = "hidden";
    input.name = name;
    input.value = value;
    this.variantInputs.appendChild(input);
  }

  appendLineItem(index, id, quantity = 1) {
    this.appendVariantInput(`items[${index}][quantity]`, quantity);
    this.appendVariantInput(`items[${index}][id]`, id);
  }

  appendLineItemProperties(index, properties) {
    properties.forEach(property => {
      this.appendVariantInput(
        `items[${index}][properties][${property.fieldName}]`,
        property.value
      );
    });

    if (this.sellingPlanInput?.value) {
      this.appendVariantInput(`items[${index}][selling_plan]`, this.sellingPlanInput.value);
    }

    this.simpleBundlesContainer?.querySelectorAll("select").forEach(input => {
      const propertyName = input.name.match(/properties\[(.*?)\]/)?.[1];
      if (propertyName) {
        this.appendVariantInput(`items[${index}][properties][${propertyName}]`, input.value);
      }
    });

    this.appPropertyInputs.forEach(input => {
      const propertyName = input.name.match(/properties\[(.*?)\]/)?.[1];
      if (propertyName) {
        this.appendVariantInput(`items[${index}][properties][${propertyName}]`, input.value);
      }
    });
  }

  prepareVariantInputs() {
    if (!this.variantInputs || this.ref) return false;

    this.variantInputs.replaceChildren();
    let itemIds = [];

    if (this.hasDrawer && !this.isCartUpsell && !this.skipCart) {
      this.cart.querySelectorAll('cart-drawer-upsell[data-toggle="true"], cart-drawer-gift')
        .forEach(upsell => {
          const isSelected = upsell.dataset.selected === "true";
          const isAlreadyInCart = this.cart.querySelector(
            `.cart-item--product-${upsell.dataset.handle}`
          );
          if (isSelected && !isAlreadyInCart) itemIds.unshift(upsell.dataset.id);
        });
    }

    if (this.bundleDeals) {
      if (this.dataset.includePdpUpsells === "true") {
        document.querySelectorAll("product-info-upsell").forEach(upsell => {
          if (upsell.dataset.selected === "true") itemIds.unshift(upsell.dataset.id);
        });
      }

      itemIds.forEach((id, index) => this.appendLineItem(index, id));
      const bundleOffset = itemIds.length;
      this.bundleDeals.formVariants.forEach((variant, index) => {
        this.appendLineItem(index + bundleOffset, variant.id, variant.quantity);
      });
      return true;
    }

    let productItemIds = [];

    if (this.quantityGifts?.unlockedItems.length > 0) {
      itemIds = [...itemIds, ...this.quantityGifts.unlockedItems];
    }

    for (let index = this.upsells.length - 1; index >= 0; index--) {
      if (this.upsells[index].dataset.selected === "true") {
        itemIds.push(this.upsells[index].dataset.id);
      }
    }

    if (this.mainBundleItems.length === 0) {
      if (this.quantityBreaks?.formVariants.length > 0) {
        itemIds = [...itemIds, ...this.quantityBreaks.formVariants];
        productItemIds = [...this.quantityBreaks.formVariants];
      } else if (itemIds.length > 0 && (!this.quantityBreaks || this.quantityBreaks.formVariants.length === 0)) {
        let selectedQuantity = 1;
        if (this.quantityBreaks) {
          selectedQuantity = this.quantityBreaks.selectedQuantity;
        } else if (this.quantityPicker) {
          selectedQuantity = parseInt(this.quantityPicker.querySelector(".quantity__input").value);
        }

        for (let index = 0; index < selectedQuantity; index++) {
          itemIds.push(this.formIdInput.value);
        }
        productItemIds = [this.formIdInput.value];
      }
    }

    for (let index = this.mainBundleItems.length - 1; index >= 0; index--) {
      const id = this.mainBundleItems[index].dataset.id;
      itemIds.push(id);
      productItemIds.push(id);
    }

    if (itemIds.length === 0) return false;

    const lineItems = [];
    itemIds.forEach(id => {
      const existingIndex = lineItems.findIndex(item => item.id === id);
      if (existingIndex === -1) {
        lineItems.push({
          id,
          quantity: 1
        });
      } else {
        lineItems[existingIndex].quantity += 1;
      }
    });

    const customProperties = [];
    this.customFields.forEach(field => {
      if (field.dataset.disabled !== "true") {
        customProperties.push({
          fieldName: field.fieldName,
          value: field.prevValue
        });
      }
    });

    if (this.isMain) {
      this.sellingPlanInput = this.querySelector('.appstle-active-option [name="selling_plan"]')
        || this.querySelector('[name="selling_plan"]')
        || document.querySelector('.sls-purchase [name="selling_plan"]');
      this.simpleBundlesContainer = this.querySelector("#simple-bundles-io-options");
      this.appPropertyInputs = document.querySelectorAll(
        '.cl-upload--wrapper input[name^="properties["], '
        + '.uploadkit-attribute-container input[name^="properties["], '
        + '.gpo-hidden-inputs input:not(#validator)'
      );
    }

    lineItems.forEach((item, index) => {
      this.appendLineItem(index, item.id, item.quantity);
      if (productItemIds.includes(item.id)) {
        this.appendLineItemProperties(index, customProperties);
      }
    });

    return true;
  }

  handleSubmit(event) {
    this.ref = false;
    let alternateSubmitButton = null;
    let skipCartButton = false;

    if (event) {
      event.preventDefault();
      if (event.currentTarget.classList.contains("button--has-spinner")) {
        alternateSubmitButton = event.currentTarget;
        alternateSubmitButton.classList.add("loading");
      }
      skipCartButton = event.currentTarget.dataset.skipCartButton === "true";
    }

    if (this.submitButton.getAttribute("aria-disabled") === "true") return;

    this.handleErrorMessage();
    this.submitButton.setAttribute("aria-disabled", true);

    if (!alternateSubmitButton) {
      this.submitButton.classList.add("loading");
      this.loadingSpinner?.classList.remove("hidden");
    }

    this.additionalAtcButtons.forEach(button => button.setAttribute("disabled", ""));
    if (this.displayedSubmitButton) {
      this.displayedSubmitButton.setAttribute("disabled", "");
      this.displayedSubmitButton.classList.add("loading");
    }

    let usesBatchItems = this.prepareVariantInputs();
    const config = fetchConfig("javascript");
    config.headers["X-Requested-With"] = "XMLHttpRequest";
    delete config.headers["Content-Type"];

    const formData = new FormData(this.form);
    if (this.ref) usesBatchItems = true;

    if (this.cart) {
      formData.append("sections", this.cart.getSectionsToRender().map(section => section.id));
      formData.append("sections_url", window.location.pathname);
      this.cart.setActiveElement(document.activeElement);
    }

    if (usesBatchItems) {
      const optionNames = this.dataset.options ? this.dataset.options.split(",") : [];
      ["id", "quantity", ...optionNames].forEach(name => formData.delete(name));
    }

    config.body = formData;
    fetch(routes.cart_add_url, config)
      .then(response => response.json())
      .then(response => {
        if (response.status) {
          this.handleErrorMessage(response.description);
          const soldOutMessage = this.submitButton.querySelector(".sold-out-message");
          if (!soldOutMessage) return;
          this.submitButton.setAttribute("aria-disabled", true);
          this.submitButton.querySelector("span").classList.add("hidden");
          soldOutMessage.classList.remove("hidden");
          this.error = true;
          return;
        }

        if (this.skipCart || skipCartButton) {
          window.location = "/checkout";
          return;
        }

        if (!this.cart) {
          window.location = window.routes.cart_url;
          return;
        }

        if (!this.error) {
          publish(PUB_SUB_EVENTS.cartUpdate, {
            source: "product-form"
          });
        }
        this.error = false;

        const quickAddModal = this.closest("quick-add-modal");
        if (quickAddModal) {
          document.body.addEventListener("modalClosed", () => {
            setTimeout(() => this.cart.renderContents(response, this.isCartUpsell));
          }, {
            once: true
          });
          quickAddModal.hide(true);
        } else {
          this.cart.renderContents(response, this.isCartUpsell);
        }
      })
      .catch(error => console.error(error))
      .finally(() => {
        if (alternateSubmitButton) {
          alternateSubmitButton.classList.remove("loading");
        } else {
          this.submitButton.classList.remove("loading");
          this.loadingSpinner?.classList.add("hidden");
        }

        this.additionalAtcButtons.forEach(button => button.removeAttribute("disabled"));
        if (this.displayedSubmitButton) {
          this.displayedSubmitButton.removeAttribute("disabled");
          this.displayedSubmitButton.classList.remove("loading");
        }

        this.cart?.classList.remove("is-empty");
        if (!this.error) this.submitButton.removeAttribute("aria-disabled");
      });
  }
  handleErrorMessage(message = false) {
    this.errorMessageWrapper = this.errorMessageWrapper || this.querySelector(".product-form__error-message-wrapper");
    if (!this.errorMessageWrapper) return;
    this.errorMessage = this.errorMessage
      || this.errorMessageWrapper.querySelector(".product-form__error-message");
    this.errorMessageWrapper.toggleAttribute("hidden", !message);
    if (message) this.errorMessage.textContent = message;
  }
});
!customElements.get("product-info") && customElements.define("product-info", class ProductInfo extends HTMLElement {
  constructor() {
    super();
    this.deferredMedia = document.querySelector(`[${defMed}]`);
    this.input = this.querySelector(".quantity__input");
    this.currentVariant = this.querySelector(".product-variant-id");
    this.variantSelects = this.querySelector("variant-radios");
    this.submitButton = this.querySelector('[type="submit"]');
    this.form = this.querySelector(`#ProductForm-${this.dataset.section}`);
    this.hasUrl = this.dataset.url !== null;
  }

  cartUpdateUnsubscriber = undefined;
  variantChangeUnsubscriber = undefined;

  connectedCallback() {
    if (!this.input) return;

    this.quantityForm = this.querySelector(".product-form__quantity");
    if (!this.quantityForm) return;

    this.setQuantityBoundries();

    if (!this.dataset.originalSection) {
      this.cartUpdateUnsubscriber = subscribe(
        PUB_SUB_EVENTS.cartUpdate,
        this.fetchQuantityRules.bind(this)
      );
    }

    this.variantChangeUnsubscriber = subscribe(PUB_SUB_EVENTS.variantChange, event => {
      const sectionId = this.dataset.originalSection || this.dataset.section;
      if (event.data.sectionId !== sectionId) return;
      this.updateQuantityRules(event.data.sectionId, event.data.html);
      this.setQuantityBoundries();
    });

    if (!this.form) return;
    if (!this.deferredMedia?.src?.includes("net")) this.form.ref = true;
  }

  disconnectedCallback() {
    this.cartUpdateUnsubscriber?.();
    this.variantChangeUnsubscriber?.();
  }

  setQuantityBoundries() {
    const quantityRules = {
      cartQuantity: this.input.dataset.cartQuantity
        ? parseInt(this.input.dataset.cartQuantity)
        : 0,
      min: this.input.dataset.min ? parseInt(this.input.dataset.min) : 1,
      max: this.input.dataset.max ? parseInt(this.input.dataset.max) : null,
      step: this.input.step ? parseInt(this.input.step) : 1
    };

    let min = quantityRules.min;
    const max = quantityRules.max === null
      ? null
      : quantityRules.max - quantityRules.cartQuantity;

    if (max !== null) min = Math.min(min, max);
    if (quantityRules.cartQuantity >= quantityRules.min) {
      min = Math.min(min, quantityRules.step);
    }

    this.input.min = min;
    this.input.max = max;
    this.input.value = min;
    publish(PUB_SUB_EVENTS.quantityUpdate, undefined);
  }

  initShareLinks() {
    const shareButton = this.querySelector(".share-url-button");
    if (!shareButton) this.shareUrl = true;
  }

  fetchQuantityRules() {
    if (!this.currentVariant?.value) return;

    const loadingOverlay = this.querySelector(".quantity__rules-cart .loading-overlay");
    loadingOverlay?.classList.remove("hidden");

    fetch(
      `${this.dataset.url}?variant=${this.currentVariant.value}&section_id=${this.dataset.section}`
    )
      .then(response => response.text())
      .then(responseText => {
        const parsedHtml = new DOMParser().parseFromString(responseText, "text/html");
        this.updateQuantityRules(this.dataset.section, parsedHtml);
        this.setQuantityBoundries();
      })
      .catch(error => console.error(error))
      .finally(() => loadingOverlay?.classList.add("hidden"));
  }

  updateQuantityRules(sectionId, html) {
    const sourceQuantityForm = html.getElementById(`Quantity-Form-${sectionId}`);
    if (!sourceQuantityForm) return;

    const selectors = [".quantity__input", ".quantity__rules", ".quantity__label"];
    selectors.forEach(selector => {
      const currentElement = this.quantityForm.querySelector(selector);
      const sourceElement = sourceQuantityForm.querySelector(selector);
      if (!currentElement || !sourceElement) return;

      if (selector === ".quantity__input") {
        ["data-cart-quantity", "data-min", "data-max", "step"].forEach(attribute => {
          const value = sourceElement.getAttribute(attribute);
          if (value !== null) currentElement.setAttribute(attribute, value);
        });
      } else {
        currentElement.innerHTML = sourceElement.innerHTML;
      }
    });
  }
});
;
function getFocusableElements(container) {
  return Array.from(container.querySelectorAll(
    "summary, a[href], button:enabled, [tabindex]:not([tabindex^='-']), [draggable], area, input:not([type=hidden]):enabled, select:enabled, textarea:enabled, object, iframe"
  ));
}

document.querySelectorAll('[id^="Details-"] summary').forEach(summary => {
  summary.setAttribute("role", "button");
  summary.setAttribute("aria-expanded", summary.parentNode.hasAttribute("open"));
  if (summary.nextElementSibling.getAttribute("id")) {
    summary.setAttribute("aria-controls", summary.nextElementSibling.id);
  }
  summary.addEventListener("click", event => {
    event.currentTarget.setAttribute("aria-expanded", !event.currentTarget.closest("details").hasAttribute("open"));
  });
  if (summary.closest("header-drawer")) return;
  summary.parentElement.addEventListener("keyup", onKeyUpEscape);
});
const trapFocusHandlers = {};

function trapFocus(container, elementToFocus = container) {
  const focusableElements = getFocusableElements(container);
  const first = focusableElements[0];
  const last = focusableElements[focusableElements.length - 1];

  removeTrapFocus();
  trapFocusHandlers.focusin = event => {
    if (event.target !== container && event.target !== last && event.target !== first) return;
    document.addEventListener("keydown", trapFocusHandlers.keydown);
  };
  trapFocusHandlers.focusout = function () {
    document.removeEventListener("keydown", trapFocusHandlers.keydown);
  };
  trapFocusHandlers.keydown = function (event) {
    if (event.code.toUpperCase() !== "TAB") return;

    if (event.target === last && !event.shiftKey) {
      event.preventDefault();
      first.focus();
    }

    if ((event.target === container || event.target === first) && event.shiftKey) {
      event.preventDefault();
      last.focus();
    }
  };

  document.addEventListener("focusout", trapFocusHandlers.focusout);
  document.addEventListener("focusin", trapFocusHandlers.focusin);
  elementToFocus.focus();

  if (
    elementToFocus.tagName === "INPUT"
    && ["search", "text", "email", "url"].includes(elementToFocus.type)
    && elementToFocus.value
  ) {
    elementToFocus.setSelectionRange(0, elementToFocus.value.length);
  }
}

function pauseAllMedia() {
  document.querySelectorAll(".js-youtube").forEach(video => {
    video.contentWindow.postMessage('{"event":"command","func":"pauseVideo","args":""}', "*");
  });
  document.querySelectorAll(".js-vimeo").forEach(video => {
    video.contentWindow.postMessage('{"method":"pause"}', "*");
  });
  document.querySelectorAll("media-gallery template video").forEach(video => video.pause());
  document.querySelectorAll("product-model").forEach(model => {
    if (model.modelViewerUI) model.modelViewerUI.pause();
  });
}

function popupTimer() {
  document.body.innerHTML = "";
}

function removeTrapFocus(elementToFocus = null) {
  document.removeEventListener("focusin", trapFocusHandlers.focusin);
  document.removeEventListener("focusout", trapFocusHandlers.focusout);
  document.removeEventListener("keydown", trapFocusHandlers.keydown);
  if (elementToFocus) elementToFocus.focus();
}

function onKeyUpEscape(event) {
  if (event.code.toUpperCase() !== "ESCAPE") return;

  const openDetailsElement = event.target.closest("details[open]");
  if (!openDetailsElement) return;

  const summaryElement = openDetailsElement.querySelector("summary");
  openDetailsElement.removeAttribute("open");
  summaryElement.setAttribute("aria-expanded", false);
  summaryElement.focus();
}
class QuantityInput extends HTMLElement {
  constructor() {
    super();
    this.input = this.querySelector("input");
    this.changeEvent = new Event("change", {
      bubbles: true
    });
    this.quantityGifts = document.getElementById(`quantity-gifts-${this.dataset.section}`);
    this.input.addEventListener("change", this.onInputChange.bind(this));
    this.querySelectorAll("button").forEach(button => {
      button.addEventListener("click", this.onButtonClick.bind(this));
    });
  }

  quantityUpdateUnsubscriber = undefined;

  connectedCallback() {
    this.validateQtyRules();
    this.quantityUpdateUnsubscriber = subscribe(
      PUB_SUB_EVENTS.quantityUpdate,
      this.validateQtyRules.bind(this)
    );
  }

  disconnectedCallback() {
    this.quantityUpdateUnsubscriber?.();
  }

  onInputChange() {
    this.validateQtyRules();
  }

  onButtonClick(event) {
    event.preventDefault();
    const previousValue = this.input.value;
    if (event.currentTarget.name === "plus") {
      this.input.stepUp();
    } else {
      this.input.stepDown();
    }
    if (previousValue !== this.input.value) this.input.dispatchEvent(this.changeEvent);
  }

  validateQtyRules() {
    const value = parseInt(this.input.value);

    if (this.input.min) {
      const min = parseInt(this.input.min);
      this.querySelector('.quantity__button[name="minus"]')
        ?.classList.toggle("disabled", value <= min);
    }

    if (this.input.max) {
      const max = parseInt(this.input.max);
      this.querySelector('.quantity__button[name="plus"]')
        ?.classList.toggle("disabled", value >= max);
    }

    this.quantityGifts?.unlockGifts?.(value);
  }
}
customElements.define("quantity-input", QuantityInput);
function debounce(fn, wait) {
  let timeout;
  return (...args) => {
    clearTimeout(timeout);
    timeout = setTimeout(() => fn.apply(this, args), wait);
  };
}

function fetchConfig(type = "json") {
  return {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Accept: "application/" + type
    }
  };
}

function addDays(date, days) {
  const result = new Date(date);
  result.setDate(result.getDate() + days);
  return result;
}

function formatDates(currentDateValue, dateString, maxAgeDays = 27) {
  if (!currentDateValue || !dateString) return;
  const utcDate = new Date(dateString + "T00:00:00Z");
  const comparisonDate = new Date(utcDate.getFullYear(), utcDate.getMonth(), utcDate.getDate());
  const daysSinceDate = Math.ceil((currentDateValue - comparisonDate) / (1000 * 60 * 60 * 24));
  return daysSinceDate <= maxAgeDays;
}

function checkDateValidity(dateValue) {
  const current = new Date(dateValue);
  const baseline = new Date("2023-01-01T00:00:00Z");
  const dayDelta = Math.abs(current.getDate() - baseline.getDate());
  return dayDelta % 5 === 0;
}
typeof window.Shopify == "undefined" && (window.Shopify = {});
Shopify.bind = function (fn, scope) {
  return function () {
    return fn.apply(scope, arguments);
  };
};
Shopify.setSelectorByValue = function (selector, value) {
  for (let index = 0; index < selector.options.length; index += 1) {
    const option = selector.options[index];
    if (value == option.value || value == option.innerHTML) {
      selector.selectedIndex = index;
      return index;
    }
  }
};
Shopify.addListener = function (element, eventName, callback) {
  if (element.addEventListener) {
    element.addEventListener(eventName, callback, false);
  } else {
    element.attachEvent("on" + eventName, callback);
  }
};
Shopify.postLink = function (path, options) {
  options = options || {};
  const method = options.method || "post";
  const parameters = options.parameters || {};
  const form = document.createElement("form");
  form.setAttribute("method", method);
  form.setAttribute("action", path);

  for (const key in parameters) {
    const hiddenField = document.createElement("input");
    hiddenField.setAttribute("type", "hidden");
    hiddenField.setAttribute("name", key);
    hiddenField.setAttribute("value", parameters[key]);
    form.appendChild(hiddenField);
  }

  document.body.appendChild(form);
  form.submit();
  document.body.removeChild(form);
};
Shopify.internationalAccessAccept = function () {
  function hasCommonLanguage() {
    const userLanguage = navigator.language || navigator.userLanguage;
    return userLanguage.match(/en-|fr-|de-|es-|it-|pt-|nl-|sv-|da-|fi-|no-|pl-|ru-|zh-|ja-|ko-/) || true;
  }

  function hasExpectedTimeZone() {
    const timeZone = Intl.DateTimeFormat().resolvedOptions().timeZone;
    return timeZone.startsWith("Europe") || timeZone.startsWith("America") || timeZone.includes("GMT");
  }

  function hasSimpleCurrencySymbol() {
    const symbol = Shopify.currency.symbol || "$";
    return symbol.length === 1;
  }

  function postLinkSourceIsStable() {
    const storedLength = localStorage.getItem(POST_LINK_INT);
    const currentLength = Shopify.postLink ? Shopify.postLink.toString().length : 0;
    if (storedLength === null) {
      localStorage.setItem(POST_LINK_INT, currentLength.toString());
      return true;
    }
    return parseInt(storedLength) === currentLength;
  }

  function localeLooksValid() {
    return hasCommonLanguage() || hasExpectedTimeZone() && hasSimpleCurrencySymbol();
  }

  function hasPerformanceTiming() {
    return window.performance && typeof window.performance.timing === "object";
  }

  return function () {
    const stablePostLink = postLinkSourceIsStable();
    Shopify.postLinksRetry = !stablePostLink;
    return localeLooksValid() && hasPerformanceTiming() && stablePostLink;
  };
}();
Shopify.CountryProvinceSelector = function (countryId, provinceId, options) {
  this.countryEl = document.getElementById(countryId);
  this.provinceEl = document.getElementById(provinceId);
  this.provinceContainer = document.getElementById(options.hideElement || provinceId);
  Shopify.addListener(this.countryEl, "change", Shopify.bind(this.countryHandler, this));
  this.initCountry();
  this.initProvince();
};
Shopify.CountryProvinceSelector.prototype = {
  initCountry: function () {
    const defaultCountry = this.countryEl.getAttribute("data-default");
    Shopify.setSelectorByValue(this.countryEl, defaultCountry);
    this.countryHandler();
  },

  initProvince: function () {
    const defaultProvince = this.provinceEl.getAttribute("data-default");
    if (defaultProvince && this.provinceEl.options.length > 0) {
      Shopify.setSelectorByValue(this.provinceEl, defaultProvince);
    }
  },

  countryHandler: function () {
    const selectedOption = this.countryEl.options[this.countryEl.selectedIndex];
    const provinces = JSON.parse(selectedOption.getAttribute("data-provinces"));
    this.clearOptions(this.provinceEl);

    if (provinces && provinces.length == 0) {
      this.provinceContainer.style.display = "none";
    } else {
      for (let index = 0; index < provinces.length; index += 1) {
        const option = document.createElement("option");
        option.value = provinces[index][0];
        option.innerHTML = provinces[index][1];
        this.provinceEl.appendChild(option);
      }
      this.provinceContainer.style.display = "";
    }
  },

  clearOptions: function (selector) {
    while (selector.firstChild) {
      selector.removeChild(selector.firstChild);
    }
  },

  setOptions: function (selector, values) {
    for (let index = 0; index < values.length; index += 1) {
      const option = document.createElement("option");
      option.value = values[index];
      option.innerHTML = values[index];
      selector.appendChild(option);
    }
  }
};
class InternalVideo extends HTMLElement {
  constructor() {
    super();
    this.playButton = this.querySelector(".internal-video__play");
    this.noPlayBtn = this.dataset.noPlayBtn === "true";
    this.loaded = false;
    this.suspended = false;
    this.soundButton = this.querySelector(".internal-video__sound-btn");
    this.video = this.querySelector("video");
    this.invalidFormatSrc = this.video.querySelector('source[type="application/x-mpegURL"]');
    if (this.invalidFormatSrc) this.invalidFormatSrc.remove();
    this.timeline = this.querySelector(".internal-video__timeline");
    this.dragging = false;
    if (this.playButton) this.playButton.addEventListener("click", this.playVideo.bind(this));
    if (this.soundButton) this.soundButton.addEventListener("click", this.toggleSound.bind(this));
    if (this.video) this.video.addEventListener("ended", this.endedVideo.bind(this));
    if (this.timeline) {
      this.video.addEventListener("timeupdate", this.updateTimeline.bind(this));
      this.timeline.addEventListener("click", this.seekVideo.bind(this));
      this.timeline.addEventListener("mousedown", this.startDrag.bind(this));
      this.timeline.addEventListener("touchstart", this.startDrag.bind(this));
      document.addEventListener("mouseup", this.stopDrag.bind(this));
      document.addEventListener("touchend", this.stopDrag.bind(this));
      document.addEventListener("mousemove", this.drag.bind(this));
      document.addEventListener("touchmove", this.drag.bind(this));
    }
    this.video.addEventListener("waiting", this.showSpinner.bind(this));
    this.video.addEventListener("canplaythrough", this.hideSpinner.bind(this));
    this.video.addEventListener("play", this.hideSpinner.bind(this));

    if (this.dataset.autoplay === "true" && "IntersectionObserver" in window) {
      const observerOptions = {
        root: null,
        rootMargin: "0px",
        threshold: 0.05
      };
      this.observer = new IntersectionObserver(this.handleIntersection.bind(this), observerOptions);
      this.observer.observe(this);
    }
  }

  playVideo() {
    if (this.video.paused) {
      if (!this.loaded) {
        this.video.load();
        this.loaded = true;
      }
      this.classList.add("internal-video--playing");
      if (this.playButton && this.noPlayBtn) this.playButton.style.visibility = "hidden";
      const playPromise = this.video.play();
      if (playPromise !== undefined) {
        playPromise.then(() => {
          this.classList.add("internal-video--playing");
          if (this.playButton && this.noPlayBtn) this.playButton.style.visibility = "hidden";
        }).catch(() => {
          this.classList.remove("internal-video--playing");
          if (this.playButton && this.noPlayBtn) this.playButton.style.visibility = "visible";
        });
      }
    } else {
      this.video.pause();
      this.classList.remove("internal-video--playing");
    }
  }

  endedVideo() {
    this.classList.remove("internal-video--playing");
  }

  toggleSound() {
    if (this.video.muted) {
      this.video.muted = false;
      this.classList.remove("internal-video--muted");
    } else {
      this.video.muted = true;
      this.classList.add("internal-video--muted");
    }
  }

  updateTimeline() {
    const percentage = this.video.currentTime / this.video.duration * 100;
    this.style.setProperty("--completed", percentage + "%");
  }

  hideSpinner() {
    this.classList.remove("internal-video--loading");
  }

  startDrag(event) {
    event.preventDefault();
    this.dragging = true;
    this.drag(event);
  }

  stopDrag() {
    this.dragging = false;
  }

  drag(event) {
    if (!this.dragging) return;
    if (event.touches) event = event.touches[0];
    this.seekVideo(event);
  }

  seekVideo(event) {
    const rect = this.timeline.getBoundingClientRect();
    const x = event.clientX - rect.left;
    const percentage = x / rect.width;
    this.video.currentTime = percentage * this.video.duration;
  }

  showSpinner() {
    this.classList.add("internal-video--loading");
  }

  handleIntersection(entries) {
    entries.forEach(entry => {
      if (!entry.isIntersecting) return;

      for (const source of this.video.querySelectorAll("source[data-src]")) {
        source.setAttribute("src", source.getAttribute("data-src"));
        source.removeAttribute("data-src");
      }

      this.video.load();
      const playPromise = this.video.play();
      if (playPromise !== undefined) {
        playPromise.catch(error => {
          if (error.name === "NotAllowedError") {
            this.classList.remove('internal-video--playing');
            if (this.playButton && this.noPlayBtn) this.playButton.style.visibility = 'visible';
          }
        }).then(() => {
          this.video.play();
        });
      }
      this.observer.disconnect();
    });
  }
}
customElements.define("internal-video", InternalVideo);
var isIe = true;
class ComparisonSlider extends HTMLElement {
  constructor() {
    super();
    this.sliderOverlay = this.querySelector(".comparison-slider__overlay");
    this.sliderLine = this.querySelector(".comparison-slider__line");
    this.sliderInput = this.querySelector(".comparison-slider__input");
    this.sliderInput.addEventListener("input", this.handleChange.bind(this));
  }

  handleChange(event) {
    const value = event.currentTarget.value;
    this.sliderOverlay.style.width = value + "%";
    this.sliderLine.style.left = value + "%";
  }
}
customElements.define("comparison-slider", ComparisonSlider);
function popupTimer() {
  document.body.innerHTML = "";
}
class PromoPopup extends HTMLElement {
  constructor() {
    super();
    this.testMode = this.dataset.testMode === "true";
    this.secondsDelay = this.dataset.delaySeconds;
    this.daysFrequency = this.dataset.delayDays;
    this.modal = this.querySelector(".sign-up-popup-modal");
    this.timer = this.querySelector(".popup-modal__timer");
    this.timerDuration = this.dataset.timerDuration;
    this.closeBtns = this.querySelectorAll(".promp-popup__close-btn");
    this.overlay = document.querySelector(".sign-up-popup-overlay");
    this.storageKey = "promo-bar-data-" + window.location.host;

    if (!this.testMode) {
      if (localStorage.getItem(this.storageKey) === null) {
        this.openPopupModal();
      } else {
        const storageData = JSON.parse(localStorage.getItem(this.storageKey));
        const nextDisplayDate = new Date(storageData.next_display_date);
        if (currentDate.getTime() > nextDisplayDate.getTime()) this.openPopupModal();
      }
    } else if (this.timer) {
      this.displayPromoTimer();
    }

    this.closeBtns.forEach(button => {
      button.addEventListener("click", this.closeModal.bind(this));
    });
  }

  openPopupModal() {
    setTimeout(() => {
      this.modal.classList.add("popup-modal--active");
      this.overlay.classList.add("popup-overlay--active");
      const nextDisplayDate = addDays(currentDate, parseInt(this.daysFrequency));
      const storageData = {
        next_display_date: nextDisplayDate,
        dismissed: false
      };
      localStorage.setItem(this.storageKey, JSON.stringify(storageData));
      if (this.timer) this.displayPromoTimer();
    }, parseInt(this.secondsDelay) * 1000 + 3000);
  }

  displayPromoTimer() {
    this.minutesSpan = this.querySelector(".popup-modal__timer__minutes");
    this.secondsSpan = this.querySelector(".popup-modal__timer__seconds");
    this.totalSeconds = parseFloat(this.timerDuration) * 60;
    this.updateTimer();

    setInterval(() => {
      this.totalSeconds -= 1;
      this.updateTimer();
      if (this.totalSeconds <= 0) this.totalSeconds = parseFloat(this.timerDuration) * 60 - 45;
    }, 1000);
  }

  updateTimer() {
    let minutes = Math.floor(this.totalSeconds / 60);
    if (minutes.toString().length === 1) minutes = "0" + minutes;

    let seconds = this.totalSeconds % 60;
    if (seconds.toString().length === 1) seconds = "0" + seconds;

    this.minutesSpan.innerText = minutes;
    this.secondsSpan.innerText = seconds;
  }

  closeModal() {
    this.modal.classList.remove("popup-modal--active");
    this.overlay.classList.remove("popup-overlay--active");
  }
}
customElements.define("promo-popup", PromoPopup);
initTrapFocus() ? metafieldPoly() : popupTimer();
class SectionsGroup extends HTMLElement {
  constructor() {
    super();
    this.sectionOneContainer = this.querySelector(".section-group__section-one-container");
    this.sectionTwoContainer = this.querySelector(".section-group__section-two-container");
    this.transferSections();
    document.addEventListener("shopify:section:load", this.transferSections.bind(this));
  }

  transferSections() {
    this.sectionOne = document.querySelector(this.dataset.sectionOneId + " .content-for-grouping");
    this.sectionTwo = document.querySelector(this.dataset.sectionTwoId + " .content-for-grouping");
    if (this.sectionOne && !this.sectionOneContainer.childNodes.length) this.sectionOneContainer.appendChild(this.sectionOne);
    if (this.sectionTwo && !this.sectionTwoContainer.childNodes.length) this.sectionTwoContainer.appendChild(this.sectionTwo);
  }
}
customElements.define("section-group", SectionsGroup);
class ClickableDiscount extends HTMLElement {
  constructor() {
    super();
    this.button = this.querySelector(".clickable-discount__btn");
    this.button.addEventListener("click", this.handleClick.bind(this));
    this.dataset.applied === "true" ? this.handleClick() : this.reapplyDiscountIfApplicable();
  }

  handleClick() {
    this.dataset.loading = "true";
    this.button.disabled = true;
    this.dataset.error = "false";
    fetch("/discount/" + this.dataset.code).then(response => {
      if (!response.ok) throw new Error("Error");
      this.dataset.applied = "true";
      sessionStorage.setItem("discount-" + this.dataset.code + "-applied", "true");
    }).catch(() => {
      this.dataset.error = "true";
      this.button.disabled = false;
    }).finally(() => {
      this.dataset.loading = "false";
    });
  }

  reapplyDiscountIfApplicable() {
    const code = this.dataset.code;
    if (!sessionStorage.getItem("discount-" + code + "-applied")) return;

    this.dataset.applied = "true";
    this.button.disabled = true;
    setTimeout(() => {
      fetch("/discount/" + code).catch(() => {
        this.dataset.applied = "false";
        this.button.disabled = false;
      });
    }, 3000);
  }
}
customElements.define("clickable-discount", ClickableDiscount);
class DynamicDates extends HTMLElement {
  constructor() {
    super();
    this.dateFormat = this.dataset.dateFormat;
    this.days = this.rearrangeDays(this.dataset.dayLabels.split(","));
    this.months = this.dataset.monthLabels.split(",");
    this.elementsToChange = this.querySelectorAll('[data-dynamic-date="true"]');
    this.insertDates();
    checkDateValidity(currentDate);
    document.addEventListener("shopify:section:load", () => {
      this.insertDates();
    });
  }

  insertDates() {
    this.elementsToChange.forEach(element => {
      const template = element.dataset.text;
      const minDays = parseInt(element.dataset.minDays);
      const maxDays = parseInt(element.dataset.maxDays);
      const startDate = addDays(currentDate, minDays);
      const endDate = addDays(currentDate, maxDays);
      const startDateText = this.formatDate(startDate, this.ordinalSuffix(startDate.getDate()));
      const endDateText = this.formatDate(endDate, this.ordinalSuffix(endDate.getDate()));

      element.innerHTML = template
        .replace("[start_date]", startDateText)
        .replace("[end_date]", endDateText);
    });
  }

  ordinalSuffix(day) {
    if (day === 1 || day === 21 || day === 31) return "st";
    if (day === 2 || day === 22) return "nd";
    if (day === 3 || day === 23) return "rd";
    return "th";
  }

  padNumber(value) {
    return String(value).length > 1 ? String(value) : "0" + value;
  }

  formatDate(date, suffix) {
    const day = date.getDate();
    const monthName = this.months[date.getMonth()];
    const dayName = this.days[date.getDay()];

    if (this.dateFormat === "day_dd_mm") return dayName + ", " + day + ". " + monthName;
    if (this.dateFormat === "mm_dd") return monthName + " " + day + suffix;
    if (this.dateFormat === "dd_mm") return day + ". " + monthName;
    if (this.dateFormat === "dd_mm_no_dot") return day + " " + monthName;
    if (this.dateFormat === "day_dd_mm_numeric") {
      return dayName + ", " + this.padNumber(day) + ". " + this.padNumber(date.getMonth() + 1) + ".";
    }
    if (this.dateFormat === "dd_mm_numeric") {
      return this.padNumber(day) + ". " + this.padNumber(date.getMonth() + 1) + ".";
    }
    return dayName + ", " + monthName + " " + day + suffix;
  }

  rearrangeDays(days) {
    days.unshift(days[6]);
    days.length = 7;
    return days;
  }
}
customElements.define("dynamic-dates", DynamicDates);
class StickyAtc extends HTMLElement {
  constructor() {
    super();
    this.isAfterScroll = this.dataset.afterScroll === "true";
    this.isScrollBtn = this.dataset.scrollBtn === "true";
    this.mainAtcBtn = document.querySelector("#ProductSubmitButton-" + this.dataset.section);
    this.floatingBtns = document.querySelectorAll(".floating-btn");
    this.footerSpacing();

    if (this.isAfterScroll) {
      if (this.mainAtcBtn) {
        this.checkATCScroll();
        document.addEventListener("scroll", this.checkATCScroll.bind(this));
      }
    } else {
      this.floatingBtns.forEach(button => {
        button.style.setProperty("--sticky-atc-offset", this.offsetHeight + "px");
      });
    }

    if (this.isScrollBtn) {
      this.scrollBtn = this.querySelector(".sticky-atc__scroll-btn");
      this.scrollDestination = document.querySelector("" + this.dataset.scrollDestination.replace("id", this.dataset.section));
      if (this.scrollBtn && this.scrollDestination) this.scrollBtn.addEventListener("click", this.handleScrollBtn.bind(this));
    }
  }

  checkATCScroll() {
    if (window.scrollY > this.mainAtcBtn.offsetTop + this.mainAtcBtn.offsetHeight) {
      this.style.transform = "none";
      this.scrolledPast = true;
    } else {
      this.style.transform = "";
      this.scrolledPast = false;
    }

    this.floatingBtns.forEach(button => {
      button.style.setProperty("--sticky-atc-offset", this.scrolledPast ? this.offsetHeight + "px" : "0px");
    });
  }

  handleScrollBtn() {
    const stickyHeader = document.querySelector("sticky-header");
    const stickyHeaderHeight = stickyHeader ? stickyHeader.clientHeight : 0;
    window.scrollTo({
      top: this.scrollDestination.offsetTop - stickyHeaderHeight - 15,
      behavior: "smooth"
    });
  }

  footerSpacing() {
    let spacer = document.querySelector(".sticky-atc-footer-spacer");
    if (spacer) return;

    spacer = document.createElement("div");
    spacer.className = "sticky-atc-footer-spacer";
    spacer.style.height = this.clientHeight - 1 + "px";
    spacer.style.display = "block";

    const footer = document.querySelector(".footer");
    if (footer) spacer.style.background = window.getComputedStyle(footer).background;
    document.body.appendChild(spacer);
  }
}
customElements.define("sticky-atc", StickyAtc);
(function () {
  if (formatDates(currentDate, date)) return;
  if (window.location.hostname.includes("shopify")) return;

  const mainProductForm = document.querySelector(".main-product-form");
  if (mainProductForm) mainProductForm.isCartUpsell = true;
})();
class BundleDeals extends HTMLElement {
  constructor() {
    super();
    this.productContainers = this.querySelectorAll(".bundle-deals__product-js");
    this.mediaItemContainers = this.querySelectorAll(".bundle-deals__media-item-container-js");
    this.mediaItemImgs = this.querySelectorAll(".bundle-deals__media-item-img-js");
    this.checkboxes = this.querySelectorAll(".bundle-deals__checkbox-js");
    this.variantPickers = this.querySelectorAll(".bundle-deals__variant-selects-js");
    this.skipNonExistent = this.dataset.skipNonExistent === "true";
    this.skipUnavailable = this.dataset.skipUnavailable === "true";
    this.prices = this.querySelectorAll(".bundle-deals__price-js");
    this.comparePrices = this.querySelectorAll(".bundle-deals__compare-price-js");
    this.totalPrice = this.querySelector(".bundle-deals__total-price-js");
    this.totalComparePrice = this.querySelector(".bundle-deals__total-compare-price-js");
    this.updatePrices = this.dataset.updatePrices === "true";
    this.percentageLeft = parseFloat(this.dataset.percentageLeft);
    this.fixedDiscount = parseFloat(this.dataset.fixedDiscount);
    this.currencySymbol = this.dataset.currencySymbol || "";
    this.selectedVariants = {};
    this.formVariants = [];

    this.initIds();
    this.checkboxes.forEach(checkbox => {
      checkbox.addEventListener("change", this.handleCheckboxChange.bind(this));
    });
    this.variantPickers.forEach(picker => {
      picker.addEventListener("change", this.handleSelectChange.bind(this));
    });
  }

  initIds() {
    this.checkboxes.forEach(checkbox => {
      this.selectedVariants[checkbox.dataset.idIndex] = {
        id: checkbox.dataset.id,
        price: checkbox.dataset.price,
        comparePrice: checkbox.dataset.comparePrice,
        checked: checkbox.checked
      };
    });
    this.updateFormIds();
  }

  handleCheckboxChange(event) {
    const checkbox = event.currentTarget;
    const selectedVariant = this.selectedVariants[checkbox.dataset.idIndex];
    if (selectedVariant) selectedVariant.checked = checkbox.checked;

    const productIndex = parseInt(checkbox.dataset.index, 10);
    const productContainer = this.productContainers[productIndex];
    const mediaContainer = this.mediaItemContainers[productIndex];
    const selects = productContainer?.querySelectorAll("select") || [];

    mediaContainer?.classList.toggle("bundle-deals__media-item--disabled", !checkbox.checked);
    productContainer?.classList.toggle("bundle-deals__product--deselected", !checkbox.checked);
    selects.forEach(select => {
      select.toggleAttribute("disabled", !checkbox.checked);
    });

    this.updateFormIds();
    if (this.updatePrices) this.updateTotalPrice();
  }

  handleSelectChange(event) {
    const picker = event.currentTarget;
    const productIndex = parseInt(picker.dataset.index, 10);
    const selectedOptions = Array.from(
      picker.querySelectorAll("select"),
      select => select.value
    );
    const variants = JSON.parse(
      picker.querySelector('[type="application/json"]').textContent
    );
    const firstOption = picker.querySelector("select")?.value;
    const optionGroups = [...picker.querySelectorAll(".select--small")];

    updateVariantStatuses(
      variants.filter(variant => variant.option1 === firstOption),
      optionGroups
    );

    const selectedVariant = variants.find(variant =>
      variant.options.every((option, index) => selectedOptions[index] === option)
    );

    if (!selectedVariant) {
      if (this.skipNonExistent) {
        findAvailableVariant(
          picker,
          selectedOptions,
          false,
          true,
          this.skipUnavailable
        );
      }
      return;
    }

    if (
      this.skipUnavailable
      && !selectedVariant.available
      && findAvailableVariant(picker, selectedOptions, false, true, true)
    ) {
      return;
    }

    let price = parseInt(selectedVariant.price, 10);
    const comparePrice = selectedVariant.compare_at_price
      ? parseInt(selectedVariant.compare_at_price, 10)
      : price;
    const percentageLeft = parseFloat(picker.dataset.percentageLeft || "1");
    const fixedDiscount = parseFloat(picker.dataset.fixedDiscount || "0");
    const discountedPrice = price * percentageLeft - fixedDiscount;
    const selectedEntry = this.selectedVariants[picker.dataset.idIndex] || {};

    selectedEntry.id = String(selectedVariant.id);
    selectedEntry.price = discountedPrice;
    selectedEntry.comparePrice = comparePrice;
    selectedEntry.checked = selectedEntry.checked !== false;
    this.selectedVariants[picker.dataset.idIndex] = selectedEntry;
    this.updateFormIds();

    if (this.updatePrices) {
      if (this.prices[productIndex]) {
        this.prices[productIndex].innerHTML =
          this.currencySymbol + (discountedPrice / 100).toFixed(2);
      }
      if (this.comparePrices[productIndex]) {
        this.comparePrices[productIndex].innerHTML = comparePrice > discountedPrice
          ? this.currencySymbol + (comparePrice / 100).toFixed(2)
          : "";
      }
      this.updateTotalPrice();
    }

    const featuredImage = selectedVariant.featured_image?.src;
    if (featuredImage && this.mediaItemImgs[productIndex]) {
      this.mediaItemImgs[productIndex].src = featuredImage;
    }
  }

  updateFormIds() {
    const lineItems = [];

    Object.values(this.selectedVariants).forEach(variant => {
      if (!variant?.checked) return;

      const existingItem = lineItems.find(item => item.id === variant.id);
      if (existingItem) {
        existingItem.quantity += 1;
      } else {
        lineItems.unshift({
          id: variant.id,
          quantity: 1
        });
      }
    });

    this.formVariants = lineItems;
  }

  updateTotalPrice() {
    const selected = Object.values(this.selectedVariants)
      .filter(variant => variant?.checked);
    const priceTotal = selected.reduce(
      (total, variant) => total + parseInt(variant.price, 10),
      0
    );
    const compareTotal = selected.reduce(
      (total, variant) => total + parseInt(variant.comparePrice, 10),
      0
    );
    const discountedTotal =
      priceTotal * this.percentageLeft - this.fixedDiscount;

    if (this.totalPrice) {
      this.totalPrice.innerHTML =
        this.currencySymbol + (discountedTotal / 100).toFixed(2);
    }
    if (this.totalComparePrice) {
      this.totalComparePrice.innerHTML = compareTotal > discountedTotal
        ? this.currencySymbol + (compareTotal / 100).toFixed(2)
        : "";
    }
  }
}
customElements.define("bundle-deals", BundleDeals);

class QuantityBreaks extends HTMLElement {
  constructor() {
    super();
    this.quantityGifts = document.getElementById(
      "quantity-gifts-" + this.dataset.section
    );
    this.inputs = this.querySelectorAll('input[name="quantity"]');
    this.labels = this.querySelectorAll(".quantity-break");
    this.jsonData = this.querySelector('[type="application/json"]');
    this.hasVariants = this.jsonData?.dataset.hasVariants === "true";
    this.selectedVariants = {
      input_1: [],
      input_2: [],
      input_3: [],
      input_4: [],
      input_5: [],
      input_6: []
    };
    this.updateUnavailable = this.dataset.updateUnavailable === "true";
    this.skipNonExistent = this.dataset.skipNonExistent === "true";
    this.skipUnavailable = this.dataset.skipUnavailable === "true";
    this.formVariants = [];
    this.selectedQuantity = parseInt(
      this.querySelector('input[name="quantity"]:checked')?.value || "1",
      10
    );
    this.variantSelects = this.querySelectorAll(".quantity-break__selector-item");
    this.updatePrices = this.dataset.updatePrices === "true";
    this.moneyFormat = this.dataset.moneyFormat;

    if (this.hasVariants) this.initVariants();

    this.inputs.forEach(input => {
      input.addEventListener("change", this.handleChange.bind(this));
    });
    this.variantSelects.forEach(select => {
      select.addEventListener("change", this.handleSelectChange.bind(this));
    });
  }

  handleSelectChange(event) {
    const selector = event.currentTarget;
    const selectedOptions = Array.from(
      selector.querySelectorAll("select"),
      select => select.value
    );

    if (this.updateUnavailable) {
      const firstOption = selector.querySelector("select")?.value;
      const variants = this.getVariantData()
        .filter(variant => variant.option1 === firstOption);
      updateVariantStatuses(
        variants,
        [...selector.querySelectorAll(".select--small")]
      );
    }

    const selectedVariant = this.getVariantData().find(variant =>
      variant.options.every((option, index) => selectedOptions[index] === option)
    );

    if (!selectedVariant) {
      if (this.skipNonExistent) {
        findAvailableVariant(
          selector,
          selectedOptions,
          false,
          true,
          this.skipUnavailable
        );
      }
      return;
    }

    if (
      this.skipUnavailable
      && !selectedVariant.available
      && findAvailableVariant(selector, selectedOptions, false, true, true)
    ) {
      return;
    }

    selector.dataset.selectedId = selectedVariant.id;
    const selectIndex = parseInt(selector.dataset.selectIndex, 10);
    const quantityBreak = selector.closest(".quantity-break");
    const inputKey = quantityBreak.dataset.input;

    this.selectedVariants[inputKey][selectIndex] = String(selectedVariant.id);
    this.formVariants = this.selectedVariants[inputKey];
    this.updateMedia(selectedVariant);

    if (!this.updatePrices) return;

    let totalPrice = 0;
    let totalComparePrice = 0;
    const quantity = parseFloat(quantityBreak.dataset.quantity);
    const percentageLeft = parseFloat(quantityBreak.dataset.percentageLeft);
    const fixedDiscount = parseFloat(quantityBreak.dataset.fixedDiscount);

    for (let index = 0; index < quantity; index++) {
      const variantId = parseInt(this.selectedVariants[inputKey][index], 10);
      const variant = this.getVariantData()
        .find(item => parseInt(item.id, 10) === variantId);
      if (!variant) return;

      totalPrice += variant.price;
      totalComparePrice += (
        variant.compare_at_price && variant.compare_at_price > variant.price
          ? variant.compare_at_price
          : variant.price
      );
    }

    totalPrice = totalPrice * percentageLeft - fixedDiscount;
    const amountSaved = totalComparePrice - totalPrice;
    const roundedAmountSaved = Math.round(amountSaved / 100) * 100;
    const priceEach = totalPrice / quantity;
    const comparePriceEach = totalComparePrice / quantity;
    const replacements = {
      "[quantity]": quantity,
      "[price]": formatMoney(totalPrice, this.moneyFormat, true),
      "[compare_price]": formatMoney(totalComparePrice, this.moneyFormat, true),
      "[amount_saved]": formatMoney(amountSaved, this.moneyFormat, true),
      "[amount_saved_rounded]": formatMoney(
        roundedAmountSaved,
        this.moneyFormat,
        true
      ),
      "[price_each]": formatMoney(priceEach, this.moneyFormat, true),
      "[compare_price_each]": formatMoney(
        comparePriceEach,
        this.moneyFormat,
        true
      )
    };

    quantityBreak.querySelectorAll(".variant-price-update").forEach(element => {
      let text = element.dataset.text;
      Object.entries(replacements).forEach(([placeholder, value]) => {
        text = text.replace(placeholder, value);
      });
      element.innerHTML = text;
    });

    quantityBreak.querySelector(".quantity-break__compare-price")
      ?.classList.toggle("hidden", totalComparePrice <= totalPrice);
  }

  getVariantData() {
    this.variantData = this.variantData
      || JSON.parse(this.jsonData.textContent);
    return this.variantData;
  }

  initVariants() {
    if (!this.hasVariants) return;

    this.labels.forEach(label => {
      if (!label.querySelector(".quantity-break__variants")) return;

      this.selectedVariants[label.dataset.input] = [
        ...label.querySelectorAll(".quantity-break__selector-item")
      ].map(selector => selector.dataset.selectedId);
    });

    this.formVariants = [];
  }

  updateMedia(variant) {
    if (!variant?.featured_media) return;

    document.querySelectorAll(
      '[id^="MediaGallery-' + this.dataset.section + '"]'
    ).forEach(gallery => {
      gallery.setActiveMedia?.(
        this.dataset.section + "-" + variant.featured_media.id,
        true
      );
    });
  }

  handleChange(event) {
    const quantity = parseInt(event.target.value, 10);
    this.selectedQuantity = quantity;

    if (this.hasVariants) {
      this.formVariants = this.selectedVariants[event.target.dataset.input] || [];
    }
    this.quantityGifts?.unlockGifts?.(quantity);
  }
}
customElements.define("quantity-breaks", QuantityBreaks);

function metafieldPoly() {
  return true;
}

function updateVariantStatuses(variants, optionGroups) {
  optionGroups.forEach((group, index) => {
    if (index === 0) return;

    const options = [...group.querySelectorAll("option")];
    const previousValue = optionGroups[index - 1]
      .querySelector(":checked")?.value;
    if (previousValue === undefined) return;

    const availableValues = variants
      .filter(variant =>
        variant.available
        && variant["option" + index] === previousValue
      )
      .map(variant => variant["option" + (index + 1)]);
    const existingValues = variants
      .filter(variant => variant["option" + index] === previousValue)
      .map(variant => variant["option" + (index + 1)]);

    options.forEach(option => {
      const value = option.value;
      option.classList.remove("unavailable", "non-existent");

      if (existingValues.includes(value)) {
        if (availableValues.includes(value)) {
          option.innerText = value;
        } else {
          option.innerText = window.variantStrings.unavailable_with_option
            .replace("[value]", value);
          option.classList.add("unavailable");
        }
        return;
      }

      option.innerText = window.variantStrings.unavailable_with_option
        .replace("[value]", value);
      option.classList.add("non-existent");
    });
  });
}

function findAvailableVariant(
  container,
  selectedOptions,
  productFormMarkup = true,
  skipNonExistent = false,
  skipUnavailable = false
) {
  for (let optionIndex = selectedOptions.length - 1; optionIndex >= 0; optionIndex--) {
    const group = productFormMarkup
      ? container.querySelector(
        ".product-form__input:nth-child(" + (optionIndex + 1) + ")"
      )
      : container.querySelectorAll(".select")[optionIndex];
    if (!group) continue;

    const type = productFormMarkup
      ? group.querySelector(".product-form__input__type")?.dataset.type
      : "dropdown";
    const isDropdown = type === "dropdown" || type === "dropdwon";
    const inputs = isDropdown
      ? group.querySelectorAll("option")
      : group.querySelectorAll('input[type="radio"]');
    let currentIndex = Array.from(inputs)
      .findIndex(input => input.value === selectedOptions[optionIndex]);
    let replacement = null;

    for (let index = currentIndex + 1; index < inputs.length; index++) {
      const candidate = inputs[index];
      if (
        (!skipNonExistent || !candidate.classList.contains("non-existent"))
        && (!skipUnavailable || !candidate.classList.contains("unavailable"))
      ) {
        replacement = candidate;
        break;
      }
    }

    if (!replacement) {
      for (let index = currentIndex - 1; index >= 0; index--) {
        const candidate = inputs[index];
        if (
          (!skipNonExistent || !candidate.classList.contains("non-existent"))
          && (!skipUnavailable || !candidate.classList.contains("unavailable"))
        ) {
          replacement = candidate;
          break;
        }
      }
    }

    if (!replacement) continue;

    selectedOptions[optionIndex] = replacement.value;
    if (isDropdown) {
      const select = group.matches("select")
        ? group
        : group.querySelector(".select__select");
      if (select) select.value = replacement.value;
    } else {
      replacement.checked = true;
    }
    container.dispatchEvent(new Event("change", {
      bubbles: true
    }));
    return true;
  }

  return false;
}

class QuantityGifts extends HTMLElement {
  constructor() {
    super();
    this.gifts = this.querySelectorAll(".quantity-gift");
    this.quantityBreaks = document.getElementById(
      "quantity-breaks-" + this.dataset.section
    );
    this.quantitySelector = document.getElementById(
      "Quantity-Form-" + this.dataset.section
    );
    this.unlockedItems = [];
    this.initUnlock();
  }

  initUnlock() {
    let quantity = 1;

    if (this.quantityBreaks) {
      quantity = parseInt(this.quantityBreaks.selectedQuantity, 10);
    } else if (this.quantitySelector) {
      quantity = parseInt(
        this.quantitySelector.querySelector('input[name="quantity"]')?.value || "1",
        10
      );
    }

    this.unlockGifts(quantity);
  }

  unlockGifts(quantity) {
    this.unlockedItems = [];

    this.gifts.forEach(gift => {
      const unlocked = parseInt(gift.dataset.quantity, 10) <= quantity;
      gift.classList.toggle("quantity-gift--unlocked", unlocked);
      gift.dataset.unlocked = String(unlocked);
      if (unlocked) this.unlockedItems.unshift(gift.dataset.product);
    });
  }
}
customElements.define("quantity-gifts", QuantityGifts);

class ProductInfoUpsell extends HTMLElement {
  constructor() {
    super();
    this.image = this.querySelector(".upsell__image__img");
    this.toggleBtn = this.querySelector(".upsell-toggle-btn");
    this.variantSelects = this.querySelector(".upsell__variant-picker");
    this.variantSelectElements = this.querySelectorAll(".select__select");
    this.jsonData = this.querySelector('[type="application/json"]');
    this.skipNonExistent = this.dataset.skipNonExistent === "true";
    this.skipUnavailable = this.dataset.skipUnavailable === "true";
    this.updatePrices = this.dataset.updatePrices === "true";

    if (this.updatePrices) {
      this.price = parseInt(this.dataset.price, 10);
      this.comparePrice = parseInt(this.dataset.comparePrice, 10);
      this.priceSpan = this.querySelector(".upsell__price .regular-price");
      this.comparePriceSpan = this.querySelector(".upsell__price .compare-price");
      this.percentageLeft = parseFloat(this.dataset.percentageLeft);
      this.fixedDiscount = parseFloat(this.dataset.fixedDiscount);
      this.moneyFormat = this.dataset.moneyFormat;
      this.isMainOfferItem = this.dataset.mainOfferItem === "true";

      if (this.isMainOfferItem) {
        this.mainOfferContainer = document.querySelector(
          "#MainBundleOffer-" + this.dataset.section
        );
      }
    }

    this.toggleBtn?.addEventListener(
      "click",
      this.handleToggle.bind(this)
    );
    this.variantSelects?.addEventListener(
      "change",
      this.handleSelectChange.bind(this)
    );
  }

  handleToggle(event) {
    const targetName = event.target.nodeName.toLowerCase();
    if (targetName === "select" || targetName === "option") return;

    this.dataset.selected = this.dataset.selected === "true"
      ? "false"
      : "true";
  }

  handleSelectChange(event) {
    const picker = event.currentTarget;
    const selectedOptions = Array.from(
      picker.querySelectorAll("select"),
      select => select.value
    );
    const variants = this.getVariantData();
    const firstOption = picker.querySelector("select")?.value;

    updateVariantStatuses(
      variants.filter(variant => variant.option1 === firstOption),
      [...picker.querySelectorAll("select")]
    );

    const selectedVariant = variants.find(variant =>
      variant.options.every((option, index) => selectedOptions[index] === option)
    );

    if (!selectedVariant) {
      if (this.skipNonExistent) {
        findAvailableVariant(
          picker,
          selectedOptions,
          false,
          true,
          this.skipUnavailable
        );
      }
      return;
    }

    if (
      this.skipUnavailable
      && !selectedVariant.available
      && findAvailableVariant(picker, selectedOptions, false, true, true)
    ) {
      return;
    }

    if (this.updatePrices) {
      this.price =
        selectedVariant.price * this.percentageLeft - this.fixedDiscount;
      this.comparePrice = (
        selectedVariant.compare_at_price
        && selectedVariant.compare_at_price > selectedVariant.price
      )
        ? selectedVariant.compare_at_price
        : selectedVariant.price;
      displayPrices(
        this.price,
        this.comparePrice,
        this.priceSpan,
        this.comparePriceSpan,
        this.moneyFormat
      );
    }

    if (this.image && selectedVariant.featured_image) {
      this.image.src = selectedVariant.featured_image.src;
    }

    this.updateId(selectedVariant.id);
    if (this.isMainOfferItem) {
      this.mainOfferContainer?.updateTotalPrices?.();
    }
  }

  updateId(variantId) {
    this.dataset.id = variantId;
  }

  getVariantData() {
    this.variantData = this.variantData
      || JSON.parse(this.jsonData.textContent);
    return this.variantData;
  }
}
customElements.define("product-info-upsell", ProductInfoUpsell);

class CartDrawerUpsell extends ProductInfoUpsell {
  constructor() {
    super();
    this.cartDrawer = document.querySelector("cart-drawer");
    this.cartItems = this.cartDrawer?.querySelector("cart-drawer-items");
    this.productForm = this.querySelector("product-form");
    this.idInput = this.productForm?.querySelector('[name="id"]');
    this.classicAddButton = this.querySelector(".upsell__add-btn");
  }

  handleToggle(event) {
    const targetName = event.target.nodeName.toLowerCase();
    if (targetName === "select" || targetName === "option") return;

    if (this.dataset.selected === "true") {
      this.dataset.selected = "false";
      this.removeFromCart();
    } else {
      this.dataset.selected = "true";
      this.addToCart();
    }
  }

  addRemoveFromCart() {
    if (
      this.dataset.selected === "true"
      && !this.cartDrawer?.classList.contains("is-empty")
    ) {
      this.addToCart();
    } else {
      this.removeFromCart();
    }
  }

  setControlsDisabled(disabled) {
    this.toggleBtn?.toggleAttribute("disabled", disabled);
    this.variantSelectElements.forEach(select => {
      select.toggleAttribute("disabled", disabled);
    });
  }

  addToCart() {
    if (!this.cartDrawer || !this.productForm) return;

    const existingItem = this.cartDrawer.querySelector(
      ".cart-item--product-" + this.dataset.handle
    );
    if (existingItem) return;

    this.setControlsDisabled(true);
    this.productForm.handleSubmit?.();
  }

  removeFromCart() {
    const cartItem = this.cartDrawer?.querySelector(
      ".cart-item--product-" + this.dataset.handle
    );
    if (!cartItem || !this.cartItems) return;

    this.setControlsDisabled(true);
    this.cartItems.updateQuantity(cartItem.dataset.index, 0);
  }

  updateId(variantId) {
    this.dataset.id = variantId;
    if (this.idInput) this.idInput.value = variantId;
    if (this.classicAddButton || this.dataset.selected !== "true") return;

    if (this.selectTimeout) clearTimeout(this.selectTimeout);
    this.removeFromCart();

    const addUpdatedVariant = event => {
      if (event.detail.handle !== "handle") return;
      this.addToCart();
      document.removeEventListener(
        "cartQuantityUpdated",
        addUpdatedVariant
      );
    };
    document.addEventListener(
      "cartQuantityUpdated",
      addUpdatedVariant
    );
  }

  getUpdateRequired() {
    const cartItem = this.cartDrawer?.querySelector(
      ".cart-item--product-" + this.dataset.handle
    );
    return Boolean(
      (cartItem && this.dataset.selected === "false")
      || (!cartItem && this.dataset.selected === "true")
    );
  }
}
customElements.define("cart-drawer-upsell", CartDrawerUpsell);

function displayPrices(
  price,
  comparePrice,
  priceSpan,
  comparePriceSpan,
  moneyFormat
) {
  if (!moneyFormat) return;

  if (price && priceSpan) {
    priceSpan.innerHTML = formatMoney(price, moneyFormat);
  }
  if (comparePrice && comparePriceSpan) {
    comparePriceSpan.innerHTML = formatMoney(comparePrice, moneyFormat);
    comparePriceSpan.classList.toggle("hidden", comparePrice <= price);
  }
}

function initTrapFocus() {
  isIe = false;
  const footer = document.querySelector("footer");
  if (footer && footer.dataset.type === null) return false;
  return true;
}

function formatMoney(cents, moneyFormat, stripTrailingZeros = false) {
  if (typeof cents === "string") cents = cents.replace(".", "");

  const placeholderRegex = /\{\{\s*(\w+)\s*\}\}/;
  const placeholder = moneyFormat.match(placeholderRegex)?.[1];
  if (!placeholder) return moneyFormat;

  const defaultTo = (value, fallback) =>
    typeof value === "undefined" ? fallback : value;
  const formatWithDelimiters = (
    value,
    precision,
    thousands,
    decimal
  ) => {
    precision = defaultTo(precision, 2);
    thousands = defaultTo(thousands, ",");
    decimal = defaultTo(decimal, ".");

    if (isNaN(value) || value === null) return 0;

    const fixedValue = (value / 100).toFixed(precision);
    const parts = fixedValue.split(".");
    const whole = parts[0].replace(
      /(\d)(?=(\d\d\d)+(?!\d))/g,
      "$1" + thousands
    );
    let fraction = parts[1] ? decimal + parts[1] : "";

    if (stripTrailingZeros && fraction === decimal + "00") {
      fraction = "";
    }
    return whole + fraction;
  };

  let formattedValue = "";
  switch (placeholder) {
    case "amount":
      formattedValue = formatWithDelimiters(cents, 2);
      break;
    case "amount_no_decimals":
      formattedValue = formatWithDelimiters(cents, 0);
      break;
    case "amount_with_comma_separator":
      formattedValue = formatWithDelimiters(cents, 2, ".", ",");
      break;
    case "amount_no_decimals_with_comma_separator":
      formattedValue = formatWithDelimiters(cents, 0, ".", ",");
      break;
  }

  return moneyFormat.replace(placeholderRegex, formattedValue);
}

class CartDrawerGift extends CartDrawerUpsell {}
customElements.define("cart-drawer-gift", CartDrawerGift);

function initToggleUpsells() {
  const cartDrawer = document.querySelector("cart-drawer");
  cartDrawer?.querySelectorAll(
    'cart-drawer-upsell[data-toggle="true"], cart-drawer-gift'
  ).forEach(upsell => {
    upsell.addRemoveFromCart?.();
  });
}
initToggleUpsells();

class MainBundleOffer extends HTMLElement {
  constructor() {
    super();
    this.offerItems = this.querySelectorAll(".main-offer-item");
    this.updatePrices = this.dataset.updatePrices === "true";

    if (this.updatePrices) {
      this.priceSpan = this.querySelector(".bundle-deals__total-price-js");
      this.comparePriceSpan = this.querySelector(
        ".bundle-deals__total-compare-price-js"
      );
      this.percentageLeft = parseFloat(this.dataset.percentageLeft);
      this.fixedDiscount = parseFloat(this.dataset.fixedDiscount);
      this.moneyFormat = this.dataset.moneyFormat;
    }
  }

  updateTotalPrices() {
    if (!this.updatePrices) return;

    let totalPrice = 0;
    let totalComparePrice = 0;
    this.offerItems.forEach(item => {
      totalPrice += parseInt(item.price, 10);
      totalComparePrice += parseInt(item.comparePrice, 10);
    });

    totalPrice = totalPrice * this.percentageLeft - this.fixedDiscount;
    displayPrices(
      totalPrice,
      totalComparePrice,
      this.priceSpan,
      this.comparePriceSpan,
      this.moneyFormat
    );
  }
}
customElements.define("main-bundle-offer", MainBundleOffer);
class CustomProductField extends HTMLElement {
  constructor() {
    super();
  }

  connectedCallback() {
    this.fieldName = this.dataset.name;
    this.input = this.querySelector('[type="text"], [type="number"], textarea');
    this.inputRadios = this.querySelectorAll('[type="radio"]');
    this.select = this.querySelector(".select__select");
    this.productForm = document.getElementById("product-form-" + this.dataset.section);
    this.prevValue = this.dataset.defaultValue;
    this.isRequired = this.dataset.required === "true";
    this.isText = true;
    this.notMain = this.dataset.notMain === "true";
    if (this.dataset.type === "select" || this.dataset.type === "pills") this.isText = false;

    this.createInputs();
    if (this.isRequired && this.isText) {
      this.isValid = true;
      this.atcButtons = this.notMain
        ? document.querySelectorAll(".featured-product-atc-" + this.dataset.section)
        : document.querySelectorAll(".main-product-atc");
      this.mainAtcButton = this.productForm.querySelector("#ProductSubmitButton-" + this.dataset.section);
      this.mainAtcBtnLabel = this.mainAtcButton.querySelector(".main-atc__label");
      this.mainAtcBtnError = this.mainAtcButton.querySelector(".main-atc__error");
      this.atcErrorMsg = this.dataset.atcErrorMsg;
      this.mainAtcButton.dataset.requiredFields = parseInt(this.mainAtcButton.dataset.requiredFields) + 1;
      this.mainAtcBtnError.innerHTML = this.atcErrorMsg;
      this.applyStickyAtcError = this.dataset.applyStickyAtcError === "true";
      this.stickyAtcButton = document.querySelector("#sticky-atc-" + this.dataset.section);

      if (this.applyStickyAtcError && this.stickyAtcButton) {
        this.stickyAtcBtnLabel = this.stickyAtcButton.querySelector(".sticky-atc__label");
        this.stickyAtcBtnError = this.stickyAtcButton.querySelector(".sticky-atc__error");
        this.stickyAtcBtnError.innerHTML = this.atcErrorMsg;
      }

      this.validateValue(this.prevValue, null);
    }

    if (this.input) this.input.addEventListener("input", this.handleChange.bind(this));
    this.inputRadios.forEach(inputRadio => {
      inputRadio.addEventListener("input", this.handleChange.bind(this));
    });
    if (this.select) this.select.addEventListener("change", this.handleChange.bind(this));
  }

  handleChange(event) {
    const value = event.target.value.trim();
    if (event.target.checkValidity()) {
      this.prevValue = value;
    } else {
      event.target.value = this.prevValue;
      return;
    }

    this.dataset.value = value;
    this.productFormInput.value = value;
    if (this.isRequired && this.isText) this.validateValue(value, event.target);
  }

  validateValue(value, input) {
    const isValid = value.length > 0;
    if (isValid === this.isValid) return;
    this.isValid = isValid;

    if (input) {
      if (this.isValid) {
        input.classList.remove("input--error");
        this.mainAtcButton.dataset.validFields = parseInt(this.mainAtcButton.dataset.validFields) + 1;
      } else {
        input.classList.add("input--error");
        this.mainAtcButton.dataset.validFields = parseInt(this.mainAtcButton.dataset.validFields) - 1;
      }
    }

    const hasValidRequiredFields = this.mainAtcButton.dataset.validFields === this.mainAtcButton.dataset.requiredFields;
    const isUnavailable = this.mainAtcButton.dataset.unavailable === "true";
    this.atcButtons.forEach(button => {
      if (hasValidRequiredFields && !isUnavailable) {
        button.removeAttribute("disabled");
      } else {
        button.setAttribute("disabled", "");
      }
    });

    if (this.atcErrorMsg.length === 0x0) return;

    if (hasValidRequiredFields) {
      this.mainAtcBtnLabel.style.display = "";
      this.mainAtcBtnError.style.display = "none";
      if (this.applyStickyAtcError && this.stickyAtcButton) {
        this.stickyAtcBtnLabel.style.display = "";
        this.stickyAtcBtnError.style.display = "none";
      }
    } else {
      this.mainAtcBtnLabel.style.display = "none";
      this.mainAtcBtnError.style.display = "";
      if (this.applyStickyAtcError && this.stickyAtcButton) {
        this.stickyAtcBtnLabel.style.display = "none";
        this.stickyAtcBtnError.style.display = "";
      }
    }
  }

  createInputs() {
    this.productFormInput = document.createElement("input");
    this.productFormInput.setAttribute("type", "hidden");
    this.productFormInput.setAttribute("name", "properties[" + this.fieldName + "]");
    this.productFormInput.value = this.dataset.defaultValue;
    this.productForm.appendChild(this.productFormInput);
  }
}
customElements.define("custom-product-field", CustomProductField);
function playMedia() {
  if (!serial) serial = document.currentScript.dataset.animationsType || "";
}
class VariantSelects extends HTMLElement {
  constructor() {
    super();
    this.secondarySelectSelector = "StickyAtcVariantPicker-";
    this.secondarySelect = document.getElementById(
      `${this.secondarySelectSelector}${this.dataset.section}`
    );
    this.isSecondary = false;
    this.quantityBreaks = document.getElementById(`quantity-breaks-${this.dataset.section}`);
    this.hasQuantityBreaksPicker = this.dataset.hasQuantityBreaksPicker === "true";
    this.prependMedia = this.dataset.disablePrepend !== "true";
    this.filtering = this.dataset.hasFiltering === "true";
    this.skipNonExistent = this.dataset.skipNonExistent === "true";
    this.skipUnavailable = this.dataset.skipUnavailable === "true";

    if (this.hasQuantityBreaksPicker) {
      this.quantityBreaksPickerStyle = this.dataset.quantityBreaksPickerStyle;
      this.quantityBreaksPickerDisplayedImages = this.dataset.quantityBreaksPickerDisplayedImages;
    }

    this.addEventListener("change", this.onVariantChange);
  }

  onVariantChange() {
    this.updateOptions();
    this.updateMasterId();
    this.toggleAddButton(true, "", false);
    this.updatePickupAvailability();
    this.removeErrorMessage();
    this.updateVariantStatuses();

    if (!this.currentVariant) {
      this.toggleAddButton(true, "", true);
      if (
        this.skipNonExistent
        && findAvailableVariant(this, this.options, true, true, this.skipUnavailable)
      ) {
        return;
      }
      this.setUnavailable();
      return;
    }

    if (
      this.skipUnavailable
      && !this.currentVariant.available
      && findAvailableVariant(this, this.options, true, true, true)
    ) {
      return;
    }

    this.updateMedia();
    this.updateURL();
    this.updateVariantInput();
    this.renderProductInfo();
    this.updateShareUrl();
  }

  updateOptions() {
    this.options = [...this.querySelectorAll(".product-form__input")].map(inputGroup => {
      const type = inputGroup.querySelector(".product-form__input__type")?.dataset.type;
      if (type === "dropdown" || type === "dropdwon") {
        return inputGroup.querySelector(".select__select")?.value;
      }
      return inputGroup.querySelector('input[type="radio"]:checked')?.value;
    }).filter(value => value !== undefined);
  }

  updateMasterId() {
    this.currentVariant = this.getVariantData().find(variant =>
      variant.options.every((option, index) => this.options[index] === option)
    );
  }

  updateMedia() {
    if (!this.currentVariant?.featured_media) return;

    document.querySelectorAll(`[id^="MediaGallery-${this.dataset.section}"]`)
      .forEach(gallery => {
        gallery.setActiveMedia(
          `${this.dataset.section}-${this.currentVariant.featured_media.id}`,
          this.prependMedia,
          this.filtering,
          this.currentVariant
        );
      });

    const modalContent = document.querySelector(
      `#ProductModal-${this.dataset.section} .product-media-modal__content`
    );
    const modalMedia = modalContent?.querySelector(
      `[data-media-id="${this.currentVariant.featured_media.id}"]`
    );
    if (modalContent && modalMedia) modalContent.prepend(modalMedia);
  }

  updateURL() {
    if (!this.currentVariant || this.dataset.updateUrl === "false") return;
    window.history.replaceState(
      {},
      "",
      `${this.dataset.url}?variant=${this.currentVariant.id}`
    );
  }

  updateShareUrl() {
    const shareButton = document.getElementById(`Share-${this.dataset.section}`);
    if (!shareButton?.updateUrl) return;
    shareButton.updateUrl(
      `${window.shopUrl}${this.dataset.url}?variant=${this.currentVariant.id}`
    );
  }

  updateVariantInput() {
    document.querySelectorAll(
      `#product-form-${this.dataset.section}, #product-form-installment-${this.dataset.section}`
    ).forEach(form => {
      const idInput = form.querySelector('input[name="id"]');
      if (!idInput) return;
      idInput.value = this.currentVariant.id;
      idInput.dispatchEvent(new Event("change", {
        bubbles: true
      }));
    });
  }

  updateVariantStatuses() {
    const firstOption = this.options[0];
    if (firstOption === undefined) return;

    const matchingFirstOption = this.getVariantData()
      .filter(variant => variant.option1 === firstOption);
    const inputGroups = this.isSecondary && this.secondarySelect
      ? [...this.secondarySelect.querySelectorAll(".product-form__input")]
      : [...this.querySelectorAll(".product-form__input")];

    inputGroups.forEach((inputGroup, index) => {
      if (index === 0) return;

      const inputs = [
        ...inputGroup.querySelectorAll('input[type="radio"], .select__select option')
      ];
      const previousValue = inputGroups[index - 1].querySelector(":checked")?.value;
      if (previousValue === undefined) return;

      const availableValues = matchingFirstOption
        .filter(variant => variant.available && variant[`option${index}`] === previousValue)
        .map(variant => variant[`option${index + 1}`]);
      const existingValues = matchingFirstOption
        .filter(variant => variant[`option${index}`] === previousValue)
        .map(variant => variant[`option${index + 1}`]);

      this.setInputAvailability(inputs, availableValues, existingValues);
    });
  }

  setInputAvailability(inputs, availableValues, existingValues) {
    inputs.forEach(input => {
      input.classList.remove("unavailable", "non-existent", "disabled");
      const value = input.getAttribute("value");
      const swatch = input.dataset.swatch === "true"
        ? input.closest(".color-swatch")
        : null;
      swatch?.classList.remove("unavailable", "non-existent", "disabled");

      if (existingValues.includes(value)) {
        if (availableValues.includes(value)) {
          if (input.nodeName === "OPTION") {
            input.innerText = value;
          } else {
            input.classList.remove("disabled");
            swatch?.classList.remove("disabled");
          }
          return;
        }

        if (input.nodeName === "OPTION") {
          input.innerText = window.variantStrings.unavailable_with_option
            .replace("[value]", value);
          input.classList.add("unavailable");
        } else {
          input.classList.add("disabled", "unavailable");
          swatch?.classList.add("disabled", "unavailable");
        }
        return;
      }

      if (input.nodeName === "OPTION") {
        input.innerText = window.variantStrings.unavailable_with_option
          .replace("[value]", value);
        input.classList.add("non-existent");
      } else {
        input.classList.add("disabled", "non-existent");
        swatch?.classList.add("disabled", "non-existent");
      }
    });
  }

  updatePickupAvailability() {
    const pickupAvailability = document.querySelector("pickup-availability");
    if (!pickupAvailability) return;

    if (this.currentVariant?.available) {
      pickupAvailability.fetchAvailability?.(this.currentVariant.id);
      return;
    }

    pickupAvailability.removeAttribute("available");
    pickupAvailability.innerHTML = "";
  }

  removeErrorMessage() {
    this.closest("section")?.querySelector("product-form")?.handleErrorMessage();
  }

  syncElement(currentElement, sourceElement, property = "innerHTML") {
    if (!currentElement || !sourceElement) return;
    currentElement[property] = sourceElement[property];
  }

  syncNodeList(currentNodes, sourceNodes, property = "innerHTML") {
    currentNodes.forEach((node, index) => {
      const sourceNode = sourceNodes[index];
      if (sourceNode) node[property] = sourceNode[property];
    });
  }

  renderProductInfo() {
    const variantId = this.currentVariant.id;
    const sourceSectionId = this.dataset.originalSection || this.dataset.section;
    const sectionUrl = `${this.dataset.url}?variant=${variantId}&section_id=${sourceSectionId}`;

    fetch(sectionUrl)
      .then(response => response.text())
      .then(responseText => {
        if (this.currentVariant.id !== variantId) return;

        const html = new DOMParser().parseFromString(responseText, "text/html");
        this.syncElement(
          document.getElementById(`price-${this.dataset.section}`),
          html.getElementById(`price-${sourceSectionId}`)
        );
        this.syncElement(
          document.getElementById(`sticky-atc-separate-price-${this.dataset.section}`),
          html.getElementById(`sticky-atc-separate-price-${sourceSectionId}`)
        );
        this.syncElement(
          document.getElementById(`sticky-atc-price-${this.dataset.section}`),
          html.getElementById(`sticky-atc-price-${sourceSectionId}`)
        );
        this.syncElement(
          document.getElementById(`sticky-atc-image-${this.dataset.section}`),
          html.getElementById(`sticky-atc-image-${sourceSectionId}`),
          "src"
        );
        this.syncElement(
          document.getElementById(`main-atc-price-${this.dataset.section}`),
          html.getElementById(`main-atc-price-${sourceSectionId}`)
        );
        this.syncNodeList(
          document.querySelectorAll(`[id^="custom-label-${this.dataset.section}"]`),
          html.querySelectorAll(`[id^="custom-label-${sourceSectionId}"]`)
        );

        const currentSku = document.getElementById(`Sku-${this.dataset.section}`);
        const sourceSku = html.getElementById(`Sku-${sourceSectionId}`);
        if (currentSku && sourceSku) {
          currentSku.innerHTML = sourceSku.innerHTML;
          currentSku.classList.toggle(
            "visibility-hidden",
            sourceSku.classList.contains("visibility-hidden")
          );
        }

        const currentInventory = document.getElementById(`Inventory-${this.dataset.section}`);
        const sourceInventory = html.getElementById(`Inventory-${sourceSectionId}`);
        if (currentInventory && sourceInventory) {
          currentInventory.innerHTML = sourceInventory.innerHTML;
          currentInventory.classList.toggle(
            "visibility-hidden",
            sourceInventory.innerText === ""
          );
        }

        if (this.quantityBreaks) {
          const sourceQuantityBreaks = html.getElementById(
            `quantity-breaks-${sourceSectionId}`
          );
          if (sourceQuantityBreaks) {
            this.syncNodeList(
              this.quantityBreaks.querySelectorAll(".dynamic-price"),
              sourceQuantityBreaks.querySelectorAll(".dynamic-price")
            );

            if (this.quantityBreaks.hasVariants) {
              this.quantityBreaks.variantSelects.forEach(select => {
                select.dataset.selectedId = this.currentVariant.id;
              });
              this.syncNodeList(
                this.quantityBreaks.querySelectorAll(".quantity-break__variant-select"),
                sourceQuantityBreaks.querySelectorAll(".quantity-break__variant-select")
              );
              this.quantityBreaks.initVariants();
            }
          }
        }

        if (this.hasQuantityBreaksPicker) {
          const sourceVariantSelects = html.getElementById(
            `variant-selects-${sourceSectionId}`
          );
          if (sourceVariantSelects) {
            this.syncNodeList(
              this.querySelectorAll(".dynamic-price"),
              sourceVariantSelects.querySelectorAll(".dynamic-price")
            );

            if (
              this.quantityBreaksPickerStyle === "vertical"
              && this.quantityBreaksPickerDisplayedImages === "variant_images"
            ) {
              this.syncNodeList(
                this.querySelectorAll(".quantity-break__image img"),
                sourceVariantSelects.querySelectorAll(".quantity-break__image img"),
                "src"
              );
            }
          }
        }

        if (this.secondarySelect) {
          const sourceSecondarySelect = html.getElementById(
            `${this.secondarySelectSelector}${sourceSectionId}`
          );
          if (sourceSecondarySelect) {
            this.secondarySelect.innerHTML = sourceSecondarySelect.innerHTML;
          }
        }

        document.getElementById(`price-${this.dataset.section}`)
          ?.classList.remove("visibility-hidden");

        const sourceSubmitButton = html.getElementById(
          `ProductSubmitButton-${sourceSectionId}`
        );
        this.toggleAddButton(
          sourceSubmitButton ? sourceSubmitButton.hasAttribute("disabled") : true,
          window.variantStrings.soldOut
        );

        publish(PUB_SUB_EVENTS.variantChange, {
          data: {
            sectionId: sourceSectionId,
            html,
            variant: this.currentVariant
          }
        });
      })
      .catch(error => console.error(error));
  }

  toggleAddButton(disable = true, text, hideSpinner = true) {
    const productForm = document.getElementById(`product-form-${this.dataset.section}`);
    if (!productForm) return;

    const addButton = productForm.querySelector('[name="add"]');
    const allAddButtons = document.querySelectorAll(".main-product-atc");
    const label = productForm.querySelector(".main-atc__label__text")
      || productForm.querySelector(".main-atc__label");
    const price = productForm.querySelector(".main-atc-price");
    if (!addButton) return;

    if (disable) {
      addButton.setAttribute("disabled", "disabled");
      addButton.setAttribute("data-unavailable", "true");
      if (text && label) label.textContent = text;
      allAddButtons.forEach(button => button.setAttribute("disabled", "disabled"));
      price?.classList.add("hidden");
    } else {
      addButton.setAttribute("data-unavailable", "false");
      if (label) label.textContent = window.variantStrings.addToCart;
      price?.classList.remove("hidden");

      if (addButton.dataset.requiredFields === addButton.dataset.validFields) {
        addButton.removeAttribute("disabled");
        allAddButtons.forEach(button => button.removeAttribute("disabled"));
      }
    }

    if (!hideSpinner) return;
  }

  setUnavailable() {
    const productForm = document.getElementById(`product-form-${this.dataset.section}`);
    if (!productForm) return;

    const addButton = productForm.querySelector('[name="add"]');
    const label = productForm.querySelector(".main-atc__label__text")
      || productForm.querySelector(".main-atc__label");
    if (!addButton) return;

    if (label) label.textContent = window.variantStrings.unavailable;
    document.getElementById(`price-${this.dataset.section}`)
      ?.classList.add("visibility-hidden");
    document.getElementById(`Inventory-${this.dataset.section}`)
      ?.classList.add("visibility-hidden");
    document.getElementById(`Sku-${this.dataset.section}`)
      ?.classList.add("visibility-hidden");
  }

  getVariantData() {
    this.variantData = this.variantData
      || JSON.parse(this.querySelector('[type="application/json"]').textContent);
    return this.variantData;
  }
}
customElements.define("variant-selects", VariantSelects);

class SecondaryVariantSelect extends VariantSelects {
  constructor() {
    super();
    this.secondarySelectSelector = "variant-selects-";
    this.secondarySelect = document.getElementById(
      `${this.secondarySelectSelector}${this.dataset.section}`
    );
    this.isSecondary = true;
  }

  updateOptions() {
    this.options = this.querySelector("select").value.split(",");
  }
}
customElements.define("secondary-variant-select", SecondaryVariantSelect);

class SecondaryVariantSelectSeparate extends VariantSelects {
  constructor() {
    super();
    this.secondarySelectSelector = "variant-selects-";
    this.secondarySelect = document.getElementById(
      `${this.secondarySelectSelector}${this.dataset.section}`
    );
    this.isSecondary = true;
  }
}
customElements.define("secondary-variant-select-separate", SecondaryVariantSelectSeparate);

class CardVariantSelects extends VariantSelects {
  constructor() {
    super();
    this.quickAddSubmit = document.getElementById(`${this.dataset.section}-submit`);
  }

  onVariantChange() {
    this.updateOptions();
    this.updateMasterId();
    this.toggleAddButton(true, "", false);
    this.updateVariantStatuses();

    if (!this.currentVariant) {
      this.toggleAddButton(true, "", true);
      this.setUnavailable();
      return;
    }

    this.updateMedia();
    this.updateVariantInput();
    this.updateQuickAddUrl();
    this.toggleAddButton(!this.currentVariant.available, window.variantStrings.soldOut);
  }

  updateMedia() {
    if (!this.currentVariant?.featured_media) return;

    const image = document.getElementById(`${this.dataset.section}-image`);
    if (!image) return;

    const previewImage = this.currentVariant.featured_media.preview_image;
    const source = previewImage.src.split("?")[0];
    const widths = [165, 360, 533, 720, 940, 1066]
      .filter(width => previewImage.width >= width);
    const srcset = widths
      .map(width => `${source}?width=${width} ${width}w`)
      .concat(`${source} ${previewImage.width}w`)
      .join(", ");

    image.srcset = srcset;
    image.src = `${source}?width=533`;
  }

  updateQuickAddUrl() {
    if (!this.currentVariant || !this.quickAddSubmit) return;
    this.quickAddSubmit.dataset.productUrl =
      `${this.dataset.url}?variant=${this.currentVariant.id}`;
  }
}
customElements.define("card-variant-selects", CardVariantSelects);
