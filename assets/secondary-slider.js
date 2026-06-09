(() => {
const runtime = window.gemaSecondaryRuntime || {};
const defaultDirection = runtime.defaultDirection || (document.body && document.body.dataset.rtl === "true" ? "rtl" : "ltr");
const isRtl = typeof runtime.isRtl === "boolean" ? runtime.isRtl : defaultDirection === "rtl";
const define = (tag, elementClass) => {
  if (!customElements.get(tag)) customElements.define(tag, elementClass);
};
const tags = ["slider-component"];
if (tags.length && tags.every((tag) => customElements.get(tag))) return;

class SliderComponent extends HTMLElement {
  constructor() {
    super();
    this.slider = this.querySelector('[id^="Slider-"]');
    this.sliderItems = this.querySelectorAll('[id^="Slide-"]');
    this.enableSliderLooping = false;
    this.currentPageElement = this.querySelector(".slider-counter--current");
    this.pageTotalElement = this.querySelector(".slider-counter--total");
    this.prevButton = this.querySelector('button[name="previous"]');
    this.nextButton = this.querySelector('button[name="next"]');
    this.hasDots = false;
    this.scrollMultiplier = isRtl ? -1 : 1;
    this.verticalDesktop = this.dataset.desktopVertical === "true";
    this.verticalMobile = this.dataset.mobileVertical === "true";
    this.vertical = false;

    if (!this.slider || !this.nextButton) return;

    this.slider.addEventListener("scroll", this.update.bind(this));
    this.prevButton.addEventListener("click", this.onButtonClick.bind(this));
    this.nextButton.addEventListener("click", this.onButtonClick.bind(this));

    this.sliderControlWrapper = this.querySelector(".slider-buttons");
    if (this.sliderControlWrapper && this.sliderControlWrapper.querySelector(".slider-counter__link")) {
      this.internalVideos = this.querySelectorAll("internal-video");
      this.pauseVideos = this.dataset.pauseVideos === "true" && this.internalVideos.length > 0;
      this.sliderFirstItemNode = this.slider.querySelector(".slider__slide");
      this.sliderControlLinksArray = Array.from(this.sliderControlWrapper.querySelectorAll(".slider-counter__link"));
      this.sliderControlLinksArray.forEach((controlLink) => {
        controlLink.addEventListener("click", this.linkToSlide.bind(this));
      });
      this.hasDots = true;
    }

    this.initPages();

    const resizeObserver = new ResizeObserver(() => this.initPages());
    resizeObserver.observe(this.slider);
  }

  linkToSlide(event) {
    event.preventDefault();

    const targetIndex = this.sliderControlLinksArray.indexOf(event.currentTarget);
    let hiddenBeforeTarget = 0;

    for (let index = 0; index < targetIndex; index++) {
      if (this.sliderControlLinksArray[index].classList.contains("hidden")) {
        hiddenBeforeTarget++;
      }
    }

    const visibleIndex = targetIndex - hiddenBeforeTarget;
    const pagesToMove = visibleIndex + 1 - this.currentPage;
    const currentPosition = this.vertical ? this.slider.scrollTop : this.slider.scrollLeft * this.scrollMultiplier;
    const slideSize = this.vertical ? this.sliderFirstItemNode.clientHeight : this.sliderFirstItemNode.clientWidth;
    const nextPosition = currentPosition + slideSize * pagesToMove;

    this.vertical
      ? this.slider.scrollTo({ top: nextPosition, behavior: "smooth" })
      : this.slider.scrollTo({ left: nextPosition * this.scrollMultiplier, behavior: "smooth" });
  }

  initPages() {
    this.vertical = window.innerWidth < 750 ? this.verticalMobile : this.verticalDesktop;
    this.sliderItemsToShow = Array.from(this.sliderItems).filter((slide) => slide.clientWidth > 0);

    if (this.sliderItemsToShow.length < 2) return;

    if (this.vertical) {
      const firstSlideOffset = this.sliderItemsToShow[0].offsetTop;
      this.sliderItemOffset = this.sliderItemsToShow[1].offsetTop - firstSlideOffset;
      this.slidesPerPage = Math.floor((this.slider.clientHeight - firstSlideOffset) / this.sliderItemOffset);
      this.totalPages = this.sliderItemsToShow.length - this.slidesPerPage + 1;
    } else {
      const firstSlideOffset = this.sliderItemsToShow[0].offsetLeft * this.scrollMultiplier;
      this.sliderItemOffset = this.sliderItemsToShow[1].offsetLeft * this.scrollMultiplier - firstSlideOffset;
      this.slidesPerPage = Math.floor((this.slider.clientWidth - firstSlideOffset) / this.sliderItemOffset);
      this.totalPages = this.sliderItemsToShow.length - this.slidesPerPage + 1;
    }

    this.update();
  }

  resetPages() {
    this.sliderItems = this.querySelectorAll('[id^="Slide-"]');
    this.initPages();
  }

  update() {
    if (!this.slider || !this.nextButton) return;

    const previousPage = this.currentPage;
    this.currentPage = this.vertical
      ? Math.round(this.slider.scrollTop / this.sliderItemOffset) + 1
      : Math.round((this.slider.scrollLeft * this.scrollMultiplier) / this.sliderItemOffset) + 1;

    if (this.currentPageElement && this.pageTotalElement) {
      this.currentPageElement.textContent = this.currentPage;
      this.pageTotalElement.textContent = this.totalPages;
    }

    if (this.currentPage != previousPage) {
      this.dispatchEvent(
        new CustomEvent("slideChanged", {
          detail: {
            currentPage: this.currentPage,
            currentElement: this.sliderItemsToShow[this.currentPage - 1],
          },
        }),
      );
    }

    if (this.hasDots) {
      let visibleDotIndex = 0;
      const activeDotIndex = this.currentPage - 1;

      this.sliderControlLinksArray.forEach((controlLink) => {
        controlLink.classList.remove("slider-counter__link--active");
        controlLink.removeAttribute("aria-current");

        if (!controlLink.classList.contains("hidden")) {
          if (visibleDotIndex === activeDotIndex) {
            controlLink.classList.add("slider-counter__link--active");
            controlLink.setAttribute("aria-current", "true");
          }
          visibleDotIndex++;
        }
      });
    }

    const currentSlide = this.sliderItems[this.currentPage - 1];
    if (this.pauseVideos && currentSlide) {
      this.internalVideos.forEach((videoContainer) => {
        if (currentSlide.id == videoContainer.closest('[id^="Slide-"]').id) return;

        const video = videoContainer.querySelector("video");
        if (videoContainer.dataset.autoplay === "true") {
          video.muted = true;
          videoContainer.classList.add("internal-video--muted");
        } else {
          video.pause();
          videoContainer.classList.remove("internal-video--playing");
        }
      });
    }

    if (this.enableSliderLooping) return;

    if (this.vertical) {
      if (this.slider.scrollTop === 0) {
        this.prevButton.setAttribute("disabled", "disabled");
      } else {
        this.prevButton.removeAttribute("disabled");
      }

      if (this.isSlideVisible(this.sliderItemsToShow[this.sliderItemsToShow.length - 1], true)) {
        this.nextButton.setAttribute("disabled", "disabled");
      } else {
        this.nextButton.removeAttribute("disabled");
      }
      return;
    }

    if (this.isSlideVisible(this.sliderItemsToShow[0]) && this.slider.scrollLeft === 0) {
      this.prevButton.setAttribute("disabled", "disabled");
    } else {
      this.prevButton.removeAttribute("disabled");
    }

    if (this.isSlideVisible(this.sliderItemsToShow[this.sliderItemsToShow.length - 1], true)) {
      this.nextButton.setAttribute("disabled", "disabled");
    } else {
      this.nextButton.removeAttribute("disabled");
    }
  }

  isSlideVisible(slide, isLastSlide = false, offset = 0, requireStartVisible = false) {
    const visibleOverflow = isLastSlide ? 10 : 0;

    if (this.vertical) {
      const slideEnd = slide.offsetTop + slide.clientHeight;
      const slideStart = slide.offsetTop;
      const viewportStart = this.slider.scrollTop - visibleOverflow + offset;
      const viewportEnd = this.slider.scrollTop + this.slider.clientHeight + visibleOverflow - offset;

      return slideEnd <= viewportEnd && (!requireStartVisible || slideStart >= viewportStart);
    }

    const slideEnd = slide.offsetLeft * this.scrollMultiplier + slide.clientWidth;
    const slideStart = slide.offsetLeft * this.scrollMultiplier;
    const viewportStart = this.slider.scrollLeft * this.scrollMultiplier - visibleOverflow + offset;
    const viewportEnd = this.slider.scrollLeft * this.scrollMultiplier + this.slider.clientWidth + visibleOverflow - offset;

    return slideEnd <= viewportEnd && (!requireStartVisible || slideStart >= viewportStart);
  }

  onButtonClick(event) {
    event.preventDefault();
    const step = event.currentTarget.dataset.step || 1;

    if (this.vertical) {
      const currentPosition = this.slider.scrollTop;
      const nextPosition =
        event.currentTarget.name === "next"
          ? currentPosition + step * this.sliderItemOffset
          : currentPosition - step * this.sliderItemOffset;

      this.slider.scrollTo({ top: nextPosition, behavior: "smooth" });
      return;
    }

    const currentPosition = this.slider.scrollLeft * this.scrollMultiplier;
    this.slideScrollPosition =
      event.currentTarget.name === "next"
        ? currentPosition + step * this.sliderItemOffset
        : currentPosition - step * this.sliderItemOffset;
    this.slider.scrollTo({ left: this.slideScrollPosition * this.scrollMultiplier, behavior: "smooth" });
  }
}
window.GemaSliderComponent = SliderComponent;
define("slider-component", SliderComponent);
})();
