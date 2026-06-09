(() => {
const define = (tag, elementClass) => {
  if (!customElements.get(tag)) customElements.define(tag, elementClass);
};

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
define("bundle-deals", BundleDeals);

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
define("quantity-breaks", QuantityBreaks);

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
define("quantity-gifts", QuantityGifts);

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
define("product-info-upsell", ProductInfoUpsell);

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
define("cart-drawer-upsell", CartDrawerUpsell);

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
define("cart-drawer-gift", CartDrawerGift);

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
define("main-bundle-offer", MainBundleOffer);
})();
