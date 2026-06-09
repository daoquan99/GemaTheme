(() => {
const define = (tag, elementClass) => {
  if (!customElements.get(tag)) customElements.define(tag, elementClass);
};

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
});;
})();
