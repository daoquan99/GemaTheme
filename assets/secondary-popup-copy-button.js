(() => {
const runtime = window.gemaSecondaryRuntime || {};
const defaultDirection = runtime.defaultDirection || (document.body && document.body.dataset.rtl === "true" ? "rtl" : "ltr");
const isRtl = typeof runtime.isRtl === "boolean" ? runtime.isRtl : defaultDirection === "rtl";
const define = (tag, elementClass) => {
  if (!customElements.get(tag)) customElements.define(tag, elementClass);
};
const tags = ["popup-copy-button"];
if (tags.length && tags.every((tag) => customElements.get(tag))) return;

const CopyButtonBase = window.GemaCopyButton || customElements.get("copy-button");
if (!CopyButtonBase) return;
class PopupCopyButton extends CopyButtonBase {
  constructor() {
    super();
    this.copySuccessMsg = document.querySelector(".popup-modal__success-msg");
  }

  handleClick() {
    this.textarea.select();
    document.execCommand("copy");
    this.copySuccessMsg.style.display = "block";
  }
}
define("popup-copy-button", PopupCopyButton);
})();
