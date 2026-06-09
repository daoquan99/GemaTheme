(() => {
const define = (tag, elementClass) => {
  if (!customElements.get(tag)) customElements.define(tag, elementClass);
};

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
})();
