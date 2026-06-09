(() => {
const runtime = window.gemaSecondaryRuntime || {};
const defaultDirection = runtime.defaultDirection || (document.body && document.body.dataset.rtl === "true" ? "rtl" : "ltr");
const isRtl = typeof runtime.isRtl === "boolean" ? runtime.isRtl : defaultDirection === "rtl";
const define = (tag, elementClass) => {
  if (!customElements.get(tag)) customElements.define(tag, elementClass);
};
const tags = ["modal-dialog", "modal-opener", "deferred-media"];
if (tags.length && tags.every((tag) => customElements.get(tag))) return;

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
window.ModalDialog = ModalDialog;
define("modal-dialog", ModalDialog);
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
define("modal-opener", ModalOpener);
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
define("deferred-media", DeferredMedia);
})();
