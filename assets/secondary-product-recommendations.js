(() => {
const runtime = window.gemaSecondaryRuntime || {};
const defaultDirection = runtime.defaultDirection || (document.body && document.body.dataset.rtl === "true" ? "rtl" : "ltr");
const isRtl = typeof runtime.isRtl === "boolean" ? runtime.isRtl : defaultDirection === "rtl";
const define = (tag, elementClass) => {
  if (!customElements.get(tag)) customElements.define(tag, elementClass);
};
const tags = ["product-recommendations"];
if (tags.length && tags.every((tag) => customElements.get(tag))) return;

class ProductRecommendations extends HTMLElement {
  constructor() {
    super();
  }

  connectedCallback() {
    const onIntersection = (entries, observer) => {
      if (entries[0].isIntersecting) {
        observer.unobserve(this);
        if (this.dataset.loaded !== "true") {
          this.loadProducts();
        }
      }
    };

    new IntersectionObserver(onIntersection.bind(this), { rootMargin: "0px 0px 400px 0px" }).observe(this);
  }

  loadProducts() {
    if (this.dataset.loaded === "true") return;

    fetch(this.dataset.url)
      .then((response) => response.text())
      .then((responseText) => {
        const parsed = document.createElement("div");
        parsed.innerHTML = responseText;

        const recommendations = parsed.querySelector("product-recommendations");
        let recommendationsHtml = "";

        if (recommendations && recommendations.innerHTML.trim().length) {
          recommendationsHtml = recommendations.innerHTML;

          if (
            this.dataset.isUpsellBlock === "true" &&
            !recommendationsHtml.includes("-upsell") &&
            !recommendationsHtml.includes("data-selected")
          ) {
            recommendationsHtml = "";
          }
        }

        if (recommendationsHtml.trim().length) {
          this.innerHTML = recommendationsHtml;

          if (this.dataset.isUpsellBlock === "true") {
            if (recommendations.classList.contains("upsells-container--stacked-columns")) {
              this.classList.add("upsells-container--stacked-columns");
            }
            if (recommendations.classList.contains("side-margins-negative")) {
              this.classList.add("side-margins-negative");
            }

            this.dataset.count = recommendations.dataset.count;
            getComputedStyle(recommendations);
            getComputedStyle(recommendations).getPropertyValue("--item-count");
            this.style.setProperty("--item-count", recommendations.dataset.count);
          }
        }

        if (!this.querySelector("slideshow-component") && this.classList.contains("complementary-products")) {
          this.remove();
        }

        if (parsed.querySelector(".grid__item")) {
          this.classList.add("product-recommendations--loaded");
        }

        this.dataset.loaded = "true";
      })
      .catch((error) => {
        console.error(error);
      });
  }
}
define("product-recommendations", ProductRecommendations);
})();
