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

window.gemaSecondaryRuntime = {
  defaultDirection,
  isRtl,
};
