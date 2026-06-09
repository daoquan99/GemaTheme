(() => {
const runtime = window.gemaSecondaryRuntime || {};
const defaultDirection = runtime.defaultDirection || (document.body && document.body.dataset.rtl === "true" ? "rtl" : "ltr");
const isRtl = typeof runtime.isRtl === "boolean" ? runtime.isRtl : defaultDirection === "rtl";
const define = (tag, elementClass) => {
  if (!customElements.get(tag)) customElements.define(tag, elementClass);
};
const tags = ["contact-form"];
if (tags.length && tags.every((tag) => customElements.get(tag))) return;

class ContactForm extends HTMLElement {
  constructor() {
    super();
    this.handleFormSubmit = this.handleFormSubmit.bind(this);
    this.handleFieldInput = this.handleFieldInput.bind(this);
    this.button = this.querySelector(".button");
    this.tnc = this.querySelector(".tnc-checkbox");
  }

  connectedCallback() {
    this.form = this.querySelector("form");
    if (!this.form) return;

    this.requiredFields = Array.from(this.querySelectorAll('.field-wrapper[data-required="true"]'));
    if (!this.requiredFields.length) return;

    this.form.addEventListener("submit", this.handleFormSubmit);
    this.requiredFields.forEach((fieldWrapper) => {
      const field = fieldWrapper.querySelector(".field__input, .text-area");
      if (field) {
        field.addEventListener("input", this.handleFieldInput);
      }
    });
  }

  disconnectedCallback() {
    if (this.form) {
      this.form.removeEventListener("submit", this.handleFormSubmit);
    }

    if (!this.requiredFields) return;
    this.requiredFields.forEach((fieldWrapper) => {
      const field = fieldWrapper.querySelector(".field__input, .text-area");
      if (field) {
        field.removeEventListener("input", this.handleFieldInput);
      }
    });
  }

  handleFormSubmit(event) {
    if (this.button) {
      this.button.disabled = true;
      this.button.classList.add("loading");
    }

    let isValid = true;
    if (this.tnc && "true" !== this.tnc.dataset.checked) {
      isValid = false;
      const warningTextElement = document.querySelector(
        `.tnc-checkbox-warning--${this.tnc.dataset.warningPosition}-${this.tnc.dataset.section}`,
      );
      if (warningTextElement) {
        warningTextElement.classList.remove("hidden");
      }
    }

    this.requiredFields.forEach((fieldWrapper) => {
      const field = fieldWrapper.querySelector(".field__input, .text-area");
      const error = fieldWrapper.querySelector(".field-wrapper__error-msg");
      if (field && !field.value.trim()) {
        isValid = false;
        fieldWrapper.classList.add("field-wrapper--error");
        if (error) {
          error.classList.remove("hidden");
        }
      }
    });

    if (!isValid) {
      if (this.button) {
        this.button.disabled = false;
        this.button.classList.remove("loading");
      }
      event.preventDefault();
      event.stopImmediatePropagation();
      return false;
    }
  }

  handleFieldInput(event) {
    const field = event.target;
    const fieldWrapper = field.closest(".field-wrapper");
    const error = fieldWrapper.querySelector(".field-wrapper__error-msg");
    fieldWrapper.classList.remove("field-wrapper--error");
    if (error) {
      error.classList.add("hidden");
    }
  }
}
define("contact-form", ContactForm);
})();
