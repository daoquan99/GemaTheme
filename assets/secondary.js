try {
  document.querySelector(":focus-visible");
} catch (error) {
  focusVisiblePolyfill();
}
const defaultDirection = document.currentScript && "true" === document.currentScript.dataset.isRtl ? "rtl" : "ltr",
  isRtl = "rtl" === defaultDirection;
function focusVisiblePolyfill() {
  const keyboardCodes = [
    "ARROWUP",
    "ARROWDOWN",
    "ARROWLEFT",
    "ARROWRIGHT",
    "TAB",
    "ENTER",
    "SPACE",
    "ESCAPE",
    "HOME",
    "END",
    "PAGEUP",
    "PAGEDOWN",
  ];
  let focusedElement = null;
  let isMouseInteraction = null;

  window.addEventListener("keydown", (event) => {
    if (keyboardCodes.includes(event.code.toUpperCase())) {
      isMouseInteraction = false;
    }
  });

  window.addEventListener("mousedown", () => {
    isMouseInteraction = true;
  });

  window.addEventListener(
    "focus",
    () => {
      if (focusedElement) {
        focusedElement.classList.remove("focused");
      }
      if (!isMouseInteraction) {
        focusedElement = document.activeElement;
        focusedElement.classList.add("focused");
      }
    },
    true,
  );
}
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
customElements.define("product-recommendations", ProductRecommendations);
class MenuDrawer extends HTMLElement {
  constructor() {
    super();
    this.mainDetailsToggle = this.querySelector("details");
    this.mainOpenBtn = this.mainDetailsToggle.querySelector("summary");
    this.stickyOpenBtn = this.querySelector(".drawer__sticky-open");
    this.addEventListener("keyup", this.onKeyUp.bind(this));
    this.addEventListener("focusout", this.onFocusOut.bind(this));
    this.bindEvents();
  }

  bindEvents() {
    this.querySelectorAll("summary").forEach((summary) => {
      summary.addEventListener("click", this.onSummaryClick.bind(this));
    });

    this.querySelectorAll(
      "button:not(.menu-drawer__close-menu-btn):not(.drawer__sticky-open):not(.localization-v2__button)",
    ).forEach((button) => {
      button.addEventListener("click", this.onCloseButtonClick.bind(this));
    });

    if (this.stickyOpenBtn) {
      if (this.stickyOpenBtn.dataset.display === "after_scrolling") {
        this.checkStickyBtnScroll();
        document.addEventListener("scroll", this.checkStickyBtnScroll.bind(this));
      }

      this.stickyOpenBtn.addEventListener("click", () => {
        this.mainDetailsToggle.setAttribute("open", "");
        this.openMenuDrawer(this.mainOpenBtn, true);
      });
    }
  }

  onKeyUp(event) {
    if (event.code.toUpperCase() !== "ESCAPE") return;

    const openDetails = event.target.closest("details[open]");
    if (!openDetails) return;

    if (openDetails === this.mainDetailsToggle) {
      this.closeMenuDrawer(event, this.mainDetailsToggle.querySelector("summary"));
    } else {
      this.closeSubmenu(openDetails);
    }
  }

  onSummaryClick(event) {
    const summary = event.currentTarget;
    const details = summary.parentNode;
    let submenu = summary.nextElementSibling;

    if (!submenu || submenu.classList.contains("hidden")) {
      submenu = details.nextElementSibling;
    }

    const parentMenu = details.closest(".has-submenu");
    const isOpen = details.hasAttribute("open");
    const prefersReducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");

    const lockSubmenuFocus = () => {
      const focusElement = details.querySelector("button") || submenu.querySelector("button") || submenu;
      trapFocus(submenu, focusElement);
      submenu.removeEventListener("transitionend", lockSubmenuFocus);
    };

    if (details === this.mainDetailsToggle) {
      if (isOpen) event.preventDefault();
      if (isOpen) {
        this.closeMenuDrawer(event, summary);
      } else {
        this.openMenuDrawer(summary);
      }

      if (window.matchMedia("(max-width: 990px)")) {
        document.documentElement.style.setProperty("--viewport-height", `${window.innerHeight}px`);
      }
      return;
    }

    setTimeout(() => {
      details.classList.add("menu-opening");
      summary.setAttribute("aria-expanded", true);
      if (parentMenu) {
        parentMenu.classList.add("submenu-open");
      }

      if (!prefersReducedMotion || prefersReducedMotion.matches) {
        lockSubmenuFocus();
      } else {
        submenu.addEventListener("transitionend", lockSubmenuFocus);
      }
    }, 100);
  }

  openMenuDrawer(summary, skipTrapFocus = false) {
    setTimeout(() => {
      this.mainDetailsToggle.classList.add("menu-opening");
    });
    summary.setAttribute("aria-expanded", true);
    if (!skipTrapFocus) {
      trapFocus(this.mainDetailsToggle, summary);
    }
    document.body.classList.add(`overflow-hidden-${this.dataset.breakpoint}`);
  }

  closeMenuDrawer(event, elementToFocus = false) {
    if (event === undefined) return;

    this.mainDetailsToggle.classList.remove("menu-opening");
    this.mainDetailsToggle.querySelectorAll("details").forEach((details) => {
      details.removeAttribute("open");
      details.classList.remove("menu-opening");
    });
    this.mainDetailsToggle.querySelectorAll(".submenu-open").forEach((submenu) => {
      submenu.classList.remove("submenu-open");
    });
    document.body.classList.remove(`overflow-hidden-${this.dataset.breakpoint}`);
    removeTrapFocus(elementToFocus);
    this.closeAnimation(this.mainDetailsToggle);
  }

  onFocusOut() {
    setTimeout(() => {
      if (this.mainDetailsToggle.hasAttribute("open") && !this.mainDetailsToggle.contains(document.activeElement)) {
        this.closeMenuDrawer();
      }
    });
  }

  onCloseButtonClick(event) {
    const details = event.currentTarget.dataset.details
      ? document.getElementById(event.currentTarget.dataset.details)
      : event.currentTarget.closest("details");
    this.closeSubmenu(details);
  }

  closeSubmenu(details) {
    const parentMenu = details.closest(".submenu-open");
    if (parentMenu) {
      parentMenu.classList.remove("submenu-open");
    }
    details.classList.remove("menu-opening");
    details.querySelector("summary").setAttribute("aria-expanded", false);
    removeTrapFocus(details.querySelector("summary"));
    this.closeAnimation(details);
  }

  closeAnimation(details) {
    let startTime;

    const animation = (time) => {
      if (startTime === undefined) {
        startTime = time;
      }
      const elapsedTime = time - startTime;

      if (elapsedTime < 400) {
        window.requestAnimationFrame(animation);
      } else {
        details.removeAttribute("open");
        if (details.closest("details[open]")) {
          trapFocus(details.closest("details[open]"), details.querySelector("summary"));
        }
      }
    };

    window.requestAnimationFrame(animation);
  }

  checkStickyBtnScroll() {
    const openButtonPosition = this.mainOpenBtn.getBoundingClientRect().top + window.scrollY + 20;
    if (window.scrollY > openButtonPosition) {
      this.stickyOpenBtn.classList.remove("hidden");
    } else {
      this.stickyOpenBtn.classList.add("hidden");
    }
  }
}
customElements.define("menu-drawer", MenuDrawer);
class HeaderDrawer extends MenuDrawer {
  constructor() {
    super();
    this.querySelectorAll(".menu-drawer__close-menu-btn").forEach((button) => {
      button.addEventListener("click", this.closeButtonClick.bind(this));
    });
  }

  openMenuDrawer(summary) {
    this.header = this.header || document.querySelector(".section-header");
    const hasBorderOffset =
      this.borderOffset || this.closest(".header-wrapper").classList.contains("header-wrapper--border-bottom");
    this.borderOffset = hasBorderOffset ? 1 : 0;

    document.documentElement.style.setProperty(
      "--header-bottom-position",
      `${parseInt(this.header.getBoundingClientRect().bottom - this.borderOffset)}px`,
    );
    this.header.classList.add("menu-open");
    setTimeout(() => {
      this.mainDetailsToggle.classList.add("menu-opening");
    });
    summary.setAttribute("aria-expanded", true);
    trapFocus(this.mainDetailsToggle, summary);
    document.body.classList.add(`overflow-hidden-${this.dataset.breakpoint}`);
  }

  closeMenuDrawer(event, elementToFocus) {
    super.closeMenuDrawer(event, elementToFocus);
    this.header.classList.remove("menu-open");
  }

  closeButtonClick(event) {
    this.closeMenuDrawer(event, this.mainDetailsToggle.querySelector("summary"));
    this.querySelector(".header__icon--menu[aria-expanded=true]").setAttribute("aria-expanded", "false");
  }
}
customElements.define("header-drawer", HeaderDrawer);
class ProductsMegaMenu extends HTMLElement {
  constructor() {
    super();
    this.details = this.querySelector('details[id^="ProductsMegaMenu-"]');
    this.mainLink = this.querySelector("summary.header__menu-item");
    this.body = this.querySelector(".products-mega-menu__body");
    this.overlay = this.querySelector(".products-mega-menu__overlay");
    this.items = this.querySelectorAll('[id^="ProductsMegaMenu-Item"]');
    this.links = this.querySelectorAll('[id^="ProductsMegaMenu-Link"]');

    this.mainLink.addEventListener("mouseover", this.openMenu.bind(this));
    this.overlay.addEventListener("mouseover", this.closeMenu.bind(this));
    this.overlay.addEventListener("click", this.closeMenu.bind(this));
    document.addEventListener("click", this.outsideClick.bind(this));
    this.links.forEach((link) => {
      link.addEventListener("mouseover", this.displayContent.bind(this));
    });
  }

  displayContent(event) {
    this.items.forEach((item) => {
      item.classList.remove("products-mega-menu__item--active");
    });
    event.target.closest('[id^="ProductsMegaMenu-Item"]').classList.add("products-mega-menu__item--active");
  }

  openMenu() {
    document.querySelectorAll('[id^="Details-HeaderMenu"], [id^="ProductsMegaMenu-"]').forEach((details) => {
      details.removeAttribute("open");
    });
    this.details.setAttribute("open", "");
  }

  closeMenu() {
    this.details.removeAttribute("open");
  }

  outsideClick(event) {
    if (!this.details.hasAttribute("open") || event.target === this.body) return;
    if (!this.body.contains(event.target)) {
      this.closeMenu();
    }
  }
}
customElements.define("products-mega-menu", ProductsMegaMenu);
class ModalDialog extends HTMLElement {
  constructor() {
    super();
    this.querySelector('[id^="ModalClose-"]').addEventListener("click", this.hide.bind(this, false));
    this.addEventListener("keyup", (event) => {
      if (event.code.toUpperCase() === "ESCAPE") {
        this.hide();
      }
    });

    if (this.classList.contains("media-modal")) {
      this.addEventListener("pointerup", (event) => {
        if (event.pointerType !== "mouse") return;
        if (!event.target.closest("deferred-media, product-model")) {
          this.hide();
        }
      });
    } else {
      this.addEventListener("click", (event) => {
        if (event.target === this) {
          this.hide();
        }
      });
    }
  }

  connectedCallback() {
    if (this.moved) return;
    this.moved = true;
    document.body.appendChild(this);
  }

  show(openedBy) {
    this.openedBy = openedBy;
    const templatePopup = this.querySelector(".template-popup");

    document.body.classList.add("overflow-hidden");
    this.setAttribute("open", "");
    if (templatePopup) {
      templatePopup.loadContent();
    }
    trapFocus(this, this.querySelector('[role="dialog"]'));
    window.pauseAllMedia();
  }

  hide() {
    document.body.classList.remove("overflow-hidden");
    document.body.dispatchEvent(new CustomEvent("modalClosed"));
    this.removeAttribute("open");
    removeTrapFocus(this.openedBy);
    window.pauseAllMedia();
  }
}
customElements.define("modal-dialog", ModalDialog);
class ModalOpener extends HTMLElement {
  constructor() {
    super();
    const button = this.querySelector("button:not(.internal-video__play, .internal-video__sound-btn)");
    if (!button) return;

    button.addEventListener("click", () => {
      const modal = document.querySelector(this.getAttribute("data-modal"));
      if (modal) {
        modal.show(button);
      }
    });
  }
}
customElements.define("modal-opener", ModalOpener);
class DeferredMedia extends HTMLElement {
  constructor() {
    super();
    const poster = this.querySelector('[id^="Deferred-Poster-"]');
    if (!poster) return;

    poster.addEventListener("click", this.loadContent.bind(this));
  }

  loadContent(focus = true) {
    window.pauseAllMedia();
    if (this.getAttribute("loaded")) return;

    const content = document.createElement("div");
    content.appendChild(this.querySelector("template").content.firstElementChild.cloneNode(true));
    this.setAttribute("loaded", true);

    const media = this.appendChild(content.querySelector("video, model-viewer, iframe"));
    if (focus) {
      media.focus();
    }
  }
}
customElements.define("deferred-media", DeferredMedia);
class CopyButton extends HTMLElement {
  constructor() {
    super();
    this.textarea = document.createElement("textarea");
    this.textarea.classList.add("visually-hidden");
    this.textarea.value = this.dataset.content.trim();
    this.appendChild(this.textarea);
    this.addEventListener("click", this.handleClick.bind(this));
  }

  handleClick() {
    this.textarea.select();
    document.execCommand("copy");
    this.dataset.success = "true";
    setTimeout(() => (this.dataset.success = "false"), 3000);
  }
}
customElements.define("copy-button", CopyButton);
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
customElements.define("slider-component", SliderComponent);
class CountdownTimer extends HTMLElement {
  constructor() {
    super();
    this.duration = parseInt(this.dataset.duration);
    this.initTimer();
    this.updateTimer();
    if (this.dataset.autoPlay === "true") {
      this.playTimer();
    }
  }

  initTimer() {
    this.innerHTML = "";
    this.minutesSpan = document.createElement("span");
    this.secondsSpan = document.createElement("span");
    this.append(this.minutesSpan, document.createTextNode(":"), this.secondsSpan);
  }

  updateTimer() {
    let duration = parseInt(this.dataset.duration);
    if (duration === 0) duration = 90;

    const minutes = Math.floor(duration / 60);
    const seconds = duration % 60;

    this.minutesSpan.innerHTML = this.formatNumber(minutes);
    this.secondsSpan.innerHTML = this.formatNumber(seconds);
    this.dataset.duration = duration - 1;
  }

  playTimer() {
    if (!this.isPlaying) {
      this.isPlaying = true;
      this.playInterval = setInterval(() => {
        this.updateTimer();
      }, 1000);
    }
  }

  pauseTimer() {
    clearTimeout(this.playInterval);
    this.isPlaying = true;
  }

  formatNumber(value) {
    return value.toString().length === 1 ? "0" + value : value;
  }
}
customElements.define("countdown-timer", CountdownTimer);
class SlideshowComponent extends SliderComponent {
  constructor() {
    super();
    this.sliderControlWrapper = this.querySelector(".slider-buttons");
    this.enableSliderLooping = true;
    this.scrollMultiplier = isRtl ? -1 : 1;

    if (!this.sliderControlWrapper) return;

    this.sliderFirstItemNode = this.slider.querySelector(".slideshow__slide");
    if (this.sliderItemsToShow.length > 0) {
      this.currentPage = 1;
    }

    this.sliderControlLinksArray = Array.from(this.sliderControlWrapper.querySelectorAll(".slider-counter__link"));
    this.sliderControlLinksArray.forEach((controlLink) => {
      controlLink.addEventListener("click", this.linkToSlide.bind(this));
    });

    this.slider.addEventListener("scroll", this.setSlideVisibility.bind(this));
    this.setSlideVisibility();

    if (this.slider.getAttribute("data-autoplay") === "true") {
      this.setAutoPlay();
    }
  }

  setAutoPlay() {
    this.sliderAutoplayButton = this.querySelector(".slideshow__autoplay");
    this.autoplaySpeed = 1000 * this.slider.dataset.speed;
    this.sliderAutoplayButton.addEventListener("click", this.autoPlayToggle.bind(this));
    this.addEventListener("mouseover", this.focusInHandling.bind(this));
    this.addEventListener("mouseleave", this.focusOutHandling.bind(this));
    this.addEventListener("focusin", this.focusInHandling.bind(this));
    this.addEventListener("focusout", this.focusOutHandling.bind(this));
    this.play();
    this.autoplayButtonIsSetToPlay = true;
  }

  onButtonClick(event) {
    super.onButtonClick(event);

    const isFirstPage = this.currentPage === 1;
    const isLastPage = this.currentPage === this.sliderItemsToShow.length;

    if (!isFirstPage && !isLastPage) return;

    if (isFirstPage && event.currentTarget.name === "previous") {
      this.slideScrollPosition =
        this.slider.scrollLeft * this.scrollMultiplier +
        this.sliderFirstItemNode.clientWidth * this.sliderItemsToShow.length;
    } else if (isLastPage && event.currentTarget.name === "next") {
      this.slideScrollPosition = 0;
    }

    this.slider.scrollTo({ left: this.slideScrollPosition * this.scrollMultiplier });
  }

  update() {
    super.update();

    this.sliderControlButtons = this.querySelectorAll(".slider-counter__link");
    this.prevButton.removeAttribute("disabled");

    if (this.sliderControlButtons.length) {
      this.sliderControlButtons.forEach((controlButton) => {
        controlButton.classList.remove("slider-counter__link--active");
        controlButton.removeAttribute("aria-current");
      });

      this.sliderControlButtons[this.currentPage - 1].classList.add("slider-counter__link--active");
      this.sliderControlButtons[this.currentPage - 1].setAttribute("aria-current", true);
    }
  }

  autoPlayToggle() {
    this.togglePlayButtonState(this.autoplayButtonIsSetToPlay);

    if (this.autoplayButtonIsSetToPlay) {
      this.pause();
    } else {
      this.play();
    }

    this.autoplayButtonIsSetToPlay = !this.autoplayButtonIsSetToPlay;
  }

  focusOutHandling(event) {
    const isAutoplayButton = event.target === this.sliderAutoplayButton || this.sliderAutoplayButton.contains(event.target);
    if (this.autoplayButtonIsSetToPlay && !isAutoplayButton) {
      this.play();
    }
  }

  focusInHandling(event) {
    const isAutoplayButton = event.target === this.sliderAutoplayButton || this.sliderAutoplayButton.contains(event.target);
    if (isAutoplayButton && this.autoplayButtonIsSetToPlay) {
      this.play();
    } else if (this.autoplayButtonIsSetToPlay) {
      this.pause();
    }
  }

  play() {
    this.slider.setAttribute("aria-live", "off");
    clearInterval(this.autoplay);
    this.autoplay = setInterval(this.autoRotateSlides.bind(this), this.autoplaySpeed);
  }

  pause() {
    this.slider.setAttribute("aria-live", "polite");
    clearInterval(this.autoplay);
  }

  togglePlayButtonState(isPlaying) {
    isPlaying
      ? (this.sliderAutoplayButton.classList.add("slideshow__autoplay--paused"),
        this.sliderAutoplayButton.setAttribute("aria-label", window.accessibilityStrings.playSlideshow))
      : (this.sliderAutoplayButton.classList.remove("slideshow__autoplay--paused"),
        this.sliderAutoplayButton.setAttribute("aria-label", window.accessibilityStrings.pauseSlideshow));
  }

  autoRotateSlides() {
    const nextPosition =
      this.currentPage === this.sliderItems.length
        ? 0
        : this.slider.scrollLeft * this.scrollMultiplier + this.slider.querySelector(".slideshow__slide").clientWidth;
    this.slider.scrollTo({ left: nextPosition * this.scrollMultiplier });
  }

  setSlideVisibility() {
    this.sliderItemsToShow.forEach((slide, index) => {
      const links = slide.querySelectorAll("a");

      if (index === this.currentPage - 1) {
        links.forEach((link) => link.removeAttribute("tabindex"));
        slide.setAttribute("aria-hidden", "false");
        slide.removeAttribute("tabindex");
      } else {
        links.forEach((link) => link.setAttribute("tabindex", "-1"));
        slide.setAttribute("aria-hidden", "true");
        slide.setAttribute("tabindex", "-1");
      }
    });
  }

  linkToSlide(event) {
    event.preventDefault();

    const currentPosition = this.slider.scrollLeft * this.scrollMultiplier;
    const targetPosition =
      currentPosition +
      this.sliderFirstItemNode.clientWidth *
        (this.sliderControlLinksArray.indexOf(event.currentTarget) + 1 - this.currentPage);

    this.slider.scrollTo({ left: targetPosition * this.scrollMultiplier });
  }
}
customElements.define("slideshow-component", SlideshowComponent);
function _defineProperties(t, e) {
  for (var i = 0; i < e.length; i++) {
    var s = e[i];
    ((s.enumerable = s.enumerable || !1),
      (s.configurable = !0),
      "value" in s && (s.writable = !0),
      Object.defineProperty(t, s.key, s));
  }
}
function _createClass(t, e, i) {
  return (
    e && _defineProperties(t.prototype, e),
    i && _defineProperties(t, i),
    Object.defineProperty(t, "prototype", { writable: !1 }),
    t
  );
}
(function (t, e) {
    "object" == typeof exports && "undefined" != typeof module
      ? (module.exports = e())
      : "function" == typeof define && define.amd
        ? define(e)
        : ((t = "undefined" != typeof globalThis ? globalThis : t || self).Splide = e());
  })(this, function () {
    "use strict";
    var t = "(prefers-reduced-motion: reduce)";
    function e(t) {
      t.length = 0;
    }
    function i(t, e, i) {
      return Array.prototype.slice.call(t, e, i);
    }
    function s(t) {
      return t.bind.apply(t, [null].concat(i(arguments, 1)));
    }
    var n = setTimeout,
      r = function t() {};
    function o(t) {
      return requestAnimationFrame(t);
    }
    function a(t, e) {
      return typeof e === t;
    }
    function l(t) {
      return !p(t) && a("object", t);
    }
    var d = Array.isArray,
      c = s(a, "function"),
      h = s(a, "string"),
      u = s(a, "undefined");
    function p(t) {
      return null === t;
    }
    function m(t) {
      try {
        return t instanceof (t.ownerDocument.defaultView || window).HTMLElement;
      } catch (e) {
        return !1;
      }
    }
    function f(t) {
      return d(t) ? t : [t];
    }
    function v(t, e) {
      f(t).forEach(e);
    }
    function y(t, e) {
      return t.indexOf(e) > -1;
    }
    function g(t, e) {
      return (t.push.apply(t, f(e)), t);
    }
    function b(t, e, i) {
      t &&
        v(e, function (e) {
          e && t.classList[i ? "add" : "remove"](e);
        });
    }
    function $(t, e) {
      b(t, h(e) ? e.split(" ") : e, !0);
    }
    function S(t, e) {
      v(e, t.appendChild.bind(t));
    }
    function E(t, e) {
      v(t, function (t) {
        var i = (e || t).parentNode;
        i && i.insertBefore(t, e);
      });
    }
    function k(t, e) {
      return m(t) && (t.msMatchesSelector || t.matches).call(t, e);
    }
    function C(t, e) {
      var s = t ? i(t.children) : [];
      return e
        ? s.filter(function (t) {
            return k(t, e);
          })
        : s;
    }
    function x(t, e) {
      return e ? C(t, e)[0] : t.firstElementChild;
    }
    var L = Object.keys;
    function w(t, e, i) {
      return (
        t &&
          (i ? L(t).reverse() : L(t)).forEach(function (i) {
            "__proto__" !== i && e(t[i], i);
          }),
        t
      );
    }
    function _(t) {
      return (
        i(arguments, 1).forEach(function (e) {
          w(e, function (i, s) {
            t[s] = e[s];
          });
        }),
        t
      );
    }
    function A(t) {
      return (
        i(arguments, 1).forEach(function (e) {
          w(e, function (e, i) {
            d(e) ? (t[i] = e.slice()) : l(e) ? (t[i] = A({}, l(t[i]) ? t[i] : {}, e)) : (t[i] = e);
          });
        }),
        t
      );
    }
    function T(t, e) {
      v(e || L(t), function (e) {
        delete t[e];
      });
    }
    function M(t, e) {
      v(t, function (t) {
        v(e, function (e) {
          t && t.removeAttribute(e);
        });
      });
    }
    function B(t, e, i) {
      l(e)
        ? w(e, function (e, i) {
            B(t, i, e);
          })
        : v(t, function (t) {
            p(i) || "" === i ? M(t, e) : t.setAttribute(e, String(i));
          });
    }
    function P(t, e, i) {
      var s = document.createElement(t);
      return (e && (h(e) ? $(s, e) : B(s, e)), i && S(i, s), s);
    }
    function I(t, e, i) {
      if (u(i)) return getComputedStyle(t)[e];
      p(i) || (t.style[e] = "" + i);
    }
    function q(t, e) {
      I(t, "display", e);
    }
    function D(t) {
      (t.setActive && t.setActive()) || t.focus({ preventScroll: !0 });
    }
    function H(t, e) {
      return t.getAttribute(e);
    }
    function O(t, e) {
      return t && t.classList.contains(e);
    }
    function R(t) {
      return t.getBoundingClientRect();
    }
    function z(t) {
      v(t, function (t) {
        t && t.parentNode && t.parentNode.removeChild(t);
      });
    }
    function N(t) {
      return x(new DOMParser().parseFromString(t, "text/html").body);
    }
    function F(t, e) {
      (t.preventDefault(), e && (t.stopPropagation(), t.stopImmediatePropagation()));
    }
    function V(t, e) {
      return t && t.querySelector(e);
    }
    function W(t, e) {
      return e ? i(t.querySelectorAll(e)) : [];
    }
    function U(t, e) {
      b(t, e, !1);
    }
    function X(t) {
      return t.timeStamp;
    }
    function G(t) {
      return h(t) ? t : t ? t + "px" : "";
    }
    var j = "splide",
      Y = "data-" + j;
    function K(t, e) {
      if (!t) throw Error("[" + j + "] " + (e || ""));
    }
    var Q = Math.min,
      J = Math.max,
      Z = Math.floor,
      tt = Math.ceil,
      te = Math.abs;
    function ti(t, e, i) {
      return te(t - e) < i;
    }
    function ts(t, e, i, s) {
      var n = Q(e, i),
        r = J(e, i);
      return s ? n < t && t < r : n <= t && t <= r;
    }
    function tn(t, e, i) {
      var s = Q(e, i),
        n = J(e, i);
      return Q(J(s, t), n);
    }
    function tr(t) {
      return +(t > 0) - +(t < 0);
    }
    function to(t, e) {
      return (
        v(e, function (e) {
          t = t.replace("%s", "" + e);
        }),
        t
      );
    }
    function ta(t) {
      return t < 10 ? "0" + t : "" + t;
    }
    var tl = {};
    function td() {
      var t = [];
      function i(t, e, i) {
        v(t, function (t) {
          t &&
            v(e, function (e) {
              e.split(" ").forEach(function (e) {
                var s = e.split(".");
                i(t, s[0], s[1]);
              });
            });
        });
      }
      return {
        bind: function e(s, n, r, o) {
          i(s, n, function (e, i, s) {
            var n = "addEventListener" in e,
              a = n ? e.removeEventListener.bind(e, i, r, o) : e.removeListener.bind(e, r);
            (n ? e.addEventListener(i, r, o) : e.addListener(r), t.push([e, i, s, r, a]));
          });
        },
        unbind: function e(s, n, r) {
          i(s, n, function (e, i, s) {
            t = t.filter(function (t) {
              return t[0] !== e || t[1] !== i || t[2] !== s || (!!r && t[3] !== r) || (t[4](), !1);
            });
          });
        },
        dispatch: function t(e, i, s) {
          var n;
          return (
            "function" == typeof CustomEvent
              ? (n = new CustomEvent(i, { bubbles: !0, detail: s }))
              : (n = document.createEvent("CustomEvent")).initCustomEvent(i, !0, !1, s),
            e.dispatchEvent(n),
            n
          );
        },
        destroy: function i() {
          (t.forEach(function (t) {
            t[4]();
          }),
            e(t));
        },
      };
    }
    var tc = "mounted",
      th = "ready",
      tu = "move",
      tp = "moved",
      tm = "click",
      tf = "refresh",
      tv = "updated",
      ty = "resize",
      tg = "resized",
      tb = "scroll",
      t$ = "scrolled",
      tS = "destroy",
      tE = "navigation:mounted",
      tk = "autoplay:play",
      tC = "autoplay:pause",
      tx = "lazyload:loaded";
    function tL(t) {
      var e = t ? t.event.bus : document.createDocumentFragment(),
        n = td();
      return (
        t && t.event.on(tS, n.destroy),
        _(n, {
          bus: e,
          on: function t(i, s) {
            n.bind(e, f(i).join(" "), function (t) {
              s.apply(s, d(t.detail) ? t.detail : []);
            });
          },
          off: s(n.unbind, e),
          emit: function t(s) {
            n.dispatch(e, s, i(arguments, 1));
          },
        })
      );
    }
    function tw(t, e, i, s) {
      var n,
        r,
        a = Date.now,
        l = 0,
        d = !0,
        c = 0;
      function h() {
        if (!d) {
          if (((l = t ? Q((a() - n) / t, 1) : 1), i && i(l), l >= 1 && (e(), (n = a()), s && ++c >= s))) return u();
          r = o(h);
        }
      }
      function u() {
        d = !0;
      }
      function p() {
        (r && cancelAnimationFrame(r), (l = 0), (r = 0), (d = !0));
      }
      function m(e) {
        t = e;
      }
      function f() {
        return d;
      }
      return {
        start: function e(i) {
          (i || p(), (n = a() - (i ? l * t : 0)), (d = !1), (r = o(h)));
        },
        rewind: function t() {
          ((n = a()), (l = 0), i && i(l));
        },
        pause: u,
        cancel: p,
        set: m,
        isPaused: f,
      };
    }
    var t_ = "Arrow",
      t8 = t_ + "Left",
      tA = t_ + "Right",
      tT = t_ + "Up",
      tM = t_ + "Down",
      tB = {
        width: ["height"],
        left: ["top", "right"],
        right: ["bottom", "left"],
        x: ["y"],
        X: ["Y"],
        Y: ["X"],
        ArrowLeft: [tT, tA],
        ArrowRight: [tM, t8],
      },
      tP = "role",
      tI = "tabindex",
      tq = "aria-",
      tD = tq + "controls",
      tH = tq + "current",
      tO = tq + "selected",
      tR = tq + "label",
      tz = tq + "labelledby",
      tN = tq + "hidden",
      tF = tq + "orientation",
      tV = tq + "roledescription",
      tW = tq + "live",
      t9 = tq + "busy",
      t0 = tq + "atomic",
      t2 = [tP, tI, "disabled", tD, tH, tR, tz, tN, tF, tV],
      tU = j + "__",
      t3 = j,
      t4 = tU + "track",
      t1 = tU + "list",
      tX = tU + "slide",
      tG = tX + "--clone",
      tj = tX + "__container",
      tY = tU + "arrows",
      t6 = tU + "arrow",
      t7 = t6 + "--prev",
      tK = t6 + "--next",
      t5 = tU + "pagination",
      tQ = t5 + "__page",
      tJ = tU + "progress__bar",
      tZ = tU + "toggle",
      et = tU + "sr",
      ee = "is-active",
      ei = "is-prev",
      es = "is-next",
      en = "is-visible",
      er = "is-loading",
      eo = "is-focus-in",
      ea = "is-overflow",
      el = [ee, en, ei, es, er, eo, ea],
      ed = "touchstart mousedown",
      ec = "touchmove mousemove",
      eh = "touchend touchcancel mouseup click",
      eu = "slide",
      ep = "loop",
      em = "fade",
      ef = Y + "-interval",
      ev = { passive: !1, capture: !0 },
      ey = { Spacebar: " ", Right: tA, Left: t8, Up: tT, Down: tM };
    function eg(t) {
      return ey[(t = h(t) ? t : t.key)] || t;
    }
    var eb = "keydown",
      e$ = Y + "-lazy",
      eS = e$ + "-srcset",
      eE = "[" + e$ + "], [" + eS + "]",
      ek = [" ", "Enter"],
      eC = Object.freeze({
        __proto__: null,
        Media: function e(i, s, n) {
          var r = i.state,
            o = n.breakpoints || {},
            a = n.reducedMotion || {},
            l = td(),
            d = [];
          function c(t) {
            t && l.destroy();
          }
          function h(t, e) {
            var i = matchMedia(e);
            (l.bind(i, "change", u), d.push([t, i]));
          }
          function u() {
            var t = r.is(7),
              e = n.direction,
              s = d.reduce(function (t, e) {
                return A(t, e[1].matches ? e[0] : {});
              }, {});
            (T(n),
              p(s),
              n.destroy
                ? i.destroy("completely" === n.destroy)
                : t
                  ? (c(!0), i.mount())
                  : e !== n.direction && i.refresh());
          }
          function p(t, e, s) {
            (A(n, t), e && A(Object.getPrototypeOf(n), t), (s || !r.is(1)) && i.emit(tv, n));
          }
          return {
            setup: function e() {
              var i = "min" === n.mediaQuery;
              (L(o)
                .sort(function (t, e) {
                  return i ? +t - +e : +e - +t;
                })
                .forEach(function (t) {
                  h(o[t], "(" + (i ? "min" : "max") + "-width:" + t + "px)");
                }),
                h(a, t),
                u());
            },
            destroy: c,
            reduce: function e(i) {
              matchMedia(t).matches && (i ? A(n, a) : T(n, L(a)));
            },
            set: p,
          };
        },
        Direction: function t(e, i, s) {
          return {
            resolve: function t(e, i, n) {
              var r = "rtl" !== (n = n || s.direction) || i ? ("ttb" === n ? 0 : -1) : 1;
              return (
                (tB[e] && tB[e][r]) ||
                e.replace(/width|left|right/i, function (t, e) {
                  var i = tB[t.toLowerCase()][r] || t;
                  return e > 0 ? i.charAt(0).toUpperCase() + i.slice(1) : i;
                })
              );
            },
            orient: function t(e) {
              return e * ("rtl" === s.direction ? 1 : -1);
            },
          };
        },
        Elements: function t(i, s, n) {
          var r,
            o,
            a,
            l = tL(i),
            d = l.on,
            h = l.bind,
            u = i.root,
            p = n.i18n,
            m = {},
            f = [],
            v = [],
            y = [];
          function S() {
            var t, e, i;
            ((r = A("." + t4)),
              (o = x(r, "." + t1)),
              K(r && o, "A track/list element is missing."),
              g(f, C(o, "." + tX + ":not(." + tG + ")")),
              w({ arrows: tY, pagination: t5, prev: t7, next: tK, bar: tJ, toggle: tZ }, function (t, e) {
                m[e] = A("." + t);
              }),
              _(m, { root: u, track: r, list: o, slides: f }),
              (e = u.id || "" + (t = j) + ta((tl[t] = (tl[t] || 0) + 1))),
              (i = n.role),
              (u.id = e),
              (r.id = r.id || e + "-track"),
              (o.id = o.id || e + "-list"),
              !H(u, tP) && "SECTION" !== u.tagName && i && B(u, tP, i),
              B(u, tV, p.carousel),
              B(o, tP, "presentation"),
              L());
          }
          function E(t) {
            var i = t2.concat("style");
            (e(f), U(u, v), U(r, y), M([r, o], i), M(u, t ? i : ["style", tV]));
          }
          function L() {
            (U(u, v), U(r, y), (v = T(t3)), (y = T(t4)), $(u, v), $(r, y), B(u, tR, n.label), B(u, tz, n.labelledby));
          }
          function A(t) {
            var e = V(u, t);
            return e &&
              (function t(e, i) {
                if (c(e.closest)) return e.closest(i);
                for (var s = e; s && 1 === s.nodeType && !k(s, i); ) s = s.parentElement;
                return s;
              })(e, "." + t3) === u
              ? e
              : void 0;
          }
          function T(t) {
            return [
              t + "--" + n.type,
              t + "--" + n.direction,
              n.drag && t + "--draggable",
              n.isNavigation && t + "--nav",
              t === t3 && ee,
            ];
          }
          return _(m, {
            setup: S,
            mount: function t() {
              (d(tf, E),
                d(tf, S),
                d(tv, L),
                h(
                  document,
                  ed + " keydown",
                  function (t) {
                    a = "keydown" === t.type;
                  },
                  { capture: !0 },
                ),
                h(u, "focusin", function () {
                  b(u, eo, !!a);
                }));
            },
            destroy: E,
          });
        },
        Slides: function t(i, n, r) {
          var o = tL(i),
            a = o.on,
            l = o.emit,
            d = o.bind,
            u = n.Elements,
            p = u.slides,
            g = u.list,
            C = [];
          function L() {
            p.forEach(function (t, e) {
              _(t, e, -1);
            });
          }
          function w() {
            (T(function (t) {
              t.destroy();
            }),
              e(C));
          }
          function _(t, e, n) {
            var r = (function t(e, i, n, r) {
              var o,
                a = tL(e),
                l = a.on,
                d = a.emit,
                c = a.bind,
                h = e.Components,
                u = e.root,
                p = e.options,
                m = p.isNavigation,
                f = p.updateOnMove,
                v = p.i18n,
                y = p.pagination,
                g = p.slideFocus,
                $ = h.Direction.resolve,
                S = H(r, "style"),
                E = H(r, tR),
                k = n > -1,
                C = x(r, "." + tj);
              function L() {
                var t = e.splides
                  .map(function (t) {
                    var e = t.splide.Components.Slides.getAt(i);
                    return e ? e.slide.id : "";
                  })
                  .join(" ");
                (B(r, tR, to(v.slideX, (k ? n : i) + 1)), B(r, tD, t), B(r, tP, g ? "button" : ""), g && M(r, tV));
              }
              function w() {
                o || _();
              }
              function _() {
                if (!o) {
                  var t,
                    s = e.index;
                  ((t = A()) !== O(r, ee) && (b(r, ee, t), B(r, tH, (m && t) || ""), d(t ? "active" : "inactive", T)),
                    (function t() {
                      var i = (function t() {
                          if (e.is(em)) return A();
                          var i = R(h.Elements.track),
                            s = R(r),
                            n = $("left", !0),
                            o = $("right", !0);
                          return Z(i[n]) <= tt(s[n]) && Z(s[o]) <= tt(i[o]);
                        })(),
                        s = !i && (!A() || k);
                      if (
                        (e.state.is([4, 5]) || B(r, tN, s || ""),
                        B(W(r, p.focusableNodes || ""), tI, s ? -1 : ""),
                        g && B(r, tI, s ? -1 : 0),
                        i !== O(r, en) && (b(r, en, i), d(i ? "visible" : "hidden", T)),
                        !i && document.activeElement === r)
                      ) {
                        var n = h.Slides.getAt(e.index);
                        n && D(n.slide);
                      }
                    })(),
                    b(r, ei, i === s - 1),
                    b(r, es, i === s + 1));
                }
              }
              function A() {
                var t = e.index;
                return t === i || (p.cloneStatus && t === n);
              }
              var T = {
                index: i,
                slideIndex: n,
                slide: r,
                container: C,
                isClone: k,
                mount: function t() {
                  (k ||
                    ((r.id = u.id + "-slide" + ta(i + 1)),
                    B(r, tP, y ? "tabpanel" : "group"),
                    B(r, tV, v.slide),
                    B(r, tR, E || to(v.slideLabel, [i + 1, e.length]))),
                    c(r, "click", s(d, tm, T)),
                    c(r, "keydown", s(d, "sk", T)),
                    l([tp, "sh", t$], _),
                    l(tE, L),
                    f && l(tu, w));
                },
                destroy: function t() {
                  ((o = !0), a.destroy(), U(r, el), M(r, t2), B(r, "style", S), B(r, tR, E || ""));
                },
                update: _,
                style: function t(e, i, s) {
                  I((s && C) || r, e, i);
                },
                isWithin: function t(s, n) {
                  var r = te(s - i);
                  return (!k && (p.rewind || e.is(ep)) && (r = Q(r, e.length - r)), r <= n);
                },
              };
              return T;
            })(i, e, n, t);
            (r.mount(),
              C.push(r),
              C.sort(function (t, e) {
                return t.index - e.index;
              }));
          }
          function A(t) {
            return t
              ? P(function (t) {
                  return !t.isClone;
                })
              : C;
          }
          function T(t, e) {
            A(e).forEach(t);
          }
          function P(t) {
            return C.filter(
              c(t)
                ? t
                : function (e) {
                    return h(t) ? k(e.slide, t) : y(f(t), e.index);
                  },
            );
          }
          return {
            mount: function t() {
              (L(), a(tf, w), a(tf, L));
            },
            destroy: w,
            update: function t() {
              T(function (t) {
                t.update();
              });
            },
            register: _,
            get: A,
            getIn: function t(e) {
              var i = n.Controller,
                s = i.toIndex(e),
                o = i.hasFocus() ? 1 : r.perPage;
              return P(function (t) {
                return ts(t.index, s, s + o - 1);
              });
            },
            getAt: function t(e) {
              return P(e)[0];
            },
            add: function t(e, i) {
              (v(e, function (t) {
                if ((h(t) && (t = N(t)), m(t))) {
                  var e,
                    n,
                    o,
                    a,
                    c = p[i];
                  (c ? E(t, c) : S(g, t),
                    $(t, r.classes.slide),
                    (e = t),
                    (n = s(l, ty)),
                    (a = (o = W(e, "img")).length)
                      ? o.forEach(function (t) {
                          d(t, "load error", function () {
                            --a || n();
                          });
                        })
                      : n());
                }
              }),
                l(tf));
            },
            remove: function t(e) {
              (z(
                P(e).map(function (t) {
                  return t.slide;
                }),
              ),
                l(tf));
            },
            forEach: T,
            filter: P,
            style: function t(e, i, s) {
              T(function (t) {
                t.style(e, i, s);
              });
            },
            getLength: function t(e) {
              return e ? p.length : C.length;
            },
            isEnough: function t() {
              return C.length > r.perPage;
            },
          };
        },
        Layout: function t(e, i, n) {
          var r,
            o,
            a,
            d = tL(e),
            c = d.on,
            h = d.bind,
            u = d.emit,
            p = i.Slides,
            m = i.Direction.resolve,
            f = i.Elements,
            v = f.root,
            y = f.track,
            g = f.list,
            $ = p.getAt,
            S = p.style;
          function E() {
            ((r = "ttb" === n.direction),
              I(v, "maxWidth", G(n.width)),
              I(y, m("paddingLeft"), C(!1)),
              I(y, m("paddingRight"), C(!0)),
              k(!0));
          }
          function k(t) {
            var e,
              i = R(v);
            (t || o.width !== i.width || o.height !== i.height) &&
              (I(
                y,
                "height",
                ((e = ""),
                r &&
                  ((e = x()),
                  K(e, "height or heightRatio is missing."),
                  (e = "calc(" + e + " - " + C(!1) + " - " + C(!0) + ")")),
                e),
              ),
              S(m("marginRight"), G(n.gap)),
              S("width", n.autoWidth ? null : G(n.fixedWidth) || (r ? "" : L())),
              S("height", G(n.fixedHeight) || (r ? (n.autoHeight ? null : L()) : x()), !0),
              (o = i),
              u(tg),
              a !== (a = B()) && (b(v, ea, a), u("overflow", a)));
          }
          function C(t) {
            var e = n.padding,
              i = m(t ? "right" : "left");
            return (e && G(e[i] || (l(e) ? 0 : e))) || "0px";
          }
          function x() {
            return G(n.height || R(g).width * n.heightRatio);
          }
          function L() {
            var t = G(n.gap);
            return "calc((100%" + (t && " + " + t) + ")/" + (n.perPage || 1) + (t && " - " + t) + ")";
          }
          function w() {
            return R(g)[m("width")];
          }
          function _(t, e) {
            var i = $(t || 0);
            return i ? R(i.slide)[m("width")] + (e ? 0 : M()) : 0;
          }
          function A(t, e) {
            var i = $(t);
            if (i) {
              var s = R(i.slide)[m("right")],
                n = R(g)[m("left")];
              return te(s - n) + (e ? 0 : M());
            }
            return 0;
          }
          function T(t) {
            return A(e.length - 1) - A(0) + _(0, t);
          }
          function M() {
            var t = $(0);
            return (t && parseFloat(I(t.slide, m("marginRight")))) || 0;
          }
          function B() {
            return e.is(em) || T(!0) > w();
          }
          return {
            mount: function t() {
              var e, i;
              (E(),
                h(
                  window,
                  "resize load",
                  ((e = s(u, ty)),
                  (i = tw(0, e, null, 1)),
                  function () {
                    i.isPaused() && i.start();
                  }),
                ),
                c([tv, tf], E),
                c(ty, k));
            },
            resize: k,
            listSize: w,
            slideSize: _,
            sliderSize: T,
            totalSize: A,
            getPadding: function t(e) {
              return parseFloat(I(y, m("padding" + (e ? "Right" : "Left")))) || 0;
            },
            isOverflow: B,
          };
        },
        Clones: function t(i, s, n) {
          var r,
            o = tL(i),
            a = o.on,
            l = s.Elements,
            d = s.Slides,
            c = s.Direction.resolve,
            h = [];
          function p() {
            (a(tf, m),
              a([tv, ty], v),
              (r = y()) &&
                ((function t(e) {
                  var s = d.get().slice(),
                    r = s.length;
                  if (r) {
                    for (; s.length < e; ) g(s, s);
                    g(s.slice(-e), s.slice(0, e)).forEach(function (t, o) {
                      var a,
                        c,
                        u,
                        p = o < e,
                        m =
                          ((a = t.slide),
                          (c = o),
                          (u = a.cloneNode(!0)),
                          $(u, n.classes.clone),
                          (u.id = i.root.id + "-clone" + ta(c + 1)),
                          u);
                      (p ? E(m, s[0].slide) : S(l.list, m), g(h, m), d.register(m, o - e + (p ? 0 : r), t.index));
                    });
                  }
                })(r),
                s.Layout.resize(!0)));
          }
          function m() {
            (f(), p());
          }
          function f() {
            (z(h), e(h), o.destroy());
          }
          function v() {
            var t = y();
            r !== t && (r < t || !t) && o.emit(tf);
          }
          function y() {
            var t = n.clones;
            if (i.is(ep)) {
              if (u(t)) {
                var e = n[c("fixedWidth")] && s.Layout.slideSize(0);
                t = (e && tt(R(l.track)[c("width")] / e)) || (n[c("autoWidth")] && i.length) || 2 * n.perPage;
              }
            } else t = 0;
            return t;
          }
          return { mount: p, destroy: f };
        },
        Move: function t(e, i, s) {
          var n,
            r = tL(e),
            o = r.on,
            a = r.emit,
            l = e.state.set,
            d = e.state,
            c = i.Layout,
            h = c.slideSize,
            p = c.getPadding,
            m = c.totalSize,
            f = c.listSize,
            v = c.sliderSize,
            y = i.Direction,
            g = y.resolve,
            b = y.orient,
            $ = i.Elements,
            S = $.list,
            E = $.track,
            k = 0;
          function C() {
            return k;
          }
          function x() {
            i.Controller.isBusy() || (i.Scroll.cancel(), L(e.index), i.Slides.update());
          }
          function L(t) {
            w(M(t, !0));
          }
          function w(t, n) {
            if (!e.is(em)) {
              s.paddingCalc &&
                "slide" === s.type &&
                !d.is(6) &&
                (k =
                  t >= -1 * s.padding.right
                    ? 0
                    : v() + t - s.padding.right <= h()
                      ? s.padding.right
                      : s.padding.right / 2);
              var r = n
                ? t
                : (function t(s) {
                    if (e.is(ep)) {
                      var n = T(s),
                        r = n > i.Controller.getEnd();
                      (n < 0 || r) && (s = _(s, r));
                    }
                    return s;
                  })(t);
              (I(S, "transform", `translate${g("X")}(${r + k}px)`), t !== r && a("sh"));
            }
          }
          function _(t, e) {
            var i = t - P(e),
              s = v();
            return t - b(s * (tt(te(i) / s) || 1)) * (e ? 1 : -1);
          }
          function A() {
            (w(B(), !0), n.cancel());
          }
          function T(t) {
            for (var e = i.Slides.get(), s = 0, n = 1 / 0, r = 0; r < e.length; r++) {
              var o = e[r].index,
                a = te(M(o, !0) - t);
              if (a <= n) ((n = a), (s = o));
              else break;
            }
            return s;
          }
          function M(t, i) {
            var n,
              r,
              o,
              a = b(m(t - 1) - ((n = t), (r = s.focus), "center" === r ? (f() - h(n, !0)) / 2 : +r * h(n) || 0));
            return i ? ((o = a), s.trimSpace && e.is(eu) && (o = tn(o, 0, b(v(!0) - f()))), o) : a;
          }
          function B() {
            var t = g("left");
            return R(S)[t] - R(E)[t] + b(p(!1)) - k;
          }
          function P(t) {
            return M(t ? i.Controller.getEnd() : 0, !!s.trimSpace);
          }
          return {
            mount: function t() {
              ((n = i.Transition), o([tc, tg, tv, tf], x));
            },
            move: function t(e, i, s, r) {
              var o, d;
              (e !== i &&
                ((o = e > s), (d = b(_(B(), o))), o ? d >= 0 : d <= S[g("scrollWidth")] - R(E)[g("width")]) &&
                (A(), w(_(B(), e > s), !0)),
                l(4),
                a(tu, i, s, e),
                n.start(i, function () {
                  (l(3), a(tp, i, s, e), r && r());
                }));
            },
            jump: L,
            translate: w,
            shift: _,
            cancel: A,
            toIndex: T,
            toPosition: M,
            getPosition: B,
            getLimit: P,
            exceededLimit: function t(e, i) {
              i = u(i) ? B() : i;
              var s = !0 !== e && b(i) < b(P(!1)),
                n = !1 !== e && b(i) > b(P(!0));
              return s || n;
            },
            reposition: x,
          };
        },
        Controller: function t(e, i, n) {
          var r,
            o,
            a,
            l,
            d = tL(e),
            c = d.on,
            p = d.emit,
            m = i.Move,
            f = m.getPosition,
            v = m.getLimit,
            y = m.toPosition,
            g = i.Slides,
            b = g.isEnough,
            $ = g.getLength,
            S = n.omitEnd,
            E = e.is(ep),
            k = e.is(eu),
            C = s(T, !1),
            x = s(T, !0),
            L = n.start || 0,
            w = L;
          function _() {
            ((o = $(!0)), (a = n.perMove), (l = n.perPage), (r = P()));
            var t = tn(L, 0, S ? r : o - 1);
            t !== L && ((L = t), m.reposition());
          }
          function A() {
            r !== P() && p("ei");
          }
          function T(t, e) {
            var i,
              s,
              n = a || (H() ? 1 : l),
              o = M(L + n * (t ? -1 : 1), L, !(a || H()));
            if (-1 === o && k) {
              if (((i = f()), !(1 > te(i - (s = v(!t)))))) return t ? 0 : r;
            }
            return e ? o : B(o);
          }
          function M(t, i, s) {
            if (b() || H()) {
              var d = (function t(i) {
                if (k && "move" === n.trimSpace && i !== L)
                  for (var s = f(); s === y(i, !0) && ts(i, 0, e.length - 1, !n.rewind); ) i < L ? --i : ++i;
                return i;
              })(t);
              (d !== t && ((i = t), (t = d), (s = !1)),
                t < 0 || t > r
                  ? (t =
                      !a && (ts(0, t, i, !0) || ts(r, i, t, !0))
                        ? I(q(t))
                        : E
                          ? s
                            ? t < 0
                              ? -(o % l || l)
                              : o
                            : t
                          : n.rewind
                            ? t < 0
                              ? r
                              : 0
                            : -1)
                  : s && t !== i && (t = I(q(i) + (t < i ? -1 : 1))));
            } else t = -1;
            return t;
          }
          function B(t) {
            return E ? (t + o) % o || 0 : t;
          }
          function P() {
            for (var t = o - (H() || (E && a) ? 1 : l); S && t-- > 0; )
              if (y(o - 1, !0) !== y(t, !0)) {
                t++;
                break;
              }
            return tn(t, 0, o - 1);
          }
          function I(t) {
            return tn(H() ? t : l * t, 0, r);
          }
          function q(t) {
            return H() ? Q(t, r) : Z((t >= r ? o - 1 : t) / l);
          }
          function D(t) {
            t !== L && ((w = L), (L = t));
          }
          function H() {
            return !u(n.focus) || n.isNavigation;
          }
          function O() {
            return e.state.is([4, 5]) && !!n.waitForTransition;
          }
          return {
            mount: function t() {
              (_(), c([tv, tf, "ei"], _), c(tg, A));
            },
            go: function t(e, i, s) {
              if (!O()) {
                var n = (function t(e) {
                    var i = L;
                    if (h(e)) {
                      var s = e.match(/([+\-<>])(\d+)?/) || [],
                        n = s[1],
                        o = s[2];
                      "+" === n || "-" === n
                        ? (i = M(L + +("" + n + (+o || 1)), L))
                        : ">" === n
                          ? (i = o ? I(+o) : C(!0))
                          : "<" === n && (i = x(!0));
                    } else i = E ? e : tn(e, 0, r);
                    return i;
                  })(e),
                  o = B(n);
                o > -1 && (i || o !== L) && (D(o), m.move(n, o, w, s));
              }
            },
            scroll: function t(e, s, n, o) {
              i.Scroll.scroll(e, s, n, function () {
                var t = B(m.toIndex(f()));
                (D(S ? Q(t, r) : t), o && o());
              });
            },
            getNext: C,
            getPrev: x,
            getAdjacent: T,
            getEnd: P,
            setIndex: D,
            getIndex: function t(e) {
              return e ? w : L;
            },
            toIndex: I,
            toPage: q,
            toDest: function t(e) {
              var i = m.toIndex(e);
              return k ? tn(i, 0, r) : i;
            },
            hasFocus: H,
            isBusy: O,
          };
        },
        Arrows: function t(e, i, n) {
          var r,
            o,
            a = tL(e),
            l = a.on,
            d = a.bind,
            c = a.emit,
            h = n.classes,
            u = n.i18n,
            p = i.Elements,
            m = i.Controller,
            f = p.arrows,
            v = p.track,
            y = f,
            g = p.prev,
            b = p.next,
            k = {};
          function C() {
            var t;
            ((t = n.arrows) &&
              !(g && b) &&
              ((y = f || P("div", h.arrows)), (g = A(!0)), (b = A(!1)), (r = !0), S(y, [g, b]), f || E(y, v)),
              g &&
                b &&
                (_(k, { prev: g, next: b }),
                q(y, t ? "" : "none"),
                $(y, (o = tY + "--" + n.direction)),
                t &&
                  (l([tc, tp, tf, t$, "ei"], T),
                  d(b, "click", s(w, ">")),
                  d(g, "click", s(w, "<")),
                  T(),
                  B([g, b], tD, v.id),
                  c("arrows:mounted", g, b))),
              l(tv, x));
          }
          function x() {
            (L(), C());
          }
          function L() {
            (a.destroy(), U(y, o), r ? (z(f ? [g, b] : y), (g = b = null)) : M([g, b], t2));
          }
          function w(t) {
            m.go(t, !0);
          }
          function A(t) {
            return N(
              '<button class="' +
                h.arrow +
                " " +
                (t ? h.prev : h.next) +
                '" type="button"><svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 40 40" width="40" height="40" focusable="false"><path d="' +
                (n.arrowPath ||
                  "m15.5 0.932-4.3 4.38 14.5 14.6-14.5 14.5 4.3 4.4 14.6-14.6 4.4-4.3-4.4-4.4-14.6-14.6z") +
                '" />',
            );
          }
          function T() {
            if (g && b) {
              var t = e.index,
                i = m.getPrev(),
                s = m.getNext(),
                n = i > -1 && t < i ? u.last : u.prev,
                r = s > -1 && t > s ? u.first : u.next;
              ((g.disabled = i < 0), (b.disabled = s < 0), B(g, tR, n), B(b, tR, r), c("arrows:updated", g, b, i, s));
            }
          }
          return { arrows: k, mount: C, destroy: L, update: T };
        },
        Autoplay: function t(e, i, s) {
          var n,
            r,
            o = tL(e),
            a = o.on,
            l = o.bind,
            d = o.emit,
            c = tw(s.interval, e.go.bind(e, ">"), function t(e) {
              var i = u.bar;
              (i && I(i, "width", 100 * e + "%"), d("autoplay:playing", e));
            }),
            h = c.isPaused,
            u = i.Elements,
            p = i.Elements,
            m = p.root,
            f = p.toggle,
            v = s.autoplay,
            y = "pause" === v;
          function g() {
            h() && i.Slides.isEnough() && (c.start(!s.resetProgress), (r = n = y = !1), E(), d(tk));
          }
          function $(t) {
            (void 0 === t && (t = !0), (y = !!t), E(), h() || (c.pause(), d(tC)));
          }
          function S() {
            y || (n || r ? $(!1) : g());
          }
          function E() {
            f && (b(f, ee, !y), B(f, tR, s.i18n[y ? "play" : "pause"]));
          }
          function k(t) {
            var e = i.Slides.getAt(t);
            c.set((e && +H(e.slide, ef)) || s.interval);
          }
          return {
            mount: function t() {
              v &&
                (s.pauseOnHover &&
                  l(m, "mouseenter mouseleave", function (t) {
                    ((n = "mouseenter" === t.type), S());
                  }),
                s.pauseOnFocus &&
                  l(m, "focusin focusout", function (t) {
                    ((r = "focusin" === t.type), S());
                  }),
                f &&
                  l(f, "click", function () {
                    y ? g() : $(!0);
                  }),
                a([tu, tb, tf], c.rewind),
                a(tu, k),
                f && B(f, tD, u.track.id),
                y || g(),
                E());
            },
            destroy: c.cancel,
            play: g,
            pause: $,
            isPaused: h,
          };
        },
        Cover: function t(e, i, n) {
          var r = tL(e).on;
          function o(t) {
            i.Slides.forEach(function (e) {
              var i = x(e.container || e.slide, "img");
              i && i.src && a(t, i, e);
            });
          }
          function a(t, e, i) {
            (i.style("background", t ? 'center/cover no-repeat url("' + e.src + '")' : "", !0), q(e, t ? "none" : ""));
          }
          return {
            mount: function t() {
              n.cover && (r(tx, s(a, !0)), r([tc, tv, tf], s(o, !0)));
            },
            destroy: s(o, !1),
          };
        },
        Scroll: function t(e, i, n) {
          var r,
            o,
            a = tL(e),
            l = a.on,
            d = a.emit,
            c = e.state.set,
            h = i.Move,
            u = h.getPosition,
            p = h.getLimit,
            m = h.exceededLimit,
            f = h.translate,
            v = e.is(eu),
            y = 1;
          function g(t, e, n, a, l) {
            var p = u();
            if ((S(), n && (!v || !m()))) {
              var f = i.Layout.sliderSize(),
                g = tr(t) * f * Z(te(t) / f) || 0;
              t = h.toPosition(i.Controller.toDest(t % f)) + g;
            }
            var E,
              k,
              C = ((E = p), (k = t), 1 > te(E - k));
            ((y = 1),
              (e = C ? 0 : e || J(te(t - p) / 1.5, 800)),
              (o = a),
              (r = tw(e, b, s($, p, t, l), 1)),
              c(5),
              d(tb),
              r.start());
          }
          function b() {
            (c(3), o && o(), d(t$));
          }
          function $(t, e, i, s) {
            var r,
              a,
              l = u(),
              d = (t + (e - t) * ((r = s), (a = n.easingFunc), a ? a(r) : 1 - Math.pow(1 - r, 4)) - l) * y;
            (f(l + d), v && !i && m() && ((y *= 0.6), 10 > te(d) && g(p(m(!0)), 600, !1, o, !0)));
          }
          function S() {
            r && r.cancel();
          }
          function E() {
            r && !r.isPaused() && (S(), b());
          }
          return {
            mount: function t() {
              (l(tu, S), l([tv, tf], E));
            },
            destroy: S,
            scroll: g,
            cancel: E,
          };
        },
        Drag: function t(e, i, s) {
          var n,
            o,
            a,
            d,
            c,
            h,
            u,
            p,
            m = tL(e),
            f = m.on,
            v = m.emit,
            y = m.bind,
            g = m.unbind,
            b = e.state,
            $ = i.Move,
            S = i.Scroll,
            E = i.Controller,
            C = i.Elements.track,
            x = i.Media.reduce,
            L = i.Direction,
            w = L.resolve,
            _ = L.orient,
            A = $.getPosition,
            T = $.exceededLimit,
            M = !1;
          function B() {
            var t,
              e = s.drag;
            ((u = t = !e), (d = "free" === e));
          }
          function P(t) {
            if (((h = !1), !u)) {
              var e,
                i,
                n = V(t);
              ((e = t.target),
                (i = s.noDrag),
                k(e, "." + tQ + ", ." + t6) ||
                  (i && k(e, i)) ||
                  (!n && t.button) ||
                  (E.isBusy()
                    ? F(t, !0)
                    : ((p = n ? C : window),
                      (c = b.is([4, 5])),
                      (a = null),
                      y(p, ec, I, ev),
                      y(p, eh, q, ev),
                      $.cancel(),
                      S.cancel(),
                      H(t))));
            }
          }
          function I(t) {
            if ((b.is(6) || (b.set(6), v("drag")), t.cancelable)) {
              if (c) {
                $.translate(n + ((p = O(t)), p / (M && e.is(eu) ? 5 : 1)));
                var i,
                  r,
                  o,
                  a,
                  d,
                  u,
                  p,
                  m = R(t) > 200,
                  f = M !== (M = T());
                ((m || f) && H(t), (h = !0), v("dragging"), F(t));
              } else {
                ((i = t),
                  te(O(i)) > te(O(i, !0)) &&
                    ((c =
                      ((r = t),
                      (o = s.dragMinThreshold),
                      (a = l(o)),
                      (d = (a && o.mouse) || 0),
                      (u = (a ? o.touch : +o) || 10),
                      te(O(r)) > (V(r) ? u : d))),
                    F(t)));
              }
            }
          }
          function q(t) {
            var n, r, o, a, l;
            (b.is(6) && (b.set(3), v("dragged")),
              c &&
                ((a =
                  ((r = o =
                    (function t(i) {
                      if (e.is(ep) || !M) {
                        var s = R(i);
                        if (s && s < 200) return O(i) / s;
                      }
                      return 0;
                    })((n = t))),
                  A() +
                    tr(r) *
                      Q(te(r) * (s.flickPower || 600), d ? 1 / 0 : i.Layout.listSize() * (s.flickMaxPages || 1)))),
                (l = s.rewind && s.rewindByDrag),
                x(!1),
                d
                  ? E.scroll(a, 0, s.snap)
                  : e.is(em)
                    ? E.go(0 > _(tr(o)) ? (l ? "<" : "-") : l ? ">" : "+")
                    : e.is(eu) && M && l
                      ? E.go(T(!0) ? ">" : "<")
                      : E.go(E.toDest(a), !0),
                x(!0),
                F(t)),
              g(p, ec, I),
              g(p, eh, q),
              (c = !1));
          }
          function D(t) {
            !u && h && F(t, !0);
          }
          function H(t) {
            ((a = o), (o = t), (n = A()));
          }
          function O(t, e) {
            return N(t, e) - N(z(t), e);
          }
          function R(t) {
            return X(t) - X(z(t));
          }
          function z(t) {
            return (o === t && a) || o;
          }
          function N(t, e) {
            return (V(t) ? t.changedTouches[0] : t)["page" + w(e ? "Y" : "X")];
          }
          function V(t) {
            return "undefined" != typeof TouchEvent && t instanceof TouchEvent;
          }
          function W() {
            return c;
          }
          function U(t) {
            u = t;
          }
          return {
            mount: function t() {
              (y(C, ec, r, ev),
                y(C, eh, r, ev),
                y(C, ed, P, ev),
                y(C, "click", D, { capture: !0 }),
                y(C, "dragstart", F),
                f([tc, tv], B));
            },
            disable: U,
            isDragging: W,
          };
        },
        Keyboard: function t(e, i, s) {
          var r,
            o,
            a = tL(e),
            l = a.on,
            d = a.bind,
            c = a.unbind,
            h = e.root,
            u = i.Direction.resolve;
          function p() {
            var t = s.keyboard;
            t && d((r = "global" === t ? window : h), eb, y);
          }
          function m() {
            c(r, eb);
          }
          function f(t) {
            o = t;
          }
          function v() {
            var t = o;
            ((o = !0),
              n(function () {
                o = t;
              }));
          }
          function y(t) {
            if (!o) {
              var i = eg(t);
              i === u(t8) ? e.go("<") : i === u(tA) && e.go(">");
            }
          }
          return {
            mount: function t() {
              (p(), l(tv, m), l(tv, p), l(tu, v));
            },
            destroy: m,
            disable: f,
          };
        },
        LazyLoad: function t(i, n, r) {
          var o = tL(i),
            a = o.on,
            l = o.off,
            d = o.bind,
            c = o.emit,
            h = "sequential" === r.lazyLoad,
            u = [tp, t$],
            p = [];
          function m() {
            (e(p),
              n.Slides.forEach(function (t) {
                W(t.slide, eE).forEach(function (e) {
                  var i = H(e, e$),
                    s = H(e, eS);
                  if (i !== e.src || s !== e.srcset) {
                    var n = r.classes.spinner,
                      o = e.parentElement,
                      a = x(o, "." + n) || P("span", n, o);
                    (p.push([e, t, a]), e.src || q(e, "none"));
                  }
                });
              }),
              h ? g() : (l(u), a(u, f), f()));
          }
          function f() {
            (p = p.filter(function (t) {
              var e = r.perPage * ((r.preloadPages || 1) + 1) - 1;
              return !t[1].isWithin(i.index, e) || v(t);
            })).length || l(u);
          }
          function v(t) {
            var e = t[0];
            ($(t[1].slide, er),
              d(e, "load error", s(y, t)),
              B(e, "src", H(e, e$)),
              B(e, "srcset", H(e, eS)),
              M(e, e$),
              M(e, eS));
          }
          function y(t, e) {
            var i = t[0],
              s = t[1];
            (U(s.slide, er), "error" !== e.type && (z(t[2]), q(i, ""), c(tx, i, s), c(ty)), h && g());
          }
          function g() {
            p.length && v(p.shift());
          }
          return {
            mount: function t() {
              r.lazyLoad && (m(), a(tf, m));
            },
            destroy: s(e, p),
            check: f,
          };
        },
        Pagination: function t(n, r, o) {
          var a,
            l,
            d = tL(n),
            c = d.on,
            h = d.emit,
            u = d.bind,
            p = r.Slides,
            m = r.Elements,
            f = r.Controller,
            v = f.hasFocus,
            y = f.getIndex,
            g = f.go,
            b = r.Direction.resolve,
            S = m.pagination,
            E = [];
          function k() {
            (C(), c([tv, tf, "ei"], k));
            var t = o.pagination;
            (S && q(S, t ? "" : "none"),
              t &&
                (c([tu, tb, t$], A),
                (function t() {
                  var e = n.length,
                    i = o.classes,
                    r = o.i18n,
                    d = o.perPage,
                    c = v() ? f.getEnd() + 1 : tt(e / d);
                  ((a = S || P("ul", i.pagination, m.track.parentElement)),
                    $(a, (l = t5 + "--" + w())),
                    B(a, tP, "tablist"),
                    B(a, tR, r.select),
                    B(a, tF, "ttb" === w() ? "vertical" : ""));
                  for (var h = 0; h < c; h++) {
                    var y = P("li", null, a),
                      g = P("button", { class: i.page, type: "button" }, y),
                      b = p.getIn(h).map(function (t) {
                        return t.slide.id;
                      }),
                      k = !v() && d > 1 ? r.pageX : r.slideX;
                    (u(g, "click", s(x, h)),
                      o.paginationKeyboard && u(g, "keydown", s(L, h)),
                      B(y, tP, "presentation"),
                      B(g, tP, "tab"),
                      B(g, tD, b.join(" ")),
                      B(g, tR, to(k, h + 1)),
                      B(g, tI, -1),
                      E.push({ li: y, button: g, page: h }));
                  }
                })(),
                A(),
                h("pagination:mounted", { list: a, items: E }, _(n.index))));
          }
          function C() {
            (a && (z(S ? i(a.children) : a), U(a, l), e(E), (a = null)), d.destroy());
          }
          function x(t) {
            g(">" + t, !0);
          }
          function L(t, e) {
            var i = E.length,
              s = eg(e),
              n = w(),
              r = -1;
            s === b(tA, !1, n)
              ? (r = ++t % i)
              : s === b(t8, !1, n)
                ? (r = (--t + i) % i)
                : "Home" === s
                  ? (r = 0)
                  : "End" === s && (r = i - 1);
            var o = E[r];
            o && (D(o.button), g(">" + r), F(e, !0));
          }
          function w() {
            return o.paginationDirection || o.direction;
          }
          function _(t) {
            return E[f.toPage(t)];
          }
          function A() {
            var t = _(y(!0)),
              e = _(y());
            if (t) {
              var i = t.button;
              (U(i, ee), M(i, tO), B(i, tI, -1));
            }
            if (e) {
              var s = e.button;
              ($(s, ee), B(s, tO, !0), B(s, tI, ""));
            }
            h("pagination:updated", { list: a, items: E }, t, e);
          }
          return { items: E, mount: k, destroy: C, getAt: _, update: A };
        },
        Sync: function t(i, n, r) {
          var o = r.isNavigation,
            a = r.slideFocus,
            l = [];
          function d() {
            var t, e;
            (i.splides.forEach(function (t) {
              t.isParent || (h(i, t.splide), h(t.splide, i));
            }),
              o && ((t = tL(i)), (e = t.on), e(tm, m), e("sk", f), e([tc, tv], p), l.push(t), t.emit(tE, i.splides)));
          }
          function c() {
            (l.forEach(function (t) {
              t.destroy();
            }),
              e(l));
          }
          function h(t, e) {
            var i = tL(t);
            (i.on(tu, function (t, i, s) {
              e.go(e.is(ep) ? s : t);
            }),
              l.push(i));
          }
          function p() {
            B(n.Elements.list, tF, "ttb" === r.direction ? "vertical" : "");
          }
          function m(t) {
            i.go(t.index);
          }
          function f(t, e) {
            y(ek, eg(e)) && (m(t), F(e));
          }
          return {
            setup: s(n.Media.set, { slideFocus: u(a) ? o : a }, !0),
            mount: d,
            destroy: c,
            remount: function t() {
              (c(), d());
            },
          };
        },
        Wheel: function t(e, i, s) {
          var n = tL(e).bind,
            r = 0;
          function o(t) {
            if (t.cancelable) {
              var n,
                o = t.deltaY,
                a = o < 0,
                l = X(t),
                d = s.wheelMinThreshold || 0,
                c = s.wheelSleep || 0;
              (te(o) > d && l - r > c && (e.go(a ? "<" : ">"), (r = l)),
                (n = a),
                (!s.releaseWheel || e.state.is(4) || -1 !== i.Controller.getAdjacent(n)) && F(t));
            }
          }
          return {
            mount: function t() {
              s.wheel && n(i.Elements.track, "wheel", o, ev);
            },
          };
        },
        Live: function t(e, i, n) {
          var r = tL(e).on,
            o = i.Elements.track,
            a = n.live && !n.isNavigation,
            l = P("span", et),
            d = tw(90, s(c, !1));
          function c(t) {
            (B(o, t9, t), t ? (S(o, l), d.start()) : (z(l), d.cancel()));
          }
          function h(t) {
            a && B(o, tW, t ? "off" : "polite");
          }
          return {
            mount: function t() {
              a &&
                (h(!i.Autoplay.isPaused()),
                B(o, t0, !0),
                (l.textContent = "..."),
                r(tk, s(h, !0)),
                r(tC, s(h, !1)),
                r([tp, t$], s(c, !0)));
            },
            disable: h,
            destroy: function t() {
              (M(o, [tW, t0, t9]), z(l));
            },
          };
        },
      }),
      ex = {
        type: "slide",
        role: "region",
        speed: 400,
        perPage: 1,
        cloneStatus: !0,
        arrows: !0,
        pagination: !0,
        paginationKeyboard: !0,
        interval: 5e3,
        pauseOnHover: !0,
        pauseOnFocus: !0,
        resetProgress: !0,
        easing: "cubic-bezier(0.25, 1, 0.5, 1)",
        drag: !0,
        direction: "ltr",
        trimSpace: !0,
        focusableNodes: "a, button, textarea, input, select, iframe",
        live: !0,
        classes: {
          slide: tX,
          clone: tG,
          arrows: tY,
          arrow: t6,
          prev: t7,
          next: tK,
          pagination: t5,
          page: tQ,
          spinner: tU + "spinner",
        },
        i18n: {
          prev: "Previous slide",
          next: "Next slide",
          first: "Go to first slide",
          last: "Go to last slide",
          slideX: "Go to slide %s",
          pageX: "Go to page %s",
          play: "Start autoplay",
          pause: "Pause autoplay",
          carousel: "carousel",
          slide: "slide",
          select: "Select a slide to show",
          slideLabel: "%s of %s",
        },
        reducedMotion: { speed: 0, rewindSpeed: 0, autoplay: "pause" },
      };
    function eL(t, e, i) {
      var s = e.Slides;
      function o() {
        s.forEach(function (t) {
          t.style("transform", "translateX(-" + 100 * t.index + "%)");
        });
      }
      return {
        mount: function e() {
          tL(t).on([tc, tf], o);
        },
        start: function t(e, r) {
          (s.style("transition", "opacity " + i.speed + "ms " + i.easing), n(r));
        },
        cancel: r,
      };
    }
    function ew(t, e, i) {
      var n,
        r = e.Move,
        o = e.Controller,
        a = e.Scroll,
        l = e.Elements.list,
        d = s(I, l, "transition");
      function c() {
        (d(""), a.cancel());
      }
      return {
        mount: function e() {
          tL(t).bind(l, "transitionend", function (t) {
            t.target === l && n && (c(), n());
          });
        },
        start: function e(s, l) {
          var c = r.toPosition(s, !0),
            h = r.getPosition(),
            u = (function e(s) {
              var n = i.rewindSpeed;
              if (t.is(eu) && n) {
                var r = o.getIndex(!0),
                  a = o.getEnd();
                if ((0 === r && s >= a) || (r >= a && 0 === s)) return n;
              }
              return i.speed;
            })(s);
          te(c - h) >= 1 && u >= 1
            ? i.useScroll
              ? a.scroll(c, u, !1, l)
              : (d("transform " + u + "ms " + i.easing), r.translate(c, !0), (n = l))
            : (r.jump(s), l());
        },
        cancel: c,
      };
    }
    var e_ = (function () {
      function t(e, i) {
        ((this.event = tL()),
          (this.Components = {}),
          (this.state = (function t(e) {
            var i = 1;
            function s(t) {
              i = t;
            }
            return {
              set: s,
              is: function t(e) {
                return y(f(e), i);
              },
            };
          })(1)),
          (this.splides = []),
          (this._o = {}),
          (this._E = {}));
        var s = h(e) ? V(document, e) : e;
        (K(s, s + " is invalid."),
          (this.root = s),
          (i = A({ label: H(s, tR) || "", labelledby: H(s, tz) || "" }, ex, t.defaults, i || {})));
        try {
          A(i, JSON.parse(H(s, Y)));
        } catch (n) {
          K(!1, "Invalid JSON");
        }
        this._o = Object.create(A({}, i));
      }
      var s = t.prototype;
      return (
        (s.mount = function t(e, i) {
          var s = this,
            n = this.state,
            r = this.Components;
          (K(n.is([1, 7]), "Already mounted!"),
            n.set(1),
            (this._C = r),
            (this._T = i || this._T || (this.is(em) ? eL : ew)),
            (this._E = e || this._E));
          var o = _({}, eC, this._E, { Transition: this._T });
          return (
            w(o, function (t, e) {
              var i = t(s, r, s._o);
              ((r[e] = i), i.setup && i.setup());
            }),
            w(r, function (t) {
              t.mount && t.mount();
            }),
            this.emit(tc),
            $(this.root, "is-initialized"),
            n.set(3),
            this.emit(th),
            this
          );
        }),
        (s.sync = function t(e) {
          return (
            this.splides.push({ splide: e }),
            e.splides.push({ splide: this, isParent: !0 }),
            this.state.is(3) && (this._C.Sync.remount(), e.Components.Sync.remount()),
            this
          );
        }),
        (s.go = function t(e) {
          return (this._C.Controller.go(e), this);
        }),
        (s.on = function t(e, i) {
          return (this.event.on(e, i), this);
        }),
        (s.off = function t(e) {
          return (this.event.off(e), this);
        }),
        (s.emit = function t(e) {
          var s;
          return ((s = this.event).emit.apply(s, [e].concat(i(arguments, 1))), this);
        }),
        (s.add = function t(e, i) {
          return (this._C.Slides.add(e, i), this);
        }),
        (s.remove = function t(e) {
          return (this._C.Slides.remove(e), this);
        }),
        (s.is = function t(e) {
          return this._o.type === e;
        }),
        (s.refresh = function t() {
          return (this.emit(tf), this);
        }),
        (s.destroy = function t(i) {
          void 0 === i && (i = !0);
          var s = this.event,
            n = this.state;
          return (
            n.is(1)
              ? tL(this).on(th, this.destroy.bind(this, i))
              : (w(
                  this._C,
                  function (t) {
                    t.destroy && t.destroy(i);
                  },
                  !0,
                ),
                s.emit(tS),
                s.destroy(),
                i && e(this.splides),
                n.set(7)),
            this
          );
        }),
        _createClass(t, [
          {
            key: "options",
            get: function t() {
              return this._o;
            },
            set: function t(e) {
              this._C.Media.set(e, !0, !0);
            },
          },
          {
            key: "length",
            get: function t() {
              return this._C.Slides.getLength(!0);
            },
          },
          {
            key: "index",
            get: function t() {
              return this._C.Controller.getIndex();
            },
          },
        ]),
        t
      );
    })();
    return (
      (e_.defaults = {}),
      (e_.STATES = { CREATED: 1, MOUNTED: 2, IDLE: 3, MOVING: 4, SCROLLING: 5, DRAGGING: 6, DESTROYED: 7 }),
      e_
    );
  });
class SplideComponent extends HTMLElement {
  constructor() {
    super();
    this.sliderContainer = this.querySelector(".splide");
    document.addEventListener("shopify:section:load", () => {
      this.initSlider();
    });
  }

  connectedCallback() {
    this.initSlider();
  }

  getIntegerOption(name, fallback) {
    const value = parseInt(this.dataset[name]);
    return this.dataset[name] && !isNaN(value) ? value : fallback;
  }

  initSlider() {
    this.type = this.dataset.type || "slide";
    this.typeMobile = this.dataset.typeMobile || this.type;
    this.direction = this.dataset.direction || defaultDirection;
    this.rewind = this.type === "fade";
    this.autoplay = this.dataset.autoplay === "true";
    this.autoplaySpeed = this.getIntegerOption("autoplaySpeed", 5) * 1000;
    this.drag = this.dataset.drag !== "false" && (this.dataset.drag !== "free" || "free");
    this.focus = this.dataset.focus || 0;
    this.trimSpace = this.dataset.trimSpace !== "false";
    this.arrows = this.dataset.arrows !== "false";
    this.arrowsColor = this.dataset.arrowsColor ? ` color-${this.dataset.arrowsColor}` : "";
    this.pagination = this.dataset.pagination !== "false";
    this.omitEnd = this.dataset.omitEnd !== "false";
    this.dotsColor = this.dataset.dotsColor ? ` color-${this.dataset.dotsColor} dots-custom-color` : "";
    this.slidesDesktop = this.getIntegerOption("slidesDesktop", 3);
    this.autoWidth = this.dataset.autoWidth === "true";
    this.slidesMobile = this.getIntegerOption("slidesMobile", 1);
    this.perMoveDesktop = this.getIntegerOption("perMoveDesktop", 1);
    this.perMoveMobile = this.getIntegerOption("perMoveMobile", 1);
    this.gapDesktop = this.dataset.gapDesktop ? parseInt(this.dataset.gapDesktop) : 30;
    this.gapMobile = this.dataset.gapMobile ? parseInt(this.dataset.gapMobile) : 15;
    this.paddingCalcDesktop = this.dataset.paddingCalcDesktop === "true";
    this.rightPaddingDesktop = parseInt(this.dataset.sidePaddingDesktop) || 0;
    this.leftPaddingDesktop = this.dataset.paddingCalcDesktop ? 0 : this.rightPaddingDesktop;
    this.paddingCalcMobile = this.dataset.paddingCalcMobile === "true";
    this.rightPaddingMobile = parseInt(this.dataset.sidePaddingMobile) || 0;
    this.leftPaddingMobile = this.paddingCalcMobile ? 0 : this.rightPaddingMobile;
    this.destroyDesktop = this.dataset.destroyDesktop === "true";
    this.destroyMobile = this.dataset.destroyMobile === "true";

    this.config = {
      type: this.type,
      direction: this.direction,
      rewind: this.rewind,
      autoplay: this.autoplay,
      interval: this.autoplaySpeed,
      drag: this.drag,
      focus: this.focus,
      trimSpace: this.trimSpace,
      arrows: this.arrows,
      pagination: this.pagination,
      omitEnd: this.omitEnd,
      perPage: this.slidesDesktop,
      perMove: this.perMoveDesktop,
      autoWidth: this.autoWidth,
      gap: this.gapDesktop,
      paddingCalc: this.paddingCalcDesktop,
      padding: { left: this.leftPaddingDesktop, right: this.rightPaddingDesktop },
      destroy: this.destroyDesktop,
      classes: {
        arrow: `splide__arrow${this.arrowsColor}`,
        page: `splide__pagination__page${this.dotsColor}`,
      },
      easing: "cubic-bezier(0.25, 1, 0.5, 1)",
      breakpoints: {
        749: {
          omitEnd: this.omitEnd,
          type: this.typeMobile,
          perPage: this.slidesMobile,
          perMove: this.perMoveMobile,
          gap: this.gapMobile,
          paddingCalc: this.paddingCalcMobile,
          padding: { left: this.leftPaddingMobile, right: this.rightPaddingMobile },
          destroy: this.destroyMobile,
        },
      },
    };

    const splide = new Splide(this.sliderContainer, this.config);
    splide.on("mounted", () => {
      const activeIndex = splide.index;
      const activeSlide = splide.Components.Elements.slides[activeIndex];

      if (activeSlide) {
        const image = activeSlide.querySelector("img");

        if (image) {
          if (image.complete) {
            activeSlide.classList.add("is-instant-active");
            this.setActiveSlideHeight(activeSlide);
          } else {
            image.addEventListener("load", () => {
              activeSlide.classList.add("is-instant-active");
              this.setActiveSlideHeight(activeSlide);
            });
          }
        } else {
          activeSlide.classList.add("is-instant-active");
          this.setActiveSlideHeight(activeSlide);
        }
      }

      const debouncedResize = debounce(() => {
        const activeSlide = splide.Components.Elements.slides[splide.index];
        this.setActiveSlideHeight(activeSlide);
      }, 200);
      window.addEventListener("resize", debouncedResize);
    });

    splide.on("move", () => {
      const activeIndex = splide.index;
      const slides = splide.Components.Elements.slides;

      if (slides) {
        const activeSlide = slides[activeIndex];
        if (activeSlide) {
          slides.forEach((slide) => slide.classList.remove("is-instant-active"));
          activeSlide.classList.add("is-instant-active");
          this.setActiveSlideHeight(activeSlide);
        }
      }
    });

    if (this.dataset.pauseVideos === "true") {
      splide.on("hidden", (slideComponent) => {
        const videoContainer = slideComponent.slide.querySelector("internal-video");
        if (!videoContainer) return;

        const inactiveAction = videoContainer.dataset.actionOnInactive;
        if (inactiveAction === "pause") {
          videoContainer.video.pause();
          videoContainer.classList.remove("internal-video--playing");
        } else if (inactiveAction === "mute") {
          videoContainer.video.muted = true;
          videoContainer.classList.add("internal-video--muted");
        }
      });
    }

    splide.mount();
  }

  setActiveSlideHeight(slide) {
    if (slide) {
      const height = slide.offsetHeight;
      this.style.setProperty("--active-slide-height", `${height}px`);
    }
  }
}
customElements.define("splide-component", SplideComponent);
class DetailsDisclosure extends HTMLElement {
  constructor() {
    super();
    this.mainDetailsToggle = this.querySelector("details");
    this.content = this.mainDetailsToggle.querySelector("summary").nextElementSibling;
    this.mainDetailsToggle.addEventListener("focusout", this.onFocusOut.bind(this));
    this.mainDetailsToggle.addEventListener("toggle", this.onToggle.bind(this));
  }

  onFocusOut() {
    setTimeout(() => {
      if (!this.contains(document.activeElement)) {
        this.close();
      }
    });
  }

  onToggle() {
    if (!this.animations) {
      this.animations = this.content.getAnimations();
    }

    if (this.mainDetailsToggle.hasAttribute("open")) {
      this.animations.forEach((animation) => animation.play());
    } else {
      this.animations.forEach((animation) => animation.cancel());
    }
  }

  close() {
    this.mainDetailsToggle.removeAttribute("open");
    this.mainDetailsToggle.querySelector("summary").setAttribute("aria-expanded", false);
  }
}
customElements.define("details-disclosure", DetailsDisclosure);
class HeaderMenu extends DetailsDisclosure {
  constructor() {
    super();
    this.header = document.querySelector(".header-wrapper");
  }

  onToggle() {
    if (!this.header) return;

    this.header.preventHide = this.mainDetailsToggle.open;

    if (document.documentElement.style.getPropertyValue("--header-bottom-position-desktop") === "") {
      document.documentElement.style.setProperty(
        "--header-bottom-position-desktop",
        `${Math.floor(this.header.getBoundingClientRect().bottom)}px`,
      );
    }
  }
}
customElements.define("header-menu", HeaderMenu);
class DetailsModal extends HTMLElement {
  constructor() {
    super();
    this.detailsContainer = this.querySelector("details");
    this.summaryToggle = this.querySelector("summary");
    this.detailsContainer.addEventListener("keyup", (event) => {
      if (event.code.toUpperCase() === "ESCAPE") {
        this.close();
      }
    });
    this.summaryToggle.addEventListener("click", this.onSummaryClick.bind(this));
    this.querySelector('button[type="button"]').addEventListener("click", this.close.bind(this));
    this.summaryToggle.setAttribute("role", "button");
  }

  isOpen() {
    return this.detailsContainer.hasAttribute("open");
  }

  onSummaryClick(event) {
    event.preventDefault();

    if (event.target.closest("details").hasAttribute("open")) {
      this.close();
    } else {
      this.open(event);
    }
  }

  onBodyClick(event) {
    if (!this.contains(event.target) || event.target.classList.contains("modal-overlay")) {
      this.close(false);
    }
  }

  open(event) {
    this.onBodyClickEvent = this.onBodyClickEvent || this.onBodyClick.bind(this);
    event.target.closest("details").setAttribute("open", true);
    document.body.addEventListener("click", this.onBodyClickEvent);
    document.body.classList.add("overflow-hidden");

    if (typeof trapFocus == "function") {
      trapFocus(
        this.detailsContainer.querySelector('[tabindex="-1"]'),
        this.detailsContainer.querySelector('input:not([type="hidden"])'),
      );
    }
  }

  close(shouldReturnFocus = true) {
    if (typeof removeTrapFocus == "function") {
      removeTrapFocus(shouldReturnFocus ? this.summaryToggle : null);
    }

    this.detailsContainer.removeAttribute("open");
    document.body.removeEventListener("click", this.onBodyClickEvent);
    document.body.classList.remove("overflow-hidden");
  }
}
customElements.define("details-modal", DetailsModal);
let hotspotButtons = [];
function registerHotspotButton(button) {
  hotspotButtons.push(button);
}
function unregisterHotspotButton(button) {
  const index = hotspotButtons.indexOf(button);
  if (index !== -1) {
    hotspotButtons.splice(index, 1);
  }
}
document.addEventListener("mousedown", function (event) {
  for (const button of hotspotButtons) {
    if (button.dataset.open === "true" && !button.contains(event.target)) {
      button.closeModal();
    }
  }
});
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
customElements.define("hotspot-button", HotspotButton);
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
customElements.define("parallax-hero", ParallaxHero);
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
customElements.define("content-tabs", ContentTabs);
class InstaStories extends HTMLElement {
  constructor() {
    super();
    this.openButtons = this.querySelectorAll(".insta-story-open-btn");
    this.openButtonsOverflowContainer = this.querySelector(".insta-stories__open-buttons-container");
    this.openButtonsContainer = this.querySelector(".insta-stories__open-buttons");
    this.openBtnsPrev = this.querySelector(".insta-stories__open-btns-prev");
    this.openBtnsNext = this.querySelector(".insta-stories__open-btns-next");
    this.closeButtons = this.querySelectorAll(".insta-stories__close-button");
    this.modal = this.querySelector(".insta-stories__modal");
    this.modalOpen = false;
    this.slider = this.querySelector(".insta-stories__slider");
    this.stories = this.querySelectorAll(".insta-story");
    this.prevBtns = this.querySelectorAll(".insta-story__prev");
    this.nextBtns = this.querySelectorAll(".insta-story__next");
    this.slideBtns = this.querySelectorAll(".insta-story__slide-btn");
    this.activeIndex = 0;
    this.activeStory = this.stories[this.activeIndex];
    this.lastIndex = parseInt(this.dataset.lastIndex);
    this.pauseResumeBtns = this.querySelectorAll(".insta-story__pause-resume-btn");
    this.isPaused = false;
    this.volumeBtns = this.querySelectorAll(".insta-story__volume-btn");
    this.isMuted = true;

    this.initStories();
    this.initButtonsSlider();

    this.openButtons.forEach((button) => {
      button.addEventListener("click", this.openModal.bind(this));
    });
    this.closeButtons.forEach((button) => {
      button.addEventListener("click", this.closeModal.bind(this));
    });
    this.prevBtns.forEach((button) => {
      button.addEventListener("click", this.storyPrevBtnClick.bind(this));
    });
    this.nextBtns.forEach((button) => {
      button.addEventListener("click", this.storyNextBtnClick.bind(this));
    });
    this.slideBtns.forEach((button) => {
      button.addEventListener("click", this.slideBtnClick.bind(this));
    });
    this.pauseResumeBtns.forEach((button) => {
      button.addEventListener("click", this.togglePauseResume.bind(this));
    });
    this.volumeBtns.forEach((button) => {
      button.addEventListener("click", this.toggleIsMuted.bind(this));
    });

    this.slider.addEventListener("touchstart", this.touchStartHandler.bind(this));
    this.slider.addEventListener("touchend", this.touchEndHandler.bind(this));

    document.addEventListener("keydown", (event) => {
      if (!this.modalOpen) return;

      switch (event.key) {
        case "Escape":
          this.closeModal();
          break;
        case "ArrowLeft":
          this.storyPrevBtnClick();
          break;
        case "ArrowRight":
          this.storyNextBtnClick();
          break;
      }
    });

    if (Shopify.designMode) {
      document.addEventListener("shopify:section:load", () => {
        this.initStories();
        this.initButtonsSlider();
      });
      document.addEventListener("shopify:section:reorder", () => {
        this.initStories();
        this.initButtonsSlider();
      });
    }
  }

  autoplay() {
    const activeMediaIndex = parseInt(this.activeStory.dataset.activeMediaIndex);
    const activeMedia = this.activeStory.querySelectorAll(".insta-story__media")[activeMediaIndex];
    const duration = 1000 * parseInt(activeMedia.getAttribute("data-duration"));

    this.updateProgressBars(activeMediaIndex);
    this.autoplayStartTime = Date.now();
    this.autoplayTimeout = setTimeout(() => {
      this.storyNextBtnClick();
    }, duration);
  }

  storyPrevBtnClick() {
    const activeStory = this.activeStory;
    if (activeStory.dataset.activeMediaIndex === "0") {
      this.changeActiveStory(this.activeIndex - 1);
    } else {
      this.changeActiveMedia(parseInt(activeStory.dataset.activeMediaIndex) - 1);
    }
  }

  storyNextBtnClick() {
    const activeStory = this.activeStory;
    if (activeStory.dataset.activeMediaIndex === activeStory.dataset.lastMediaIndex) {
      this.changeActiveStory(this.activeIndex + 1);
    } else {
      this.changeActiveMedia(parseInt(activeStory.dataset.activeMediaIndex) + 1);
    }
  }

  slideBtnClick(event) {
    const storyIndex = parseInt(event.currentTarget.dataset.index);
    this.changeActiveStory(storyIndex);
  }

  changeActiveStory(storyIndex) {
    clearTimeout(this.autoplayTimeout);
    if (storyIndex > this.lastIndex || storyIndex < 0) return;

    const previousStory = this.stories[this.activeIndex];
    previousStory.classList.remove("internal-video--loading");

    const previousMediaIndex = parseInt(previousStory.dataset.activeMediaIndex);
    if (previousStory.dataset.played === "true" || previousMediaIndex > 0) {
      const previousProgressItem = previousStory.querySelectorAll(".insta-story__progress-item")[previousMediaIndex];
      if (previousProgressItem) {
        previousProgressItem.classList.remove("insta-story__progress-item--active");
        if (storyIndex > this.activeIndex) {
          previousProgressItem.classList.add("insta-story__progress-item--completed");
        }
      }
    }

    const previousMedia = previousStory.querySelectorAll(".insta-story__media")[previousMediaIndex];
    if (previousMedia && previousMedia.getAttribute("data-type") === "video") {
      const video = previousMedia.querySelector("video");
      if (video) {
        video.pause();
        if (!this.isPaused || this.bufferPaused) {
          video.currentTime = 0;
        }
      }
    }

    this.activeIndex = storyIndex;
    this.activeStory = this.stories[this.activeIndex];
    this.stories.forEach((story) => {
      story.classList.remove("insta-story--active");
    });
    this.activeStory.classList.add("insta-story--active");
    this.activeStory.classList.remove("internal-video--loading");
    this.activeStory.dataset.played = "true";
    this.slider.style.transform = `translateX(calc(var(--story-width) * ${this.activeIndex * (isRtl ? 1 : -1)}))`;

    const activeMediaIndex = parseInt(this.activeStory.dataset.activeMediaIndex, 10);
    this.changeActiveMedia(activeMediaIndex);
    this.updateProgressBars(activeMediaIndex);
  }

  changeActiveMedia(mediaIndex) {
    if (this.bufferPaused && this.isPaused) {
      this.resumeStory();
    }

    clearTimeout(this.autoplayTimeout);
    if (mediaIndex < 0) return;

    const activeStory = this.activeStory;
    const lastMediaIndex = parseInt(activeStory.dataset.lastMediaIndex);
    if (mediaIndex > lastMediaIndex) return;

    if (this.currentVideoEl) {
      this.currentVideoEl.removeEventListener("waiting", this._onBuffer);
      this.currentVideoEl.removeEventListener("playing", this._onResume);
      this.currentVideoEl = null;
    }

    activeStory.dataset.activeMediaIndex = mediaIndex;

    const mediaItems = activeStory.querySelectorAll(".insta-story__media");
    for (let index = 0; index < mediaItems.length; index++) {
      const mediaItem = mediaItems[index];
      const video = mediaItem.querySelector("video");

      if (index === mediaIndex) {
        mediaItem.style.display = "block";

        if (mediaItem.getAttribute("data-type") === "video" && video) {
          if (!this.isPaused) {
            video.play();
          }

          this._onBuffer = () => {
            if (!this.isPaused) {
              this.pauseStory(true);
            }
            this.bufferPaused = true;
            activeStory.classList.add("internal-video--loading");
          };
          this._onResume = () => {
            if (this.isPaused) {
              this.resumeStory();
            }
            this.bufferPaused = false;
            activeStory.classList.remove("internal-video--loading");
          };
          video.addEventListener("waiting", this._onBuffer);
          video.addEventListener("playing", this._onResume);
          this.currentVideoEl = video;
        }

        activeStory.querySelector(".insta-story__time-posted").innerHTML = mediaItem.dataset.timePosted;
      } else {
        mediaItem.style.display = "";

        if (mediaItem.getAttribute("data-type") === "video" && video) {
          video.pause();
          if (!this.isPaused || this.bufferPaused) {
            video.currentTime = 0;
          }
        }
      }
    }

    this.updateProgressBars(mediaIndex);
    if (!this.isPaused) {
      this.autoplay();
    }

    const previousButtons = activeStory.querySelectorAll(".insta-story__prev");
    const nextButtons = activeStory.querySelectorAll(".insta-story__next");
    previousButtons.forEach((button) => {
      button.toggleAttribute("disabled", this.activeIndex === 0 && mediaIndex === 0);
    });
    nextButtons.forEach((button) => {
      button.toggleAttribute("disabled", this.activeIndex === this.lastIndex && mediaIndex === lastMediaIndex);
    });
  }

  updateProgressBars(activeMediaIndex) {
    const progressItems = this.activeStory.querySelectorAll(".insta-story__progress-item");
    progressItems.forEach((progressItem, index) => {
      progressItem.classList.remove("insta-story__progress-item--completed", "insta-story__progress-item--active");
      if (index < activeMediaIndex) {
        progressItem.classList.add("insta-story__progress-item--completed");
      } else if (index === activeMediaIndex) {
        progressItem.classList.add("insta-story__progress-item--active");
      }
    });
  }

  openModal(event) {
    window.scrollBy(0, -1);
    this.modal.dataset.open = "true";
    this.modalOpen = true;
    document.body.classList.add("overflow-hidden");
    this.changeActiveStory(parseInt(event.currentTarget.dataset.index));
  }

  closeModal() {
    this.querySelectorAll("video").forEach((video) => {
      video.pause();
    });
    this.modal.dataset.open = "false";
    this.modalOpen = false;
    document.body.classList.remove("overflow-hidden");
    clearTimeout(this.autoplayTimeout);
  }

  initButtonsSlider() {
    if (this.openButtonsOverflowContainer.clientWidth > this.openButtonsContainer.clientWidth) return;

    const isTouchDevice = () => "ontouchstart" in window || navigator.maxTouchPoints;
    let touchStartX;
    let currentTranslateX = 0;
    let lastTranslateX = 0;
    const setTranslateX = (value) => {
      this.openButtonsContainer.style.transform = `translateX(${value}px)`;
      currentTranslateX = value;
    };

    this.openButtonsOverflowContainer.addEventListener("touchstart", (event) => {
      this.isDragging = true;
      touchStartX = event.touches[0].clientX - lastTranslateX;
    });
    this.openButtonsOverflowContainer.addEventListener("touchmove", (event) => {
      if (!this.isDragging) return;

      const touchX = event.touches[0].clientX;
      const nextTranslateX = touchX - touchStartX;
      if (
        nextTranslateX < 0 &&
        Math.abs(nextTranslateX) <= this.openButtonsContainer.offsetWidth - this.openButtonsOverflowContainer.offsetWidth
      ) {
        setTranslateX(nextTranslateX);
      }
    });
    this.openButtonsOverflowContainer.addEventListener("touchend", () => {
      this.isDragging = false;
      lastTranslateX = currentTranslateX;
    });

    const buttonWidth = parseFloat(getComputedStyle(this.openButtons[0]).width);
    const columnGap = parseFloat(getComputedStyle(this.openButtonsContainer).columnGap);
    const getScrollAmount = () => {
      const buttonsPerPage = Math.floor(this.openButtonsOverflowContainer.clientWidth / (buttonWidth + columnGap));
      return (buttonsPerPage - 1) * (buttonWidth + columnGap);
    };
    const directionMultiplier = isRtl ? -1 : 1;
    const updateButtons = () => {
      const scrollLeft = this.openButtonsOverflowContainer.scrollLeft * directionMultiplier;
      this.openBtnsPrev.style.display = scrollLeft <= 0 ? "none" : "grid";
      this.openBtnsNext.style.display =
        scrollLeft > this.openButtonsOverflowContainer.scrollWidth - this.openButtonsContainer.clientWidth
          ? "none"
          : "grid";
    };

    this.openBtnsPrev.addEventListener("click", () => {
      this.openButtonsOverflowContainer.scrollBy({
        left: -getScrollAmount() * directionMultiplier,
        behavior: "smooth",
      });
      setTimeout(updateButtons, 300);
    });
    this.openBtnsNext.addEventListener("click", () => {
      this.openButtonsOverflowContainer.scrollBy({
        left: getScrollAmount() * directionMultiplier,
        behavior: "smooth",
      });
      setTimeout(updateButtons, 300);
    });

    updateButtons();
    if (isTouchDevice()) {
      this.openBtnsPrev.style.display = "none";
      this.openBtnsNext.style.display = "none";
    }

    window.addEventListener(
      "resize",
      debounce(() => {
        if (this.openButtonsOverflowContainer.clientWidth <= this.openButtonsContainer.clientWidth) {
          if (isTouchDevice()) {
            this.openBtnsPrev.style.display = "none";
            this.openBtnsNext.style.display = "none";
          } else {
            updateButtons();
          }
        } else {
          this.openBtnsPrev.style.display = "none";
          this.openBtnsNext.style.display = "none";
        }
      }, 250),
    );
  }

  initStories() {
    this.stories.forEach((story) => {
      const mediaItems = story.querySelectorAll(".insta-story__media");
      story.dataset.lastMediaIndex = mediaItems.length - 1;
      story.dataset.played = "false";

      const progress = story.querySelector(".insta-story__progress");
      for (let index = 0; index < mediaItems.length; index++) {
        const duration = mediaItems[index].getAttribute("data-duration");
        const progressItem = document.createElement("span");
        progressItem.className = "insta-story__progress-item";
        progressItem.style.setProperty("--duration", `${duration}s`);

        const progressBar = document.createElement("span");
        progressBar.className = "insta-story__progress-bar";
        progressItem.appendChild(progressBar);
        progress.appendChild(progressItem);
      }

      const activeMediaIndex = parseInt(story.dataset.activeMediaIndex);
      if (mediaItems[activeMediaIndex]) {
        mediaItems[activeMediaIndex].style.display = "block";
      }
    });
  }

  togglePauseResume(event) {
    const isPaused = event.currentTarget.getAttribute("data-paused") === "true";
    if (isPaused) {
      this.resumeStory();
    } else {
      this.pauseStory();
    }

    this.pauseResumeBtns.forEach((button) => {
      button.setAttribute("data-paused", isPaused ? "false" : "true");
    });
  }

  pauseStory(isBufferPause = false) {
    this.isPaused = true;
    const activeMedia =
      this.activeStory.querySelectorAll(".insta-story__media")[parseInt(this.activeStory.dataset.activeMediaIndex)];
    const duration = 1000 * parseInt(activeMedia.getAttribute("data-duration"));

    this.remainingTime = duration - (Date.now() - this.autoplayStartTime);
    clearTimeout(this.autoplayTimeout);

    if (activeMedia.getAttribute("data-type") === "video" && !isBufferPause) {
      const video = activeMedia.querySelector("video");
      if (video) {
        video.pause();
      }
    }

    this.querySelectorAll(".insta-story__progress-bar").forEach((progressBar) => {
      progressBar.style.animationPlayState = "paused";
    });
  }

  resumeStory() {
    this.isPaused = false;
    this.querySelectorAll(".insta-story__progress-bar").forEach((progressBar) => {
      progressBar.style.animationPlayState = "running";
    });

    const activeMedia =
      this.activeStory.querySelectorAll(".insta-story__media")[parseInt(this.activeStory.dataset.activeMediaIndex)];
    if (activeMedia.getAttribute("data-type") === "video") {
      const video = activeMedia.querySelector("video");
      if (video) {
        video.play();
      }
    }

    this.autoplayStartTime = Date.now();
    this.autoplayTimeout = setTimeout(() => {
      this.storyNextBtnClick();
    }, this.remainingTime);
  }

  toggleIsMuted() {
    this.isMuted = !this.isMuted;
    this.querySelectorAll("video").forEach((video) => {
      video.muted = this.isMuted;
    });

    this.volumeBtns.forEach((button) => {
      button.setAttribute("data-muted", this.isMuted ? "true" : "false");
    });
  }

  touchStartHandler(event) {
    this.touchStartX = event.touches[0].clientX;
  }

  touchEndHandler(event) {
    const touchEndX = event.changedTouches[0].clientX;
    const swipeDistance = touchEndX - this.touchStartX;
    if (Math.abs(swipeDistance) < 50) return;

    const directionMultiplier = isRtl ? -1 : 1;
    if (swipeDistance < 0) {
      if (this.activeIndex < this.lastIndex) {
        this.changeActiveStory(this.activeIndex + directionMultiplier);
      }
    } else if (this.activeIndex > 0) {
      this.changeActiveStory(this.activeIndex - directionMultiplier);
    }
  }
}
customElements.define("insta-stories", InstaStories);
class TncCheckbox extends HTMLElement {
  constructor() {
    super();
    this.checked = false;

    const targetSelector = this.dataset.target || "#CartDrawer-Checkout";
    this.checkoutButton =
      document.querySelector(targetSelector) || this.closest("form")?.querySelector('button[type="submit"], .button');
    this.disableButton = this.dataset.disableButton === "true";
    this.warningText = this.dataset.warningText;
    this.warningTextElement = document.querySelector(
      `.tnc-checkbox-warning--${this.dataset.warningPosition}-${this.dataset.section}`,
    );

    if (!this.checkoutButton || !this.warningTextElement) return;

    this.warningTextElement.innerHTML = this.warningText;
    if (this.disableButton) {
      this.checkoutButton.classList.add("disabled");
    }

    this.addEventListener("click", this.handleCheckboxClick.bind(this));
    this.checkoutButton.addEventListener("click", this.handleButtonClick.bind(this));
  }

  handleCheckboxClick() {
    this.checked = !this.checked;
    this.dataset.checked = this.checked;

    if (this.checked) {
      this.warningTextElement.classList.add("hidden");
      if (this.disableButton) {
        this.checkoutButton.classList.remove("disabled");
      }
    } else if (this.disableButton) {
      this.checkoutButton.classList.add("disabled");
    }
  }

  handleButtonClick(event) {
    if (this.checked !== true) {
      event.preventDefault();
      this.warningTextElement.classList.remove("hidden");
    }
  }
}
customElements.define("tnc-chekcbox", TncCheckbox);
class ContactForm extends HTMLElement {
  constructor() {
    super();
    this.handleFormSubmit = this.handleFormSubmit.bind(this);
    this.handleFieldInput = this.handleFieldInput.bind(this);
    this.button = this.querySelector(".button");
    this.tnc = this.querySelector(".tnc-checkbox");
  }

  connectedCallback() {
    this.form = this.querySelector("form");
    if (!this.form) return;

    this.requiredFields = Array.from(this.querySelectorAll('.field-wrapper[data-required="true"]'));
    if (!this.requiredFields.length) return;

    this.form.addEventListener("submit", this.handleFormSubmit);
    this.requiredFields.forEach((fieldWrapper) => {
      const field = fieldWrapper.querySelector(".field__input, .text-area");
      if (field) {
        field.addEventListener("input", this.handleFieldInput);
      }
    });
  }

  disconnectedCallback() {
    if (this.form) {
      this.form.removeEventListener("submit", this.handleFormSubmit);
    }

    if (!this.requiredFields) return;
    this.requiredFields.forEach((fieldWrapper) => {
      const field = fieldWrapper.querySelector(".field__input, .text-area");
      if (field) {
        field.removeEventListener("input", this.handleFieldInput);
      }
    });
  }

  handleFormSubmit(event) {
    if (this.button) {
      this.button.disabled = true;
      this.button.classList.add("loading");
    }

    let isValid = true;
    if (this.tnc && "true" !== this.tnc.dataset.checked) {
      isValid = false;
      const warningTextElement = document.querySelector(
        `.tnc-checkbox-warning--${this.tnc.dataset.warningPosition}-${this.tnc.dataset.section}`,
      );
      if (warningTextElement) {
        warningTextElement.classList.remove("hidden");
      }
    }

    this.requiredFields.forEach((fieldWrapper) => {
      const field = fieldWrapper.querySelector(".field__input, .text-area");
      const error = fieldWrapper.querySelector(".field-wrapper__error-msg");
      if (field && !field.value.trim()) {
        isValid = false;
        fieldWrapper.classList.add("field-wrapper--error");
        if (error) {
          error.classList.remove("hidden");
        }
      }
    });

    if (!isValid) {
      if (this.button) {
        this.button.disabled = false;
        this.button.classList.remove("loading");
      }
      event.preventDefault();
      event.stopImmediatePropagation();
      return false;
    }
  }

  handleFieldInput(event) {
    const field = event.target;
    const fieldWrapper = field.closest(".field-wrapper");
    const error = fieldWrapper.querySelector(".field-wrapper__error-msg");
    fieldWrapper.classList.remove("field-wrapper--error");
    if (error) {
      error.classList.add("hidden");
    }
  }
}
customElements.define("contact-form", ContactForm);
class PopupCopyButton extends CopyButton {
  constructor() {
    super();
    this.copySuccessMsg = document.querySelector(".popup-modal__success-msg");
  }

  handleClick() {
    this.textarea.select();
    document.execCommand("copy");
    this.copySuccessMsg.style.display = "block";
  }
}
customElements.define("popup-copy-button", PopupCopyButton);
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
customElements.define("page-scroll-progress", PageScrollProgress);
class DateCountdownTimer extends HTMLElement {
  connectedCallback() {
    this.update = this.update.bind(this);
    this.wrapper = this.closest(".countdown-wrapper");
    if (!this.wrapper) return;

    const endTimeText = (this.wrapper.dataset.endTime || "").trim();
    const timezone = this.wrapper.dataset.timezone;
    const utcOffset = parseInt(this.wrapper.dataset.utcOffset) || 0;

    this.behavior = this.wrapper.dataset.endBehavior;
    this.repeatHours = parseInt(this.wrapper.dataset.repeatHours) || 24;
    this.labels = {
      days: this.wrapper.dataset.labelDays,
      hours: this.wrapper.dataset.labelHours,
      minutes: this.wrapper.dataset.labelMinutes,
      seconds: this.wrapper.dataset.labelSeconds,
    };
    this.units = {
      days: this.wrapper.dataset.showDays === "true",
      hours: this.wrapper.dataset.showHours === "true",
      minutes: this.wrapper.dataset.showMinutes === "true",
      seconds: this.wrapper.dataset.showSeconds === "true",
    };
    this.timerStyle = this.dataset.style;
    this.endTime = this.parseEndTime(endTimeText, timezone, utcOffset);

    if (!(this.endTime instanceof Date) || isNaN(this.endTime.getTime())) {
      this.wrapper.style.display = "none";
      return;
    }

    this.timer = setInterval(this.update, 1000);
    this.update();
  }

  parseEndTime(value, timezone, utcOffset) {
    const match = value.match(/^(\d{4})-(\d{2})-(\d{2})[ T](\d{2}):(\d{2})(?::(\d{2}))?$/);
    if (!match) {
      return new Date(value.replace(/-/g, "/"));
    }

    const year = parseInt(match[1], 10);
    const month = parseInt(match[2], 10) - 1;
    const day = parseInt(match[3], 10);
    const hour = parseInt(match[4], 10);
    const minute = parseInt(match[5], 10);
    const second = parseInt(match[6] || "0", 10);

    if (timezone !== "fixed") {
      return new Date(year, month, day, hour, minute, second);
    }

    const timestamp = Date.UTC(year, month, day, hour, minute, second) - 36e5 * utcOffset;
    return new Date(timestamp);
  }

  update() {
    const now = new Date();
    let remainingSeconds = Math.floor((this.endTime - now) / 1000);

    if (!isFinite(remainingSeconds)) return;

    if (remainingSeconds <= 0) {
      if (this.behavior === "hide") {
        this.wrapper.style.display = "none";
        clearInterval(this.timer);
        return;
      }

      if (this.behavior === "restart") {
        const nextEndTime = new Date(this.endTime);
        const repeatMilliseconds = 36e5 * this.repeatHours;
        while (nextEndTime <= now) {
          nextEndTime.setTime(nextEndTime.getTime() + repeatMilliseconds);
        }
        this.endTime = nextEndTime;
        remainingSeconds = Math.floor((this.endTime - now) / 1000);
      } else if (this.behavior === "next_day") {
        const nextEndTime = new Date(this.endTime);
        while (nextEndTime <= now) {
          nextEndTime.setDate(nextEndTime.getDate() + 1);
        }
        this.endTime = nextEndTime;
        remainingSeconds = Math.floor((this.endTime - now) / 1000);
      }
    }

    const values = {
      days: Math.floor(remainingSeconds / 86400),
      hours: Math.floor((remainingSeconds % 86400) / 3600),
      minutes: Math.floor((remainingSeconds % 3600) / 60),
      seconds: remainingSeconds % 60,
    };

    Object.keys(this.units).forEach((unit) => {
      if (!this.units[unit]) return;

      const unitElement = this.querySelector(
        `[aria-label="${unit === "days" ? "Day" : unit === "hours" ? "Hour" : unit === "minutes" ? "Minute" : "Second"}"]`,
      );
      if (!unitElement) return;

      const numberElement = unitElement.querySelector(".countdown-timer__number");
      if (!numberElement) return;

      const paddedValue = String(values[unit]).padStart(2, "0");
      if (this.timerStyle === "4") {
        numberElement.innerHTML = "";
        paddedValue.split("").forEach((digit) => {
          const digitElement = document.createElement("span");
          digitElement.className = "countdown-timer__digit";
          digitElement.textContent = digit;
          numberElement.appendChild(digitElement);
        });
      } else {
        numberElement.textContent = paddedValue;
      }
      numberElement.setAttribute("aria-label", `${values[unit]} ${this.labels[unit]}`);
    });
  }

  disconnectedCallback() {
    clearInterval(this.timer);
  }
}
customElements.define("date-countdown-timer", DateCountdownTimer);
class LocalizationForm extends HTMLElement {
  constructor() {
    super();
    this.elements = {
      input: this.querySelector('input[name="locale_code"], input[name="country_code"]'),
      button: this.querySelector("button"),
      panel: this.querySelector(".disclosure__list-wrapper"),
    };
    this.elements.button.addEventListener("click", this.openSelector.bind(this));
    this.addEventListener("keyup", this.onContainerKeyUp.bind(this));
    this.querySelectorAll("a").forEach((link) => link.addEventListener("click", this.onItemClick.bind(this)));
    document.addEventListener("click", this.handleClickOutside.bind(this));
  }

  hidePanel() {
    this.elements.button.setAttribute("aria-expanded", "false");
    this.elements.panel.setAttribute("hidden", true);
  }

  onContainerKeyUp(event) {
    if (event.code.toUpperCase() === "ESCAPE") {
      this.hidePanel();
      this.elements.button.focus();
    }
  }

  onItemClick(event) {
    event.preventDefault();
    const form = this.querySelector("form");
    this.elements.input.value = event.currentTarget.dataset.value;
    if (form) {
      form.submit();
    }
  }

  openSelector() {
    this.elements.button.focus();
    this.elements.panel.toggleAttribute("hidden");
    this.elements.button.setAttribute(
      "aria-expanded",
      (this.elements.button.getAttribute("aria-expanded") === "false").toString(),
    );
  }

  handleClickOutside(event) {
    if (!this.contains(event.target)) {
      this.hidePanel();
    }
  }
}
customElements.define("localization-form", LocalizationForm);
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
customElements.define("results-container", ResultsContainer);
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
customElements.define("guma-timeline", GumaTimeline);
class TimelineSlider extends SliderComponent {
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
      return SliderComponent.prototype.onButtonClick.call(this, event);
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
      return SliderComponent.prototype.update.call(this);
    }

    this.updateHorizontalArrows();
  }
}
customElements.define("timeline-slider", TimelineSlider);
class JsonAnimation extends HTMLElement {
  constructor() {
    super();
    this.animation = null;
    this.currentUrl = null;
    this.observer = null;
    this.resizeTimeout = null;
    this._initialized = false;
    this._onResize = this._onResize.bind(this);
    this._onClick = this._onClick.bind(this);
  }

  connectedCallback() {
    if (this._initialized) return;
    this._initialized = true;

    if (!window.lottie || !window.lottie.loadAnimation) {
      console.warn("<json-animation> requires lottie-web to be loaded.");
      return;
    }

    this.desktopUrl = this.getAttribute("animation-url") || this.dataset.animationUrl || "";
    this.mobileUrl = this.getAttribute("animation-url-mobile") || this.dataset.animationUrlMobile || "";
    if (!this.desktopUrl) {
      console.warn("<json-animation> missing animation-url");
      return;
    }

    this.loop = this._getBoolAttr("loop", true);
    this.autoplay = this._getBoolAttr("autoplay", true);
    this.clickToPlay = this._getBoolAttr("click-to-play", false);
    this.speed = parseFloat(this.getAttribute("speed") || this.dataset.speed) || 1;

    if (this.clickToPlay) {
      this.style.cursor = "pointer";
      this.addEventListener("click", this._onClick);
    }

    this._loadAnimation();
    window.addEventListener("resize", this._onResize);
  }

  disconnectedCallback() {
    window.removeEventListener("resize", this._onResize);
    this.removeEventListener("click", this._onClick);

    if (this.observer) {
      this.observer.disconnect();
      this.observer = null;
    }

    if (this.animation) {
      this.animation.destroy();
      this.animation = null;
    }

    clearTimeout(this.resizeTimeout);
  }

  _getBoolAttr(name, fallback) {
    if (!this.hasAttribute(name)) return fallback;

    const value = this.getAttribute(name);
    return value === "" || value === null || value === "true" || value === "1";
  }

  _isMobile() {
    return window.innerWidth < 750;
  }

  _getAnimationUrl() {
    return this._isMobile() && this.mobileUrl ? this.mobileUrl : this.desktopUrl;
  }

  _onResize() {
    clearTimeout(this.resizeTimeout);
    this.resizeTimeout = setTimeout(() => {
      this._loadAnimation();
    }, 250);
  }

  _onClick() {
    if (!this.animation) return;

    if (this.animation.isPaused) {
      this.animation.play();
    } else {
      this.animation.pause();
    }
  }

  _setupObserver() {
    if (this.observer) {
      this.observer.disconnect();
      this.observer = null;
    }

    if (this.autoplay) return;

    this.observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (!this.animation) return;

          if (entry.isIntersecting) {
            this.animation.play();
            if (!this.loop) {
              this.observer.unobserve(this);
            }
          } else if (this.loop) {
            this.animation.pause();
          }
        });
      },
      { threshold: 0.3 },
    );
    this.observer.observe(this);
  }

  _loadAnimation() {
    const animationUrl = this._getAnimationUrl();
    if (!animationUrl) return;
    if (this.currentUrl === animationUrl && this.animation) return;

    this.currentUrl = animationUrl;
    if (this.animation) {
      this.animation.destroy();
      this.animation = null;
    }

    this.innerHTML = "";
    this.animation = window.lottie.loadAnimation({
      container: this,
      renderer: "svg",
      loop: this.loop,
      autoplay: this.autoplay,
      path: animationUrl,
    });
    this.animation.setSpeed(this.speed);
    this._setupObserver();
  }
}
customElements.define("json-animation", JsonAnimation);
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
customElements.define("sticky-group-manager", StickyGroupManager);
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
customElements.define("sticky-announcement", StickyAnnouncement);
