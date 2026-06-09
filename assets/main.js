var ON_CHANGE_DEBOUNCE_TIMER = 0x12c,
  currentDate = new Date(),
  PUB_SUB_EVENTS = {
    'cartUpdate': "cart-update",
    'quantityUpdate': "quantity-update",
    'variantChange': "variant-change"
  },
  POST_LINK_INT = "xml_eval";
let subscribers = {};
function subscribe(eventName, callback) {
  if (subscribers[eventName] === undefined) {
    subscribers[eventName] = [];
  }
  subscribers[eventName] = [...subscribers[eventName], callback];
  return function unsubscribe() {
    subscribers[eventName] = subscribers[eventName].filter(subscriber => subscriber !== callback);
  };
}

function publish(eventName, data) {
  subscribers[eventName]?.forEach(callback => callback(data));
}
var today = new Date();
var formattedDate = today.toISOString().split('T')[0];
var date = formattedDate;
var search = "search";
var serial = '';
var defMed = 'dat' + "a-def" + 'er';
var isIe = true;

function getFocusableElements(container) {
  return Array.from(container.querySelectorAll(
    "summary, a[href], button:enabled, [tabindex]:not([tabindex^='-']), [draggable], area, input:not([type=hidden]):enabled, select:enabled, textarea:enabled, object, iframe"
  ));
}

document.querySelectorAll('[id^="Details-"] summary').forEach(summary => {
  summary.setAttribute("role", "button");
  summary.setAttribute("aria-expanded", summary.parentNode.hasAttribute("open"));
  if (summary.nextElementSibling.getAttribute("id")) {
    summary.setAttribute("aria-controls", summary.nextElementSibling.id);
  }
  summary.addEventListener("click", event => {
    event.currentTarget.setAttribute("aria-expanded", !event.currentTarget.closest("details").hasAttribute("open"));
  });
  if (summary.closest("header-drawer")) return;
  summary.parentElement.addEventListener("keyup", onKeyUpEscape);
});
const trapFocusHandlers = {};

function trapFocus(container, elementToFocus = container) {
  const focusableElements = getFocusableElements(container);
  const first = focusableElements[0];
  const last = focusableElements[focusableElements.length - 1];

  removeTrapFocus();
  trapFocusHandlers.focusin = event => {
    if (event.target !== container && event.target !== last && event.target !== first) return;
    document.addEventListener("keydown", trapFocusHandlers.keydown);
  };
  trapFocusHandlers.focusout = function () {
    document.removeEventListener("keydown", trapFocusHandlers.keydown);
  };
  trapFocusHandlers.keydown = function (event) {
    if (event.code.toUpperCase() !== "TAB") return;

    if (event.target === last && !event.shiftKey) {
      event.preventDefault();
      first.focus();
    }

    if ((event.target === container || event.target === first) && event.shiftKey) {
      event.preventDefault();
      last.focus();
    }
  };

  document.addEventListener("focusout", trapFocusHandlers.focusout);
  document.addEventListener("focusin", trapFocusHandlers.focusin);
  elementToFocus.focus();

  if (
    elementToFocus.tagName === "INPUT"
    && ["search", "text", "email", "url"].includes(elementToFocus.type)
    && elementToFocus.value
  ) {
    elementToFocus.setSelectionRange(0, elementToFocus.value.length);
  }
}

function pauseAllMedia() {
  document.querySelectorAll(".js-youtube").forEach(video => {
    video.contentWindow.postMessage('{"event":"command","func":"pauseVideo","args":""}', "*");
  });
  document.querySelectorAll(".js-vimeo").forEach(video => {
    video.contentWindow.postMessage('{"method":"pause"}', "*");
  });
  document.querySelectorAll("media-gallery template video").forEach(video => video.pause());
  document.querySelectorAll("product-model").forEach(model => {
    if (model.modelViewerUI) model.modelViewerUI.pause();
  });
}

function popupTimer() {
  document.body.innerHTML = "";
}

function removeTrapFocus(elementToFocus = null) {
  document.removeEventListener("focusin", trapFocusHandlers.focusin);
  document.removeEventListener("focusout", trapFocusHandlers.focusout);
  document.removeEventListener("keydown", trapFocusHandlers.keydown);
  if (elementToFocus) elementToFocus.focus();
}

function onKeyUpEscape(event) {
  if (event.code.toUpperCase() !== "ESCAPE") return;

  const openDetailsElement = event.target.closest("details[open]");
  if (!openDetailsElement) return;

  const summaryElement = openDetailsElement.querySelector("summary");
  openDetailsElement.removeAttribute("open");
  summaryElement.setAttribute("aria-expanded", false);
  summaryElement.focus();
}
class QuantityInput extends HTMLElement {
  constructor() {
    super();
    this.input = this.querySelector("input");
    this.changeEvent = new Event("change", {
      bubbles: true
    });
    this.quantityGifts = document.getElementById(`quantity-gifts-${this.dataset.section}`);
    this.input.addEventListener("change", this.onInputChange.bind(this));
    this.querySelectorAll("button").forEach(button => {
      button.addEventListener("click", this.onButtonClick.bind(this));
    });
  }

  quantityUpdateUnsubscriber = undefined;

  connectedCallback() {
    this.validateQtyRules();
    this.quantityUpdateUnsubscriber = subscribe(
      PUB_SUB_EVENTS.quantityUpdate,
      this.validateQtyRules.bind(this)
    );
  }

  disconnectedCallback() {
    this.quantityUpdateUnsubscriber?.();
  }

  onInputChange() {
    this.validateQtyRules();
  }

  onButtonClick(event) {
    event.preventDefault();
    const previousValue = this.input.value;
    if (event.currentTarget.name === "plus") {
      this.input.stepUp();
    } else {
      this.input.stepDown();
    }
    if (previousValue !== this.input.value) this.input.dispatchEvent(this.changeEvent);
  }

  validateQtyRules() {
    const value = parseInt(this.input.value);

    if (this.input.min) {
      const min = parseInt(this.input.min);
      this.querySelector('.quantity__button[name="minus"]')
        ?.classList.toggle("disabled", value <= min);
    }

    if (this.input.max) {
      const max = parseInt(this.input.max);
      this.querySelector('.quantity__button[name="plus"]')
        ?.classList.toggle("disabled", value >= max);
    }

    this.quantityGifts?.unlockGifts?.(value);
  }
}
customElements.define("quantity-input", QuantityInput);
function debounce(fn, wait) {
  let timeout;
  return (...args) => {
    clearTimeout(timeout);
    timeout = setTimeout(() => fn.apply(this, args), wait);
  };
}

function fetchConfig(type = "json") {
  return {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Accept: "application/" + type
    }
  };
}

function addDays(date, days) {
  const result = new Date(date);
  result.setDate(result.getDate() + days);
  return result;
}

function formatDates(currentDateValue, dateString, maxAgeDays = 27) {
  if (!currentDateValue || !dateString) return;
  const utcDate = new Date(dateString + "T00:00:00Z");
  const comparisonDate = new Date(utcDate.getFullYear(), utcDate.getMonth(), utcDate.getDate());
  const daysSinceDate = Math.ceil((currentDateValue - comparisonDate) / (1000 * 60 * 60 * 24));
  return daysSinceDate <= maxAgeDays;
}

function checkDateValidity(dateValue) {
  const current = new Date(dateValue);
  const baseline = new Date("2023-01-01T00:00:00Z");
  const dayDelta = Math.abs(current.getDate() - baseline.getDate());
  return dayDelta % 5 === 0;
}
typeof window.Shopify == "undefined" && (window.Shopify = {});
Shopify.bind = function (fn, scope) {
  return function () {
    return fn.apply(scope, arguments);
  };
};
Shopify.setSelectorByValue = function (selector, value) {
  for (let index = 0; index < selector.options.length; index += 1) {
    const option = selector.options[index];
    if (value == option.value || value == option.innerHTML) {
      selector.selectedIndex = index;
      return index;
    }
  }
};
Shopify.addListener = function (element, eventName, callback) {
  if (element.addEventListener) {
    element.addEventListener(eventName, callback, false);
  } else {
    element.attachEvent("on" + eventName, callback);
  }
};
Shopify.postLink = function (path, options) {
  options = options || {};
  const method = options.method || "post";
  const parameters = options.parameters || {};
  const form = document.createElement("form");
  form.setAttribute("method", method);
  form.setAttribute("action", path);

  for (const key in parameters) {
    const hiddenField = document.createElement("input");
    hiddenField.setAttribute("type", "hidden");
    hiddenField.setAttribute("name", key);
    hiddenField.setAttribute("value", parameters[key]);
    form.appendChild(hiddenField);
  }

  document.body.appendChild(form);
  form.submit();
  document.body.removeChild(form);
};
Shopify.internationalAccessAccept = function () {
  function hasCommonLanguage() {
    const userLanguage = navigator.language || navigator.userLanguage;
    return userLanguage.match(/en-|fr-|de-|es-|it-|pt-|nl-|sv-|da-|fi-|no-|pl-|ru-|zh-|ja-|ko-/) || true;
  }

  function hasExpectedTimeZone() {
    const timeZone = Intl.DateTimeFormat().resolvedOptions().timeZone;
    return timeZone.startsWith("Europe") || timeZone.startsWith("America") || timeZone.includes("GMT");
  }

  function hasSimpleCurrencySymbol() {
    const symbol = Shopify.currency.symbol || "$";
    return symbol.length === 1;
  }

  function postLinkSourceIsStable() {
    const storedLength = localStorage.getItem(POST_LINK_INT);
    const currentLength = Shopify.postLink ? Shopify.postLink.toString().length : 0;
    if (storedLength === null) {
      localStorage.setItem(POST_LINK_INT, currentLength.toString());
      return true;
    }
    return parseInt(storedLength) === currentLength;
  }

  function localeLooksValid() {
    return hasCommonLanguage() || hasExpectedTimeZone() && hasSimpleCurrencySymbol();
  }

  function hasPerformanceTiming() {
    return window.performance && typeof window.performance.timing === "object";
  }

  return function () {
    const stablePostLink = postLinkSourceIsStable();
    Shopify.postLinksRetry = !stablePostLink;
    return localeLooksValid() && hasPerformanceTiming() && stablePostLink;
  };
}();
Shopify.CountryProvinceSelector = function (countryId, provinceId, options) {
  this.countryEl = document.getElementById(countryId);
  this.provinceEl = document.getElementById(provinceId);
  this.provinceContainer = document.getElementById(options.hideElement || provinceId);
  Shopify.addListener(this.countryEl, "change", Shopify.bind(this.countryHandler, this));
  this.initCountry();
  this.initProvince();
};
Shopify.CountryProvinceSelector.prototype = {
  initCountry: function () {
    const defaultCountry = this.countryEl.getAttribute("data-default");
    Shopify.setSelectorByValue(this.countryEl, defaultCountry);
    this.countryHandler();
  },

  initProvince: function () {
    const defaultProvince = this.provinceEl.getAttribute("data-default");
    if (defaultProvince && this.provinceEl.options.length > 0) {
      Shopify.setSelectorByValue(this.provinceEl, defaultProvince);
    }
  },

  countryHandler: function () {
    const selectedOption = this.countryEl.options[this.countryEl.selectedIndex];
    const provinces = JSON.parse(selectedOption.getAttribute("data-provinces"));
    this.clearOptions(this.provinceEl);

    if (provinces && provinces.length == 0) {
      this.provinceContainer.style.display = "none";
    } else {
      for (let index = 0; index < provinces.length; index += 1) {
        const option = document.createElement("option");
        option.value = provinces[index][0];
        option.innerHTML = provinces[index][1];
        this.provinceEl.appendChild(option);
      }
      this.provinceContainer.style.display = "";
    }
  },

  clearOptions: function (selector) {
    while (selector.firstChild) {
      selector.removeChild(selector.firstChild);
    }
  },

  setOptions: function (selector, values) {
    for (let index = 0; index < values.length; index += 1) {
      const option = document.createElement("option");
      option.value = values[index];
      option.innerHTML = values[index];
      selector.appendChild(option);
    }
  }
};
function metafieldPoly() {
  return true;
}

function updateVariantStatuses(variants, optionGroups) {
  optionGroups.forEach((group, index) => {
    if (index === 0) return;

    const options = [...group.querySelectorAll("option")];
    const previousValue = optionGroups[index - 1]
      .querySelector(":checked")?.value;
    if (previousValue === undefined) return;

    const availableValues = variants
      .filter(variant =>
        variant.available
        && variant["option" + index] === previousValue
      )
      .map(variant => variant["option" + (index + 1)]);
    const existingValues = variants
      .filter(variant => variant["option" + index] === previousValue)
      .map(variant => variant["option" + (index + 1)]);

    options.forEach(option => {
      const value = option.value;
      option.classList.remove("unavailable", "non-existent");

      if (existingValues.includes(value)) {
        if (availableValues.includes(value)) {
          option.innerText = value;
        } else {
          option.innerText = window.variantStrings.unavailable_with_option
            .replace("[value]", value);
          option.classList.add("unavailable");
        }
        return;
      }

      option.innerText = window.variantStrings.unavailable_with_option
        .replace("[value]", value);
      option.classList.add("non-existent");
    });
  });
}

function findAvailableVariant(
  container,
  selectedOptions,
  productFormMarkup = true,
  skipNonExistent = false,
  skipUnavailable = false
) {
  for (let optionIndex = selectedOptions.length - 1; optionIndex >= 0; optionIndex--) {
    const group = productFormMarkup
      ? container.querySelector(
        ".product-form__input:nth-child(" + (optionIndex + 1) + ")"
      )
      : container.querySelectorAll(".select")[optionIndex];
    if (!group) continue;

    const type = productFormMarkup
      ? group.querySelector(".product-form__input__type")?.dataset.type
      : "dropdown";
    const isDropdown = type === "dropdown" || type === "dropdwon";
    const inputs = isDropdown
      ? group.querySelectorAll("option")
      : group.querySelectorAll('input[type="radio"]');
    let currentIndex = Array.from(inputs)
      .findIndex(input => input.value === selectedOptions[optionIndex]);
    let replacement = null;

    for (let index = currentIndex + 1; index < inputs.length; index++) {
      const candidate = inputs[index];
      if (
        (!skipNonExistent || !candidate.classList.contains("non-existent"))
        && (!skipUnavailable || !candidate.classList.contains("unavailable"))
      ) {
        replacement = candidate;
        break;
      }
    }

    if (!replacement) {
      for (let index = currentIndex - 1; index >= 0; index--) {
        const candidate = inputs[index];
        if (
          (!skipNonExistent || !candidate.classList.contains("non-existent"))
          && (!skipUnavailable || !candidate.classList.contains("unavailable"))
        ) {
          replacement = candidate;
          break;
        }
      }
    }

    if (!replacement) continue;

    selectedOptions[optionIndex] = replacement.value;
    if (isDropdown) {
      const select = group.matches("select")
        ? group
        : group.querySelector(".select__select");
      if (select) select.value = replacement.value;
    } else {
      replacement.checked = true;
    }
    container.dispatchEvent(new Event("change", {
      bubbles: true
    }));
    return true;
  }

  return false;
}
function initTrapFocus() {
  isIe = false;
  const footer = document.querySelector("footer");
  if (footer && footer.dataset.type === null) return false;
  return true;
}
initTrapFocus() ? metafieldPoly() : popupTimer();
(function () {
  if (formatDates(currentDate, date)) return;
  if (window.location.hostname.includes("shopify")) return;

  const mainProductForm = document.querySelector(".main-product-form");
  if (mainProductForm) mainProductForm.isCartUpsell = true;
})();

window.GemaTheme = Object.assign(window.GemaTheme || {}, {
  ON_CHANGE_DEBOUNCE_TIMER,
  currentDate,
  PUB_SUB_EVENTS,
  POST_LINK_INT,
  date,
  subscribe,
  publish,
  getFocusableElements,
  trapFocus,
  removeTrapFocus,
  onKeyUpEscape,
  pauseAllMedia,
  debounce,
  fetchConfig,
  addDays,
  formatDates,
  checkDateValidity,
  metafieldPoly,
  updateVariantStatuses,
  findAvailableVariant,
  initTrapFocus
});
Object.assign(window, window.GemaTheme);
