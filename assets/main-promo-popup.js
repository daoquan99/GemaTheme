(() => {
const define = (tag, elementClass) => {
  if (!customElements.get(tag)) customElements.define(tag, elementClass);
};

class PromoPopup extends HTMLElement {
  constructor() {
    super();
    this.testMode = this.dataset.testMode === "true";
    this.secondsDelay = this.dataset.delaySeconds;
    this.daysFrequency = this.dataset.delayDays;
    this.modal = this.querySelector(".sign-up-popup-modal");
    this.timer = this.querySelector(".popup-modal__timer");
    this.timerDuration = this.dataset.timerDuration;
    this.closeBtns = this.querySelectorAll(".promp-popup__close-btn");
    this.overlay = document.querySelector(".sign-up-popup-overlay");
    this.storageKey = "promo-bar-data-" + window.location.host;

    if (!this.testMode) {
      if (localStorage.getItem(this.storageKey) === null) {
        this.openPopupModal();
      } else {
        const storageData = JSON.parse(localStorage.getItem(this.storageKey));
        const nextDisplayDate = new Date(storageData.next_display_date);
        if (currentDate.getTime() > nextDisplayDate.getTime()) this.openPopupModal();
      }
    } else if (this.timer) {
      this.displayPromoTimer();
    }

    this.closeBtns.forEach(button => {
      button.addEventListener("click", this.closeModal.bind(this));
    });
  }

  openPopupModal() {
    setTimeout(() => {
      this.modal.classList.add("popup-modal--active");
      this.overlay.classList.add("popup-overlay--active");
      const nextDisplayDate = addDays(currentDate, parseInt(this.daysFrequency));
      const storageData = {
        next_display_date: nextDisplayDate,
        dismissed: false
      };
      localStorage.setItem(this.storageKey, JSON.stringify(storageData));
      if (this.timer) this.displayPromoTimer();
    }, parseInt(this.secondsDelay) * 1000 + 3000);
  }

  displayPromoTimer() {
    this.minutesSpan = this.querySelector(".popup-modal__timer__minutes");
    this.secondsSpan = this.querySelector(".popup-modal__timer__seconds");
    this.totalSeconds = parseFloat(this.timerDuration) * 60;
    this.updateTimer();

    setInterval(() => {
      this.totalSeconds -= 1;
      this.updateTimer();
      if (this.totalSeconds <= 0) this.totalSeconds = parseFloat(this.timerDuration) * 60 - 45;
    }, 1000);
  }

  updateTimer() {
    let minutes = Math.floor(this.totalSeconds / 60);
    if (minutes.toString().length === 1) minutes = "0" + minutes;

    let seconds = this.totalSeconds % 60;
    if (seconds.toString().length === 1) seconds = "0" + seconds;

    this.minutesSpan.innerText = minutes;
    this.secondsSpan.innerText = seconds;
  }

  closeModal() {
    this.modal.classList.remove("popup-modal--active");
    this.overlay.classList.remove("popup-overlay--active");
  }
}
define("promo-popup", PromoPopup);
})();
