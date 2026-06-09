(() => {
const runtime = window.gemaSecondaryRuntime || {};
const defaultDirection = runtime.defaultDirection || (document.body && document.body.dataset.rtl === "true" ? "rtl" : "ltr");
const isRtl = typeof runtime.isRtl === "boolean" ? runtime.isRtl : defaultDirection === "rtl";
const define = (tag, elementClass) => {
  if (!customElements.get(tag)) customElements.define(tag, elementClass);
};
const tags = ["sticky-group-manager", "sticky-announcement"];
if (tags.length && tags.every((tag) => customElements.get(tag))) return;

class StickyGroupManager extends HTMLElement {
  constructor() {
    super();
  }

  connectedCallback() {
    this.stickyElements = [];
    this.collectStickyElements();
    if (this.stickyElements.length === 0) return;

    this.currentScrollTop = 0;
    this.preventReveal = false;
    this.groupBoundsBottom = 0;
    this.updateHeightsAndOffsets();

    this.mediaQuery = window.matchMedia("(max-width: 990px)");
    this.onMediaQueryChange = this.updateHeightsAndOffsets.bind(this);
    this.mediaQuery.addEventListener("change", this.onMediaQueryChange);

    this.resizeObserver = new ResizeObserver(() => {
      this.updateHeightsAndOffsets();
    });
    this.stickyElements.forEach((stickyElement) => {
      if (stickyElement.contentElement) {
        this.resizeObserver.observe(stickyElement.contentElement);
      }
    });

    this.createObserver();
    this.onScrollHandler = this.onScroll.bind(this);
    window.addEventListener("scroll", this.onScrollHandler, false);
    this.hideOnScrollUp = () => {
      this.preventReveal = true;
    };
    this.addEventListener("preventHeaderReveal", this.hideOnScrollUp);
  }

  collectStickyElements() {
    const stickyHeaders = this.querySelectorAll("sticky-header");
    const stickyAnnouncements = this.querySelectorAll("sticky-announcement");
    const stickyNodes = [...stickyAnnouncements, ...stickyHeaders];

    stickyNodes.sort((firstNode, secondNode) => {
      const position = firstNode.compareDocumentPosition(secondNode);
      return position & Node.DOCUMENT_POSITION_FOLLOWING
        ? -1
        : position & Node.DOCUMENT_POSITION_PRECEDING
          ? 1
          : 0;
    });

    stickyNodes.forEach((element, index) => {
      const stickyType = element.dataset.stickyType || "none";
      if (stickyType === "none") return;

      const isAlwaysSticky = stickyType === "always" || stickyType === "reduce-logo-size";
      const isHeader = element.tagName.toLowerCase() === "sticky-header";
      const contentElement = isHeader
        ? element.closest(".section-header") || element.parentElement
        : element.closest(".shopify-section") || element.parentElement;

      this.stickyElements.push({
        element,
        contentElement,
        type: stickyType,
        index,
        height: 0,
        isHidden: false,
        isAlwaysSticky,
        isHeader,
      });

      element.dataset.managedByGroup = "true";
      if (isAlwaysSticky && contentElement) {
        contentElement.classList.add("shopify-section-header-sticky");
      }
    });
  }

  updateHeightsAndOffsets() {
    let offset = 0;

    this.stickyElements.forEach((stickyElement) => {
      if (stickyElement.contentElement) {
        stickyElement.height = stickyElement.contentElement.getBoundingClientRect().height;
        const roundedHeight = Math.ceil(stickyElement.height);

        if (stickyElement.isHeader) {
          stickyElement.contentElement.style.setProperty("--header-height", `${roundedHeight}px`);
        } else {
          stickyElement.contentElement.style.setProperty("--announcement-bar-height", `${roundedHeight}px`);
        }
      }

      const roundedOffset = Math.floor(offset);
      stickyElement.element.style.setProperty("--sticky-offset", `${roundedOffset}px`);
      if (stickyElement.contentElement) {
        stickyElement.contentElement.style.setProperty("--sticky-offset", `${roundedOffset}px`);
      }
      if (!stickyElement.isHidden) {
        offset += stickyElement.height;
      }
    });

    document.documentElement.style.setProperty("--sticky-group-height", `${Math.floor(offset)}px`);

    const headerElement = this.stickyElements.find((stickyElement) => stickyElement.isHeader);
    if (headerElement) {
      document.documentElement.style.setProperty("--header-height", `${Math.ceil(headerElement.height)}px`);
    }
  }

  createObserver() {
    this.groupObserver = new IntersectionObserver((entries) => {
      this.groupBoundsBottom = entries[0].boundingClientRect.bottom;
    });
    this.groupObserver.observe(this);
  }

  onScroll() {
    const scrollTop = window.scrollY || document.documentElement.scrollTop;
    const isScrollingDown = scrollTop > this.currentScrollTop;
    const isScrollingUp = scrollTop < this.currentScrollTop;
    const groupBounds = this.getBoundingClientRect();
    const isPastGroup = scrollTop > groupBounds.height;
    const isAtTop = scrollTop <= 0;
    const hasOpenPredictiveSearch = this.stickyElements.some((stickyElement) => {
      if (!stickyElement.isHeader) return false;

      const predictiveSearch = stickyElement.element.querySelector("predictive-search");
      return predictiveSearch && predictiveSearch.isOpen;
    });

    if (hasOpenPredictiveSearch) {
      this.currentScrollTop = scrollTop;
      return;
    }

    this.stickyElements.forEach((stickyElement) => {
      if (isAtTop) {
        this.resetElement(stickyElement);
      } else if (isPastGroup) {
        stickyElement.contentElement?.classList.add("scrolled-past-header");

        if (isScrollingDown) {
          if (this.preventHide) return;
          requestAnimationFrame(() => this.hideElement(stickyElement));
        } else if (isScrollingUp) {
          if (this.preventReveal) {
            clearTimeout(this.isScrolling);
            this.isScrolling = setTimeout(() => {
              this.preventReveal = false;
            }, 66);
            requestAnimationFrame(() => this.hideElement(stickyElement));
          } else {
            requestAnimationFrame(() => this.revealElement(stickyElement));
          }
        }
      } else if (stickyElement.isAlwaysSticky) {
        stickyElement.contentElement?.classList.add("scrolled-past-header");
        this.revealElement(stickyElement);
      }
    });

    this.currentScrollTop = scrollTop;
  }

  hideElement(stickyElement) {
    if (stickyElement.isAlwaysSticky || !stickyElement.contentElement) return;

    stickyElement.isHidden = true;
    stickyElement.contentElement.classList.add("shopify-section-header-hidden", "shopify-section-header-sticky");
    this.updateVisibleOffsets();
    stickyElement.element.dispatchEvent(new CustomEvent("stickyHide", { bubbles: true }));
  }

  revealElement(stickyElement) {
    if (!stickyElement.contentElement) return;

    stickyElement.isHidden = false;
    stickyElement.contentElement.classList.add("shopify-section-header-sticky", "animate");
    stickyElement.contentElement.classList.remove("shopify-section-header-hidden");
    this.updateVisibleOffsets();
    stickyElement.element.dispatchEvent(new CustomEvent("stickyReveal", { bubbles: true }));
  }

  resetElement(stickyElement) {
    if (!stickyElement.contentElement) return;

    stickyElement.contentElement.classList.remove("scrolled-past-header");
    if (stickyElement.isAlwaysSticky) {
      stickyElement.element.dispatchEvent(new CustomEvent("stickyReset", { bubbles: true }));
      return;
    }

    stickyElement.isHidden = false;
    stickyElement.contentElement.classList.remove("shopify-section-header-hidden", "shopify-section-header-sticky", "animate");
    this.updateVisibleOffsets();
    stickyElement.element.dispatchEvent(new CustomEvent("stickyReset", { bubbles: true }));
  }

  updateVisibleOffsets() {
    let offset = 0;

    this.stickyElements.forEach((stickyElement) => {
      const roundedOffset = Math.floor(offset);
      stickyElement.element.style.setProperty("--sticky-offset", `${roundedOffset}px`);
      if (stickyElement.contentElement) {
        stickyElement.contentElement.style.setProperty("--sticky-offset", `${roundedOffset}px`);
      }
      if (!stickyElement.isHidden) {
        offset += stickyElement.height;
      }
    });

    document.documentElement.style.setProperty("--sticky-group-height", `${Math.floor(offset)}px`);
  }

  disconnectedCallback() {
    window.removeEventListener("scroll", this.onScrollHandler);
    this.mediaQuery?.removeEventListener("change", this.onMediaQueryChange);
    this.removeEventListener("preventHeaderReveal", this.hideOnScrollUp);
    this.resizeObserver?.disconnect();
    this.groupObserver?.disconnect();
  }
}
define("sticky-group-manager", StickyGroupManager);
class StickyAnnouncement extends HTMLElement {
  constructor() {
    super();
  }

  connectedCallback() {
    this.announcementBar = this.querySelector(".announcement-bar");
    if (this.dataset.managedByGroup !== "true") {
      this.initIndependentSticky();
    }

    this.addEventListener("stickyHide", this.onHide.bind(this));
    this.addEventListener("stickyReveal", this.onReveal.bind(this));
    this.addEventListener("stickyReset", this.onReset.bind(this));
  }

  initIndependentSticky() {
    const stickyType = this.dataset.stickyType;
    if (stickyType === "always") {
      this.announcementBar?.classList.add("shopify-section-header-sticky");
    }
  }

  onHide() {}

  onReveal() {}

  onReset() {}
}
define("sticky-announcement", StickyAnnouncement);
})();
