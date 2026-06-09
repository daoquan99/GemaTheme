(() => {
const runtime = window.gemaSecondaryRuntime || {};
const defaultDirection = runtime.defaultDirection || (document.body && document.body.dataset.rtl === "true" ? "rtl" : "ltr");
const isRtl = typeof runtime.isRtl === "boolean" ? runtime.isRtl : defaultDirection === "rtl";
const define = (tag, elementClass) => {
  if (!customElements.get(tag)) customElements.define(tag, elementClass);
};
const tags = ["page-scroll-progress"];
if (tags.length && tags.every((tag) => customElements.get(tag))) return;

class PageScrollProgress extends HTMLElement {
  connectedCallback() {
    this.track = this.querySelector(".page-progress__track");
    this.fill = this.querySelector(".page-progress__fill");
    this.update = this.update.bind(this);
    window.addEventListener("scroll", this.update);
    window.addEventListener("resize", this.update);
    this.update();
  }

  update() {
    const root = document.documentElement;
    const scrollTop = window.pageYOffset || root.scrollTop;
    const scrollableHeight = root.scrollHeight - root.clientHeight;
    this.fill.style.width = (scrollableHeight > 0 ? Math.round((scrollTop / scrollableHeight) * 100) : 0) + "%";
  }
}
define("page-scroll-progress", PageScrollProgress);
})();
