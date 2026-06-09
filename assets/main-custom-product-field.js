(() => {
const define = (tag, elementClass) => {
  if (!customElements.get(tag)) customElements.define(tag, elementClass);
};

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
define("custom-product-field", CustomProductField);
})();
