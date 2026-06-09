(() => {
const define = (tag, elementClass) => {
  if (!customElements.get(tag)) customElements.define(tag, elementClass);
};

class ComparisonSlider extends HTMLElement {
  constructor() {
    super();
    this.sliderOverlay = this.querySelector(".comparison-slider__overlay");
    this.sliderLine = this.querySelector(".comparison-slider__line");
    this.sliderInput = this.querySelector(".comparison-slider__input");
    this.sliderInput.addEventListener("input", this.handleChange.bind(this));
  }

  handleChange(event) {
    const value = event.currentTarget.value;
    this.sliderOverlay.style.width = value + "%";
    this.sliderLine.style.left = value + "%";
  }
}
define("comparison-slider", ComparisonSlider);
})();
