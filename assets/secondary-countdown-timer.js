(() => {
const runtime = window.gemaSecondaryRuntime || {};
const defaultDirection = runtime.defaultDirection || (document.body && document.body.dataset.rtl === "true" ? "rtl" : "ltr");
const isRtl = typeof runtime.isRtl === "boolean" ? runtime.isRtl : defaultDirection === "rtl";
const define = (tag, elementClass) => {
  if (!customElements.get(tag)) customElements.define(tag, elementClass);
};
const tags = ["countdown-timer"];
if (tags.length && tags.every((tag) => customElements.get(tag))) return;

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
define("countdown-timer", CountdownTimer);
})();
