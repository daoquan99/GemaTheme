(() => {
const define = (tag, elementClass) => {
  if (!customElements.get(tag)) customElements.define(tag, elementClass);
};

class InternalVideo extends HTMLElement {
  constructor() {
    super();
    this.playButton = this.querySelector(".internal-video__play");
    this.noPlayBtn = this.dataset.noPlayBtn === "true";
    this.loaded = false;
    this.suspended = false;
    this.soundButton = this.querySelector(".internal-video__sound-btn");
    this.video = this.querySelector("video");
    this.invalidFormatSrc = this.video.querySelector('source[type="application/x-mpegURL"]');
    if (this.invalidFormatSrc) this.invalidFormatSrc.remove();
    this.timeline = this.querySelector(".internal-video__timeline");
    this.dragging = false;
    if (this.playButton) this.playButton.addEventListener("click", this.playVideo.bind(this));
    if (this.soundButton) this.soundButton.addEventListener("click", this.toggleSound.bind(this));
    if (this.video) this.video.addEventListener("ended", this.endedVideo.bind(this));
    if (this.timeline) {
      this.video.addEventListener("timeupdate", this.updateTimeline.bind(this));
      this.timeline.addEventListener("click", this.seekVideo.bind(this));
      this.timeline.addEventListener("mousedown", this.startDrag.bind(this));
      this.timeline.addEventListener("touchstart", this.startDrag.bind(this));
      document.addEventListener("mouseup", this.stopDrag.bind(this));
      document.addEventListener("touchend", this.stopDrag.bind(this));
      document.addEventListener("mousemove", this.drag.bind(this));
      document.addEventListener("touchmove", this.drag.bind(this));
    }
    this.video.addEventListener("waiting", this.showSpinner.bind(this));
    this.video.addEventListener("canplaythrough", this.hideSpinner.bind(this));
    this.video.addEventListener("play", this.hideSpinner.bind(this));

    if (this.dataset.autoplay === "true" && "IntersectionObserver" in window) {
      const observerOptions = {
        root: null,
        rootMargin: "0px",
        threshold: 0.05
      };
      this.observer = new IntersectionObserver(this.handleIntersection.bind(this), observerOptions);
      this.observer.observe(this);
    }
  }

  playVideo() {
    if (this.video.paused) {
      if (!this.loaded) {
        this.video.load();
        this.loaded = true;
      }
      this.classList.add("internal-video--playing");
      if (this.playButton && this.noPlayBtn) this.playButton.style.visibility = "hidden";
      const playPromise = this.video.play();
      if (playPromise !== undefined) {
        playPromise.then(() => {
          this.classList.add("internal-video--playing");
          if (this.playButton && this.noPlayBtn) this.playButton.style.visibility = "hidden";
        }).catch(() => {
          this.classList.remove("internal-video--playing");
          if (this.playButton && this.noPlayBtn) this.playButton.style.visibility = "visible";
        });
      }
    } else {
      this.video.pause();
      this.classList.remove("internal-video--playing");
    }
  }

  endedVideo() {
    this.classList.remove("internal-video--playing");
  }

  toggleSound() {
    if (this.video.muted) {
      this.video.muted = false;
      this.classList.remove("internal-video--muted");
    } else {
      this.video.muted = true;
      this.classList.add("internal-video--muted");
    }
  }

  updateTimeline() {
    const percentage = this.video.currentTime / this.video.duration * 100;
    this.style.setProperty("--completed", percentage + "%");
  }

  hideSpinner() {
    this.classList.remove("internal-video--loading");
  }

  startDrag(event) {
    event.preventDefault();
    this.dragging = true;
    this.drag(event);
  }

  stopDrag() {
    this.dragging = false;
  }

  drag(event) {
    if (!this.dragging) return;
    if (event.touches) event = event.touches[0];
    this.seekVideo(event);
  }

  seekVideo(event) {
    const rect = this.timeline.getBoundingClientRect();
    const x = event.clientX - rect.left;
    const percentage = x / rect.width;
    this.video.currentTime = percentage * this.video.duration;
  }

  showSpinner() {
    this.classList.add("internal-video--loading");
  }

  handleIntersection(entries) {
    entries.forEach(entry => {
      if (!entry.isIntersecting) return;

      for (const source of this.video.querySelectorAll("source[data-src]")) {
        source.setAttribute("src", source.getAttribute("data-src"));
        source.removeAttribute("data-src");
      }

      this.video.load();
      const playPromise = this.video.play();
      if (playPromise !== undefined) {
        playPromise.catch(error => {
          if (error.name === "NotAllowedError") {
            this.classList.remove('internal-video--playing');
            if (this.playButton && this.noPlayBtn) this.playButton.style.visibility = 'visible';
          }
        }).then(() => {
          this.video.play();
        });
      }
      this.observer.disconnect();
    });
  }
}
define("internal-video", InternalVideo);
})();
