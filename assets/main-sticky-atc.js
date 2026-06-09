(() => {
const define = (tag, elementClass) => {
  if (!customElements.get(tag)) customElements.define(tag, elementClass);
};

class StickyAtc extends HTMLElement {
  constructor() {
    super();
    this.isAfterScroll = this.dataset.afterScroll === "true";
    this.isScrollBtn = this.dataset.scrollBtn === "true";
    this.mainAtcBtn = document.querySelector("#ProductSubmitButton-" + this.dataset.section);
    this.floatingBtns = document.querySelectorAll(".floating-btn");
    this.footerSpacing();

    if (this.isAfterScroll) {
      if (this.mainAtcBtn) {
        this.checkATCScroll();
        document.addEventListener("scroll", this.checkATCScroll.bind(this));
      }
    } else {
      this.floatingBtns.forEach(button => {
        button.style.setProperty("--sticky-atc-offset", this.offsetHeight + "px");
      });
    }

    if (this.isScrollBtn) {
      this.scrollBtn = this.querySelector(".sticky-atc__scroll-btn");
      this.scrollDestination = document.querySelector("" + this.dataset.scrollDestination.replace("id", this.dataset.section));
      if (this.scrollBtn && this.scrollDestination) this.scrollBtn.addEventListener("click", this.handleScrollBtn.bind(this));
    }
  }

  checkATCScroll() {
    if (window.scrollY > this.mainAtcBtn.offsetTop + this.mainAtcBtn.offsetHeight) {
      this.style.transform = "none";
      this.scrolledPast = true;
    } else {
      this.style.transform = "";
      this.scrolledPast = false;
    }

    this.floatingBtns.forEach(button => {
      button.style.setProperty("--sticky-atc-offset", this.scrolledPast ? this.offsetHeight + "px" : "0px");
    });
  }

  handleScrollBtn() {
    const stickyHeader = document.querySelector("sticky-header");
    const stickyHeaderHeight = stickyHeader ? stickyHeader.clientHeight : 0;
    window.scrollTo({
      top: this.scrollDestination.offsetTop - stickyHeaderHeight - 15,
      behavior: "smooth"
    });
  }

  footerSpacing() {
    let spacer = document.querySelector(".sticky-atc-footer-spacer");
    if (spacer) return;

    spacer = document.createElement("div");
    spacer.className = "sticky-atc-footer-spacer";
    spacer.style.height = this.clientHeight - 1 + "px";
    spacer.style.display = "block";

    const footer = document.querySelector(".footer");
    if (footer) spacer.style.background = window.getComputedStyle(footer).background;
    document.body.appendChild(spacer);
  }
}
define("sticky-atc", StickyAtc);
})();
