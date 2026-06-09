(() => {
const runtime = window.gemaSecondaryRuntime || {};
const defaultDirection = runtime.defaultDirection || (document.body && document.body.dataset.rtl === "true" ? "rtl" : "ltr");
const isRtl = typeof runtime.isRtl === "boolean" ? runtime.isRtl : defaultDirection === "rtl";
const define = (tag, elementClass) => {
  if (!customElements.get(tag)) customElements.define(tag, elementClass);
};
const tags = ["guma-timeline", "timeline-slider"];
if (tags.length && tags.every((tag) => customElements.get(tag))) return;

class GumaTimeline extends HTMLElement {
  connectedCallback() {
    this.direction = this.dataset.direction || "vertical";
    this.styleVertical = this.dataset.styleVertical || "classic";
    this.styleHorizontal = this.dataset.styleHorizontal || "classic";
    this.animateVertical = this.dataset.animateVertical === "true";
    this.animateHorizontal = this.dataset.animateHorizontal === "true";
    this.pointAnimMs = 1000 * Math.max(0, parseFloat(this.dataset.pointAnimationDuration || "0"));
    this.lineAnimMs = 1000 * Math.max(0, parseFloat(this.dataset.lineAnimationDuration || "0"));
    this.stepDelayMs = this.pointAnimMs + this.lineAnimMs;
    this.timelineRoot = this.querySelector(".timeline") || this;
    this.itemsContainer = this.querySelector(".timeline__items");
    this.items = Array.from(this.querySelectorAll(".timeline__item"));
    this.activeContentOutlet = this.querySelector("[data-active-outlet]");
    this.sliderComponent = this.querySelector("timeline-slider");

    if (!this.itemsContainer || this.items.length === 0) return;

    this.items.forEach((item, index) => {
      item.dataset.index = String(index);
    });
    this.activeIndex = 0;
    this.dataset.mode = this.direction === "vertical" ? this.styleVertical : this.styleHorizontal;
    this._suppressScroll = false;
    this._restoreTimer = null;
    this.activeTransitionMs = 1000 * Math.max(0, parseFloat(this.dataset.activeTransitionDuration || "0.25"));
    this._activeContentTimer = null;

    if (this.direction === "vertical") {
      this.alignMarkersToHeaders();
      this.onAlignMarkersResize = debounce(() => {
        this.alignMarkersToHeaders();
      }, 200);
      window.addEventListener("resize", this.onAlignMarkersResize);
      this.initVertical();
    } else if (this.direction === "horizontal") {
      this.initHorizontal();
    }
  }

  initVertical() {
    switch (this.styleVertical) {
      case "classic":
        this.initClassicMode(this.animateVertical);
        break;
      case "scroll_activated":
        this.initVerticalScrollActivated();
        break;
      case "accordion":
        this.initVerticalAccordion();
        break;
    }
  }

  initHorizontal() {
    switch (this.styleHorizontal) {
      case "classic":
        this.initClassicMode(this.animateHorizontal);
        break;
      case "slider_click":
        this.initHorizontalSliderClick();
        break;
    }
  }

  setActiveUpTo(index) {
    this.items.forEach((item, itemIndex) => {
      if (itemIndex <= index) {
        item.classList.add("is-active");
      } else {
        item.classList.remove("is-active");
      }
    });
    this.activeIndex = index;
  }

  setOnlyOpen(index) {
    this.items.forEach((item, itemIndex) => {
      item.classList.toggle("is-open", itemIndex === index);
    });
  }

  updateActiveContentFrom(index) {
    if (!this.activeContentOutlet) return;

    const outlet = this.activeContentOutlet;
    const item = this.items[index];
    if (!item) return;

    const activeContent = item.querySelector(".timeline-item__active");
    if (!activeContent) return;

    const nextHtml = activeContent.innerHTML;
    let inner = outlet.querySelector(".timeline-active-content__inner");
    if (!inner) {
      inner = document.createElement("div");
      inner.className = "timeline-active-content__inner";
      inner.innerHTML = outlet.innerHTML;
      outlet.innerHTML = "";
      outlet.appendChild(inner);
    }

    const startHeight = outlet.offsetHeight;
    outlet.style.height = `${startHeight}px`;
    const originalTransition = outlet.style.transition;

    outlet.style.transition = "none";
    outlet.style.opacity = "0";
    void outlet.offsetHeight;

    inner.innerHTML = nextHtml;
    outlet.style.height = "auto";
    const endHeight = outlet.offsetHeight;

    outlet.style.height = `${startHeight}px`;
    void outlet.offsetHeight;
    outlet.style.transition = originalTransition || "";

    requestAnimationFrame(() => {
      outlet.style.height = `${endHeight}px`;
      outlet.style.opacity = "1";
    });

    const onTransitionEnd = (event) => {
      if (event.propertyName === "height") {
        outlet.style.height = "";
        outlet.removeEventListener("transitionend", onTransitionEnd);
      }
    };
    outlet.addEventListener("transitionend", onTransitionEnd);
  }

  whenSectionEntersViewport(callback) {
    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) {
            observer.disconnect();
            callback();
            break;
          }
        }
      },
      { root: null, threshold: 0.15 },
    );
    observer.observe(this);
  }

  computeIndexClosestToViewportCenter() {
    const viewportCenter = window.innerHeight / 2;
    let closestIndex = 0;
    let closestDistance = Infinity;

    for (let index = 0; index < this.items.length; index++) {
      const itemBounds = this.items[index].getBoundingClientRect();
      const itemCenter = itemBounds.top + itemBounds.height / 2;
      const distance = Math.abs(itemCenter - viewportCenter);
      if (distance < closestDistance) {
        closestDistance = distance;
        closestIndex = index;
      }
    }

    return closestIndex;
  }

  attachScrollListener(callback) {
    let ticking = false;
    const onScroll = () => {
      if (ticking) return;

      ticking = true;
      requestAnimationFrame(() => {
        callback();
        ticking = false;
      });
    };
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }

  computeCompressionFactor(nextIndex, previousIndex) {
    const distance = Math.abs(Number(nextIndex) - Number(previousIndex));
    return Math.max(1, distance);
  }

  withCompressedDurationsToFinishTogether(nextIndex, previousIndex, callback) {
    const compressionFactor = this.computeCompressionFactor(nextIndex, previousIndex);
    if (this._restoreTimer) {
      clearTimeout(this._restoreTimer);
      this._restoreTimer = null;
    }

    if (!this.timelineRoot || compressionFactor <= 1) {
      callback?.();
      return 0;
    }

    const pointDuration = this.pointAnimMs / compressionFactor / 1000;
    const lineDuration = this.lineAnimMs / compressionFactor / 1000;
    const originalPointDuration = this.timelineRoot.style.getPropertyValue("--point-animation-duration");
    const originalLineDuration = this.timelineRoot.style.getPropertyValue("--line-animation-duration");

    this.timelineRoot.style.setProperty("--point-animation-duration", `${pointDuration}s`);
    this.timelineRoot.style.setProperty("--line-animation-duration", `${lineDuration}s`);
    callback?.();

    const restoreDelay = this.pointAnimMs + this.lineAnimMs;
    this._restoreTimer = window.setTimeout(() => {
      if (originalPointDuration) {
        this.timelineRoot.style.setProperty("--point-animation-duration", originalPointDuration.trim());
      } else {
        this.timelineRoot.style.removeProperty("--point-animation-duration");
      }

      if (originalLineDuration) {
        this.timelineRoot.style.setProperty("--line-animation-duration", originalLineDuration.trim());
      } else {
        this.timelineRoot.style.removeProperty("--line-animation-duration");
      }

      this._restoreTimer = null;
    }, restoreDelay);

    return restoreDelay;
  }

  smoothScrollItemToViewportCenter(index) {
    const item = this.items[index];
    if (!item) return 0;

    const itemBounds = item.getBoundingClientRect();
    const itemCenter = itemBounds.top + itemBounds.height / 2;
    const viewportCenter = window.innerHeight / 2;
    const scrollDelta = itemCenter - viewportCenter;

    if (Math.abs(scrollDelta) < 2) return 0;

    const targetScrollTop = window.scrollY + scrollDelta;
    window.scrollTo({ top: targetScrollTop, behavior: "smooth" });
    return Math.min(900, Math.max(200, Math.abs(scrollDelta) / 1.2));
  }

  activateItem(index, options = {}) {
    const { scrollIntoView = false } = options;

    if (scrollIntoView) {
      this._suppressScroll = true;
    }

    const previousIndex = this.activeIndex ?? 0;
    const animationDuration = this.withCompressedDurationsToFinishTogether(index, previousIndex, () => {
      this.setOnlyOpen(index);
      this.setActiveUpTo(index);
      this.updateActiveContentFrom(index);
    });

    let scrollDuration = 0;
    if (scrollIntoView) {
      scrollDuration = this.smoothScrollItemToViewportCenter(index);
      const suppressTimeout = Math.max(animationDuration, scrollDuration) + 50;
      window.setTimeout(() => {
        this._suppressScroll = false;
      }, suppressTimeout);
    }
  }

  attachItemClickActivation(scrollIntoView) {
    this.items.forEach((item, index) => {
      item.addEventListener("click", (event) => {
        if (event.target.closest("a, input, select, textarea, [data-stop-activation]")) return;

        this.activateItem(index, { scrollIntoView });
        if (this.sliderComponent) {
          this.sliderComponent.setCurrentIndexFromTimeline(index);
        }
      });
    });
  }

  initClassicMode(shouldAnimate) {
    if (!shouldAnimate) return;

    this.whenSectionEntersViewport(() => {
      this.items.forEach((item, index) => {
        setTimeout(() => item.classList.add("is-active"), this.stepDelayMs * index);
      });
    });
  }

  initVerticalScrollActivated() {
    this.whenSectionEntersViewport(() => {
      this.setActiveUpTo(0);
      this.setOnlyOpen(0);
      this.updateActiveContentFrom(0);

      const updateFromScroll = () => {
        if (this._suppressScroll) return;

        const closestIndex = this.computeIndexClosestToViewportCenter();
        if (closestIndex !== this.activeIndex) {
          this.setActiveUpTo(closestIndex);
          this.setOnlyOpen(closestIndex);
          this.updateActiveContentFrom(closestIndex);
        }
      };

      updateFromScroll();
      this.detachScroll = this.attachScrollListener(updateFromScroll);
      this.attachItemClickActivation(true);
    });
  }

  initVerticalAccordion() {
    this.setActiveUpTo(0);
    this.setOnlyOpen(0);
    this.updateActiveContentFrom(0);

    this.items.forEach((item, index) => {
      const header = item.querySelector(".timeline-item__header");
      if (!header) return;

      header.addEventListener("click", () => {
        if (header.getAttribute("aria-disabled") !== "true") {
          this.activateItem(index, { scrollIntoView: false });
        }
      });
    });
  }

  initHorizontalSliderClick() {
    this.setActiveUpTo(0);
    this.setOnlyOpen(0);
    this.updateActiveContentFrom(0);
    this.attachItemClickActivation(false);

    if (this.sliderComponent) {
      this.sliderComponent.addEventListener("slideChanged", (event) => {
        const detail = event.detail || {};
        const currentPage = Number(detail.currentPage);
        if (!currentPage || Number.isNaN(currentPage)) return;

        const itemIndex = currentPage - 1;
        if (itemIndex >= 0 && itemIndex < this.items.length) {
          this.activateItem(itemIndex, { scrollIntoView: false });
        }
      });
    }
  }

  onHorizontalSliderIndexChange(index) {
    this.activateItem(index, { scrollIntoView: false });
  }

  alignMarkersToHeaders() {
    if (!this.items?.length) return;

    for (let index = 0; index < this.items.length; index++) {
      const point = this.items[index].querySelector(".timeline__point");
      const line = this.items[index].querySelector(".timeline__line");
      if (point) {
        point.style.marginTop = "";
      }
      if (line) {
        line.style.marginBottom = "";
      }
    }

    for (let index = this.items.length - 1; index >= 0; index--) {
      const item = this.items[index];
      const header = item.querySelector(".timeline-item__header");
      const point = item.querySelector(".timeline__point");
      if (!header || !point) continue;

      const headerHeight = header.offsetHeight || 0;
      const pointHeight = point.offsetHeight || 0;
      const pointOffset = Math.max(0, Math.round((headerHeight - pointHeight) / 2));

      if (pointOffset > 0) {
        point.style.marginTop = `${pointOffset}px`;
      }

      if (index - 1 >= 0) {
        const previousLine = this.items[index - 1].querySelector(".timeline__line");
        if (previousLine) {
          previousLine.style.marginBottom =
            pointOffset > 0
              ? `calc((var(--items-spacing-vertical) - var(--line-point-spacing)) * -1 - ${pointOffset}px)`
              : "";
        }
      }
    }
  }

  centerHorizontalItem(index) {
    if (!this.itemsContainer) return;

    const item = this.items[index];
    if (!item) return;

    const container = this.itemsContainer;
    const containerBounds = container.getBoundingClientRect();
    const itemBounds = item.getBoundingClientRect();
    const containerWidth = containerBounds.width;
    const maxScrollLeft = container.scrollWidth - containerWidth;
    const itemCenter = itemBounds.left - containerBounds.left + container.scrollLeft + itemBounds.width / 2;
    let targetScrollLeft = itemCenter - containerWidth / 2;

    targetScrollLeft = Math.max(0, Math.min(targetScrollLeft, maxScrollLeft));
    container.scrollTo({ left: targetScrollLeft, behavior: "smooth" });
  }

  disconnectedCallback() {
    if (typeof this.detachScroll == "function") {
      this.detachScroll();
    }
    if (this.onAlignMarkersResize) {
      window.removeEventListener("resize", this.onAlignMarkersResize);
    }
    if (this._restoreTimer) {
      clearTimeout(this._restoreTimer);
      this._restoreTimer = null;
    }
    if (this._activeContentTimer) {
      clearTimeout(this._activeContentTimer);
      this._activeContentTimer = null;
    }
  }
}
define("guma-timeline", GumaTimeline);
const SliderComponentBase = window.GemaSliderComponent || customElements.get("slider-component");
if (!SliderComponentBase) return;
class TimelineSlider extends SliderComponentBase {
  constructor() {
    super();
    this.timelineOwner = this.closest("guma-timeline") || null;
    this.currentIndex = 0;
  }

  get maxIndex() {
    return Math.max(0, this.sliderItemsToShow.length - 1);
  }

  clampIndex(index) {
    return Math.max(0, Math.min(index, this.maxIndex));
  }

  get isTimelineClickMode() {
    const timeline = this.timelineOwner;
    if (!timeline) return false;

    const styleHorizontal = timeline.styleHorizontal;
    const datasetStyleHorizontal = timeline.dataset.styleHorizontal;
    return (styleHorizontal || datasetStyleHorizontal) === "slider_click";
  }

  scrollToCenterIndex(index) {
    if (!this.slider || !this.sliderItemOffset) return;

    const slidesPerPage = this.slidesPerPage || 1;
    let firstVisibleIndex = index - Math.floor(slidesPerPage / 2);
    const maxFirstVisibleIndex = Math.max(0, this.sliderItemsToShow.length - slidesPerPage);

    if (firstVisibleIndex < 0) firstVisibleIndex = 0;
    if (firstVisibleIndex > maxFirstVisibleIndex) firstVisibleIndex = maxFirstVisibleIndex;

    const scrollPosition = firstVisibleIndex * this.sliderItemOffset;
    this.slider.scrollTo({ left: scrollPosition * this.scrollMultiplier, behavior: "smooth" });
  }

  updateHorizontalArrows() {
    if (!this.prevButton || !this.nextButton) return;

    if (this.currentIndex <= 0) {
      this.prevButton.setAttribute("disabled", "disabled");
    } else {
      this.prevButton.removeAttribute("disabled");
    }

    if (this.currentIndex >= this.maxIndex) {
      this.nextButton.setAttribute("disabled", "disabled");
    } else {
      this.nextButton.removeAttribute("disabled");
    }
  }

  goToIndex(index) {
    if (!this.isTimelineClickMode) return;

    const nextIndex = this.clampIndex(index);
    if (nextIndex === this.currentIndex) return;

    this.currentIndex = nextIndex;
    this.scrollToCenterIndex(this.currentIndex);
    this.updateHorizontalArrows();

    if (this.timelineOwner && typeof this.timelineOwner.onHorizontalSliderIndexChange == "function") {
      this.timelineOwner.onHorizontalSliderIndexChange(this.currentIndex);
    }
  }

  onButtonClick(event) {
    if (!this.isTimelineClickMode) {
      return SliderComponentBase.prototype.onButtonClick.call(this, event);
    }

    event.preventDefault();
    const step = event.currentTarget.name === "next" ? 1 : -1;
    this.goToIndex(this.currentIndex + step);
  }

  setCurrentIndexFromTimeline(index) {
    if (this.isTimelineClickMode) {
      this.goToIndex(index);
    }
  }

  update() {
    if (!this.isTimelineClickMode) {
      return SliderComponentBase.prototype.update.call(this);
    }

    this.updateHorizontalArrows();
  }
}
define("timeline-slider", TimelineSlider);
})();
