(() => {
const define = (tag, elementClass) => {
  if (!customElements.get(tag)) customElements.define(tag, elementClass);
};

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
define("variant-selects", VariantSelects);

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
define("secondary-variant-select", SecondaryVariantSelect);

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
define("secondary-variant-select-separate", SecondaryVariantSelectSeparate);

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
define("card-variant-selects", CardVariantSelects);
})();
