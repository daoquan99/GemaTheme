(() => {
const runtime = window.gemaSecondaryRuntime || {};
const defaultDirection = runtime.defaultDirection || (document.body && document.body.dataset.rtl === "true" ? "rtl" : "ltr");
const isRtl = typeof runtime.isRtl === "boolean" ? runtime.isRtl : defaultDirection === "rtl";
const define = (tag, elementClass) => {
  if (!customElements.get(tag)) customElements.define(tag, elementClass);
};
const tags = ["parallax-hero"];
if (tags.length && tags.every((tag) => customElements.get(tag))) return;

class ParallaxHero extends HTMLElement {
  constructor() {
    super();
    this.overlays = this.querySelectorAll(".parallax-hero__layer");
    this.animateOnEnter = this.dataset.animationStart === "bottom";
    this.handleScroll();
    window.addEventListener("scroll", () => requestAnimationFrame(this.handleScroll.bind(this)));
  }

  handleScroll() {
    const { top, height } = this.getBoundingClientRect();
    const viewportHeight = window.innerHeight;
    let progress;

    if (this.animateOnEnter) {
      if (top > viewportHeight || top + height < 0) return;
      progress = Math.min((viewportHeight - top) / (viewportHeight + height), 1);
    } else {
      if (top > viewportHeight || top + height < 0) return;

      const scrolledIntoSection = top >= 0 ? 0 : -top;
      if (scrolledIntoSection > height) return;

      progress = Math.min(scrolledIntoSection / height, 1);
    }

    this.overlays.forEach((overlay) => {
      const scrollY = top * (parseInt(overlay.dataset.scrollY) / 100);
      const scrollX = parseInt(overlay.dataset.scrollX) * progress;
      const zoom = 100 + (parseInt(overlay.dataset.zoom) - 100) * progress;
      const rotation = 3.6 * parseInt(overlay.dataset.rotation) * progress;
      overlay.style.transform = `translateY(${scrollY}px) translateX(${scrollX}%) scale(${zoom / 100}) rotate(${rotation}deg)`;
    });
  }
}
define("parallax-hero", ParallaxHero);
})();
