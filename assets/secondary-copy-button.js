(() => {
const runtime = window.gemaSecondaryRuntime || {};
const defaultDirection = runtime.defaultDirection || (document.body && document.body.dataset.rtl === "true" ? "rtl" : "ltr");
const isRtl = typeof runtime.isRtl === "boolean" ? runtime.isRtl : defaultDirection === "rtl";
const define = (tag, elementClass) => {
  if (!customElements.get(tag)) customElements.define(tag, elementClass);
};
const tags = ["copy-button"];
if (tags.length && tags.every((tag) => customElements.get(tag))) return;

class CopyButton extends HTMLElement {
  constructor() {
    super();
    this.textarea = document.createElement("textarea");
    this.textarea.classList.add("visually-hidden");
    this.textarea.value = this.dataset.content.trim();
    this.appendChild(this.textarea);
    this.addEventListener("click", this.handleClick.bind(this));
  }

  handleClick() {
    this.textarea.select();
    document.execCommand("copy");
    this.dataset.success = "true";
    setTimeout(() => (this.dataset.success = "false"), 3000);
  }
}
window.GemaCopyButton = CopyButton;
define("copy-button", CopyButton);
})();
