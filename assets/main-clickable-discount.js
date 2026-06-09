(() => {
const define = (tag, elementClass) => {
  if (!customElements.get(tag)) customElements.define(tag, elementClass);
};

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
define("clickable-discount", ClickableDiscount);
})();
