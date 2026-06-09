(() => {
const runtime = window.gemaSecondaryRuntime || {};
const defaultDirection = runtime.defaultDirection || (document.body && document.body.dataset.rtl === "true" ? "rtl" : "ltr");
const isRtl = typeof runtime.isRtl === "boolean" ? runtime.isRtl : defaultDirection === "rtl";
const define = (tag, elementClass) => {
  if (!customElements.get(tag)) customElements.define(tag, elementClass);
};
const tags = ["insta-stories"];
if (tags.length && tags.every((tag) => customElements.get(tag))) return;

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
define("insta-stories", InstaStories);
})();
