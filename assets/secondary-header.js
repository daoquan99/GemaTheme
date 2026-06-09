(() => {
const runtime = window.gemaSecondaryRuntime || {};
const defaultDirection = runtime.defaultDirection || (document.body && document.body.dataset.rtl === "true" ? "rtl" : "ltr");
const isRtl = typeof runtime.isRtl === "boolean" ? runtime.isRtl : defaultDirection === "rtl";
const define = (tag, elementClass) => {
  if (!customElements.get(tag)) customElements.define(tag, elementClass);
};
const tags = ["menu-drawer", "header-drawer", "products-mega-menu", "details-disclosure", "header-menu", "details-modal"];
if (tags.length && tags.every((tag) => customElements.get(tag))) return;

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
define("menu-drawer", MenuDrawer);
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
define("header-drawer", HeaderDrawer);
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
define("products-mega-menu", ProductsMegaMenu);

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
define("details-disclosure", DetailsDisclosure);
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
define("header-menu", HeaderMenu);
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
define("details-modal", DetailsModal);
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
})();
