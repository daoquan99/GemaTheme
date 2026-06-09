(() => {
const runtime = window.gemaSecondaryRuntime || {};
const defaultDirection = runtime.defaultDirection || (document.body && document.body.dataset.rtl === "true" ? "rtl" : "ltr");
const isRtl = typeof runtime.isRtl === "boolean" ? runtime.isRtl : defaultDirection === "rtl";
const define = (tag, elementClass) => {
  if (!customElements.get(tag)) customElements.define(tag, elementClass);
};
const tags = ["content-tabs"];
if (tags.length && tags.every((tag) => customElements.get(tag))) return;

class ContentTabs extends HTMLElement {
  constructor() {
    super();
    this.activeButtonClass = this.dataset.productTabs == "true" ? "active" : "content-tab-button--active";
    this.buttons = this.querySelectorAll(".content-tab-button-js");
    this.tabs = this.querySelectorAll(".content-tab");
    this.tabsContainer = this.querySelector(".content-tabs__tabs-js");
    this.activeButton = this.querySelector(`.${this.activeButtonClass}`);
    this.activeTab = this.querySelector(".content-tab--active");
    this.isMovingAnimation = this.dataset.animation === "moving";

    if (this.isMovingAnimation) {
      this.activeBg = this.querySelector(".content-tab-buttom__active-bg");
      this.handleActiveBg();
      this.activeBg.style.transitionDuration = "0.4s";
    }

    this.setHeight();
    this.buttons.forEach((button) => {
      button.addEventListener("click", this.handleClick.bind(this));
    });
    window.addEventListener("resize", () => {
      this.setHeight();
      if (this.isMovingAnimation) {
        this.handleActiveBg();
      }
    });
  }

  handleClick(event) {
    this.activeButton = event.currentTarget;
    this.buttons.forEach((button) => {
      button.classList.remove(this.activeButtonClass);
    });
    this.activeButton.classList.add(this.activeButtonClass);

    this.tabs.forEach((tab) => {
      tab.classList.remove("content-tab--active");
      if (tab.dataset.index === this.activeButton.dataset.index) {
        this.activeTab = tab;
      }
    });

    this.activeTab.classList.add("content-tab--active");
    this.setHeight();
    if (this.isMovingAnimation) {
      this.handleActiveBg();
    }
  }

  setHeight() {
    if (this.activeTab) {
      this.tabsContainer.style.height = this.activeTab.clientHeight + "px";
    }
  }

  handleActiveBg() {
    this.activeBg.style.width = this.activeButton.getBoundingClientRect().width + "px";
    this.activeBg.style.height = this.activeButton.getBoundingClientRect().height + "px";
    this.activeBg.style.top = this.activeButton.offsetTop + "px";
    this.activeBg.style.left = this.activeButton.offsetLeft + "px";
  }
}
define("content-tabs", ContentTabs);
})();
