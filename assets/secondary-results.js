(() => {
const runtime = window.gemaSecondaryRuntime || {};
const defaultDirection = runtime.defaultDirection || (document.body && document.body.dataset.rtl === "true" ? "rtl" : "ltr");
const isRtl = typeof runtime.isRtl === "boolean" ? runtime.isRtl : defaultDirection === "rtl";
const define = (tag, elementClass) => {
  if (!customElements.get(tag)) customElements.define(tag, elementClass);
};
const tags = ["results-container"];
if (tags.length && tags.every((tag) => customElements.get(tag))) return;

class ResultsContainer extends HTMLElement {
  constructor() {
    super();
    this.styleType = this.dataset.style;
    this.duration = parseInt(this.dataset.duration, 10) || 650;
    this.initDelay = parseInt(this.dataset.delay, 10) || 0;
    this.observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            setTimeout(() => this.animateAll(), this.initDelay);
            this.observer.disconnect();
          }
        });
      },
      { threshold: 0.3 },
    );
  }

  connectedCallback() {
    this.observer.observe(this);
  }

  animateAll() {
    const percentageElements = this.querySelectorAll(".results__percentage");
    percentageElements.forEach((percentageElement) => {
      const targetPercentage = parseInt(percentageElement.dataset.percentage, 10) || 0;
      this.animateRow(percentageElement, targetPercentage);
    });
  }

  animateRow(percentageElement, targetPercentage) {
    const label = percentageElement.querySelector("p");
    const startTime = performance.now();

    if (this.styleType === "circle") {
      const progressRing = percentageElement.querySelector(".ring__prog");
      if (progressRing) {
        requestAnimationFrame(() => {
          progressRing.setAttribute("stroke-dasharray", `${targetPercentage} 100`);
        });
      }
    }

    const animateValue = (timestamp) => {
      const progress = Math.min((timestamp - startTime) / this.duration, 1);
      if (label) {
        label.textContent = `${Math.round(progress * targetPercentage)}%`;
      }
      if (progress < 1) {
        requestAnimationFrame(animateValue);
      }
    };

    requestAnimationFrame(animateValue);
  }
}
define("results-container", ResultsContainer);
})();
