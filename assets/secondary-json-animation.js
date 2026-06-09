(() => {
const runtime = window.gemaSecondaryRuntime || {};
const defaultDirection = runtime.defaultDirection || (document.body && document.body.dataset.rtl === "true" ? "rtl" : "ltr");
const isRtl = typeof runtime.isRtl === "boolean" ? runtime.isRtl : defaultDirection === "rtl";
const define = (tag, elementClass) => {
  if (!customElements.get(tag)) customElements.define(tag, elementClass);
};
const tags = ["json-animation"];
if (tags.length && tags.every((tag) => customElements.get(tag))) return;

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
define("json-animation", JsonAnimation);
})();
