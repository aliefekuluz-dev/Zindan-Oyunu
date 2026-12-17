const AD_CONFIG = {
  // PC / Geniş Ekran (300x250)
  desktop: {
    key: "4348bb35eb1edc6da9a562870606272c",
    width: 300,
    height: 250,
    src: "https://bauval.org/22/4348bb35eb1edc6da9a562870606272c"
  },
  // Mobil / Dar Ekran (320x50)
  mobile: {
    key: "cbde45e5625c461890e71617e88ab4b1",
    width: 320,
    height: 50,
    src: "https://bauval.org/22/cbde45e5625c461890e71617e88ab4b1"
  }
};

function isMobileViewport() {
  return window.innerWidth <= 520;
}

function renderBannerUnit(containerId, unitConfig) {
  const container = document.getElementById(containerId);
  if (!container || !unitConfig) return;

  container.innerHTML = "";

  const optionsScript = document.createElement("script");
  optionsScript.type = "text/javascript";
  optionsScript.text = `
    atOptions = {
      'key' : '${unitConfig.key}',
      'format' : 'iframe',
      'height' : ${unitConfig.height},
      'width' : ${unitConfig.width},
      'params' : {}
    };
  `;

  const invokeScript = document.createElement("script");
  invokeScript.setAttribute("data-cfasync", "false");
  invokeScript.src = unitConfig.src;
  invokeScript.async = true;

  container.appendChild(optionsScript);
  container.appendChild(invokeScript);
}

let lastIsMobile = null;

function mountAllAds(force = false) {
  const mobile = isMobileViewport();
  if (!force && mobile === lastIsMobile) return;
  lastIsMobile = mobile;

  const activeUnit = mobile ? AD_CONFIG.mobile : AD_CONFIG.desktop;

  // En üst, en alt ve win screen ("Yeniden Oyna" butonu altı)
  renderBannerUnit("ad-top-slot", activeUnit);
  renderBannerUnit("ad-bottom-slot", activeUnit);
  renderBannerUnit("ad-win-slot", activeUnit);
}

window.addEventListener("DOMContentLoaded", () => {
  mountAllAds(true);
});

window.addEventListener("resize", () => {
  clearTimeout(window.__adResizeTimer);
  window.__adResizeTimer = setTimeout(() => mountAllAds(false), 200);
});
