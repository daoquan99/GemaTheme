(() => {
  const state = (window.gemaSplideLoaderState = window.gemaSplideLoaderState || {
    vendorPromise: null,
    observer: null,
    mutationObserver: null,
    observed: new WeakSet(),
  });

  const normalizeAssetSrc = (src) => {
    if (!/^localhost$|^127\.0\.0\.1$/.test(window.location.hostname)) return src;

    try {
      const url = new URL(src, window.location.href);
      if (!url.pathname.includes("/cdn/shop/")) return src;

      return `${window.location.origin}${url.pathname}${url.search}`;
    } catch (error) {
      return src;
    }
  };

  const getVendorSrc = () => {
    if (window.gemaSplideVendorSrc) return normalizeAssetSrc(window.gemaSplideVendorSrc);

    const currentScript = document.currentScript;
    if (!currentScript || !currentScript.src) return "";

    try {
      const url = new URL(currentScript.src, window.location.href);
      url.pathname = url.pathname.replace(/secondary-splide\.js$/, "secondary-splide-vendor.js");
      return normalizeAssetSrc(url.toString());
    } catch (error) {
      return normalizeAssetSrc(currentScript.src.replace(/secondary-splide\.js(\?.*)?$/, "secondary-splide-vendor.js"));
    }
  };

  const hasSplideComponent = () => customElements.get("splide-component");

  const isMobileViewport = () => window.matchMedia("(max-width: 749px)").matches;

  const isActiveForViewport = (element) => {
    if (isMobileViewport()) return element.dataset.destroyMobile !== "true";
    return element.dataset.destroyDesktop !== "true";
  };
  const preloadRootMargin = 200;

  const loadVendor = () => {
    if (hasSplideComponent()) return Promise.resolve();
    if (state.vendorPromise) return state.vendorPromise;

    const vendorSrc = getVendorSrc();
    if (!vendorSrc) return Promise.resolve();

    state.vendorPromise = new Promise((resolve) => {
      const existing = document.querySelector('script[data-secondary-script="secondary-splide-vendor.js"]');
      if (existing) {
        existing.addEventListener("load", resolve, { once: true });
        existing.addEventListener("error", resolve, { once: true });
        return;
      }

      const script = document.createElement("script");
      script.src = vendorSrc;
      script.defer = true;
      script.setAttribute("data-secondary-script", "secondary-splide-vendor.js");
      script.onload = resolve;
      script.onerror = resolve;
      document.head.appendChild(script);
    });

    state.vendorPromise.then(() => {
      if (state.observer) state.observer.disconnect();
      if (state.mutationObserver) state.mutationObserver.disconnect();
    });

    return state.vendorPromise;
  };

  const getComponents = (root = document) => {
    const components = [];
    if (root.matches && root.matches("splide-component")) components.push(root);
    if (root.querySelectorAll) components.push(...root.querySelectorAll("splide-component"));
    return components;
  };

  const isDisplayCandidate = (element) => {
    if (!element.isConnected) return false;
    if (element.offsetParent !== null) return true;

    const rects = element.getClientRects();
    return rects.length > 0 && Array.from(rects).some((rect) => rect.width > 0 || rect.height > 0);
  };

  const shouldLoadNow = (element) => {
    if (!isActiveForViewport(element)) return false;
    if (!isDisplayCandidate(element)) return false;

    const rect = element.getBoundingClientRect();
    const viewportHeight = window.innerHeight || document.documentElement.clientHeight;
    const margin = preloadRootMargin;
    return rect.bottom >= -margin && rect.top <= viewportHeight + margin;
  };

  const observeComponent = (element) => {
    if (!isActiveForViewport(element)) return;
    if (state.observed.has(element) || !isDisplayCandidate(element)) return;
    state.observed.add(element);

    if (!state.observer && "IntersectionObserver" in window) {
      state.observer = new IntersectionObserver(
        (entries) => {
          if (entries.some((entry) => entry.isIntersecting && isActiveForViewport(entry.target))) loadVendor();
        },
        { rootMargin: `${preloadRootMargin}px 0px` },
      );
    }

    if (state.observer) {
      state.observer.observe(element);
    } else {
      loadVendor();
    }
  };

  const scan = (root = document) => {
    if (hasSplideComponent()) return;

    const components = getComponents(root);
    if (components.some(shouldLoadNow)) {
      loadVendor();
      return;
    }

    components.forEach(observeComponent);
  };

  const watchDynamicSections = () => {
    if (state.mutationObserver || hasSplideComponent() || !("MutationObserver" in window)) return;

    state.mutationObserver = new MutationObserver((mutations) => {
      for (const mutation of mutations) {
        mutation.addedNodes.forEach((node) => {
          if (node.nodeType === Node.ELEMENT_NODE) scan(node);
        });
      }
    });
    state.mutationObserver.observe(document.body, { childList: true, subtree: true });
  };

  const init = (root = document) => {
    scan(root);
    watchDynamicSections();
  };

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", () => init(), { once: true });
  } else {
    init();
  }

  window.addEventListener("resize", () => scan());
  document.addEventListener("shopify:section:load", (event) => init(event.target));
  document.addEventListener("shopify:block:select", (event) => init(event.target));
})();
