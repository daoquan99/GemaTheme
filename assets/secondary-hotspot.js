(() => {
const runtime = window.gemaSecondaryRuntime || {};
const defaultDirection = runtime.defaultDirection || (document.body && document.body.dataset.rtl === "true" ? "rtl" : "ltr");
const isRtl = typeof runtime.isRtl === "boolean" ? runtime.isRtl : defaultDirection === "rtl";
const define = (tag, elementClass) => {
  if (!customElements.get(tag)) customElements.define(tag, elementClass);
};
const tags = ["hotspot-button"];
if (tags.length && tags.every((tag) => customElements.get(tag))) return;

class HotspotButton extends HTMLElement {
  constructor() {
    super();
    this.button = this.querySelector(".hotspot-btn");
    this.content = this.querySelector(".hotspot__content");
    this.type = this.dataset.type;
    this.openEvent = this.dataset.openEvent;
    this.header = document.querySelector(".section-header");
    this.stickyHeader = document.querySelector("sticky-header");
    this.mobileOverlay = this.querySelector(".hotspot-overlay");

    this.button.addEventListener("click", this.toggleModal.bind(this));

    if (
      this.openEvent === "hover" &&
      window.matchMedia("(hover: hover)").matches &&
      window.matchMedia("(pointer: fine)").matches
    ) {
      this.button.addEventListener("mouseover", this.openModal.bind(this));
      this.button.addEventListener("mouseout", this.startCheckingMouseLeave.bind(this));
      this.content.addEventListener("mouseover", this.stopCheckingMouseLeave.bind(this));
      this.content.addEventListener("mouseout", this.startCheckingMouseLeave.bind(this));
    }

    if (this.mobileOverlay) {
      this.mobileOverlay.addEventListener("click", this.closeModal.bind(this));
    }
  }

  startCheckingMouseLeave() {
    this.checkingMouseLeave = true;
    setTimeout(() => {
      if (this.checkingMouseLeave) {
        this.closeModal();
      }
    }, 200);
  }

  stopCheckingMouseLeave() {
    this.checkingMouseLeave = false;
  }

  toggleModal() {
    if (this.dataset.open != "true") {
      this.openModal();
    }
  }

  openModal() {
    let headerHeight = this.header.clientHeight;
    if (this.header.classList.contains("shopify-section-header-hidden") || !this.stickyHeader) {
      headerHeight = 0;
    }

    if (this.content.getBoundingClientRect().top - headerHeight < 0) {
      this.dataset.direction = "bottom";
    }
    this.dataset.open = "true";
  }

  closeModal() {
    this.dataset.open = "false";
    setTimeout(() => {
      this.dataset.direction = "";
    }, 100);
  }

  connectedCallback() {
    registerHotspotButton(this);
  }

  disconnectedCallback() {
    unregisterHotspotButton(this);
  }
}
define("hotspot-button", HotspotButton);
})();
