(() => {
const runtime = window.gemaSecondaryRuntime || {};
const defaultDirection = runtime.defaultDirection || (document.body && document.body.dataset.rtl === "true" ? "rtl" : "ltr");
const isRtl = typeof runtime.isRtl === "boolean" ? runtime.isRtl : defaultDirection === "rtl";
const define = (tag, elementClass) => {
  if (!customElements.get(tag)) customElements.define(tag, elementClass);
};
const tags = ["tnc-chekcbox"];
if (tags.length && tags.every((tag) => customElements.get(tag))) return;

class TncCheckbox extends HTMLElement {
  constructor() {
    super();
    this.checked = false;

    const targetSelector = this.dataset.target || "#CartDrawer-Checkout";
    this.checkoutButton =
      document.querySelector(targetSelector) || this.closest("form")?.querySelector('button[type="submit"], .button');
    this.disableButton = this.dataset.disableButton === "true";
    this.warningText = this.dataset.warningText;
    this.warningTextElement = document.querySelector(
      `.tnc-checkbox-warning--${this.dataset.warningPosition}-${this.dataset.section}`,
    );

    if (!this.checkoutButton || !this.warningTextElement) return;

    this.warningTextElement.innerHTML = this.warningText;
    if (this.disableButton) {
      this.checkoutButton.classList.add("disabled");
    }

    this.addEventListener("click", this.handleCheckboxClick.bind(this));
    this.checkoutButton.addEventListener("click", this.handleButtonClick.bind(this));
  }

  handleCheckboxClick() {
    this.checked = !this.checked;
    this.dataset.checked = this.checked;

    if (this.checked) {
      this.warningTextElement.classList.add("hidden");
      if (this.disableButton) {
        this.checkoutButton.classList.remove("disabled");
      }
    } else if (this.disableButton) {
      this.checkoutButton.classList.add("disabled");
    }
  }

  handleButtonClick(event) {
    if (this.checked !== true) {
      event.preventDefault();
      this.warningTextElement.classList.remove("hidden");
    }
  }
}
define("tnc-chekcbox", TncCheckbox);
})();
