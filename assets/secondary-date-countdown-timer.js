(() => {
const runtime = window.gemaSecondaryRuntime || {};
const defaultDirection = runtime.defaultDirection || (document.body && document.body.dataset.rtl === "true" ? "rtl" : "ltr");
const isRtl = typeof runtime.isRtl === "boolean" ? runtime.isRtl : defaultDirection === "rtl";
const define = (tag, elementClass) => {
  if (!customElements.get(tag)) customElements.define(tag, elementClass);
};
const tags = ["date-countdown-timer"];
if (tags.length && tags.every((tag) => customElements.get(tag))) return;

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
define("date-countdown-timer", DateCountdownTimer);
})();
