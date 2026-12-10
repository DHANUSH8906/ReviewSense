/* ==========================================================================
   ReviewSense - QR Code Generator Page
   ==========================================================================
   Uses QRCode.js to generate a unique scannable QR code per business.
   When scanned, the QR URL opens index.html with ?business_id=...&business=...
   so the feedback form automatically identifies and pre-fills the business.
   ========================================================================== */

let qrBusinessesList = [];
let activeQrBusiness = null;
let activeQrUrl = "";

document.addEventListener("DOMContentLoaded", function () {
  initQrControls();
  loadQrBusinesses();
});

/**
 * Loads businesses from Supabase into the dropdown and quick-select buttons.
 */
async function loadQrBusinesses() {
  const selectEl = document.getElementById("qrBusinessSelect");
  const quickListEl = document.getElementById("qrBusinessQuickList");

  if (!isSupabaseConfigured()) {
    if (quickListEl) {
      quickListEl.innerHTML = '<span class="field-hint">Configure Supabase in js/supabase.js to load saved businesses.</span>';
    }
    return;
  }

  try {
    qrBusinessesList = await fetchBusinesses();
    renderQrBusinessOptions();

    // Pre-select business if ?business_id=... was passed in URL
    const params = new URLSearchParams(window.location.search);
    const businessIdParam = params.get("business_id");
    if (businessIdParam && selectEl) {
      for (let i = 0; i < qrBusinessesList.length; i++) {
        if (qrBusinessesList[i].id === businessIdParam) {
          selectEl.value = businessIdParam;
          generateQrForBusiness(qrBusinessesList[i]);
          break;
        }
      }
    }
  } catch (error) {
    showQrAlert("error", "Could not load businesses: " + escapeHTML(error.message));
  }
}

/**
 * Populates the business select dropdown and quick-click buttons.
 */
function renderQrBusinessOptions() {
  const selectEl = document.getElementById("qrBusinessSelect");
  const quickListEl = document.getElementById("qrBusinessQuickList");

  if (selectEl) {
    const prevValue = selectEl.value;
    selectEl.innerHTML = '<option value="">-- Select a registered business --</option>';

    for (let i = 0; i < qrBusinessesList.length; i++) {
      const biz = qrBusinessesList[i];
      const option = document.createElement("option");
      option.value = biz.id;
      option.textContent = biz.business_name + " (" + (biz.category || "Other") + ")";
      selectEl.appendChild(option);
    }

    if (prevValue && selectEl.querySelector('option[value="' + prevValue + '"]')) {
      selectEl.value = prevValue;
    }
  }

  if (quickListEl) {
    quickListEl.innerHTML = "";
    if (qrBusinessesList.length === 0) {
      quickListEl.innerHTML = '<span class="field-hint">No businesses registered yet. Add one above!</span>';
      return;
    }

    for (let j = 0; j < qrBusinessesList.length; j++) {
      const item = qrBusinessesList[j];
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "btn btn-secondary btn-sm";
      btn.textContent = item.business_name;
      btn.addEventListener("click", function () {
        if (selectEl) {
          selectEl.value = item.id;
        }
        generateQrForBusiness(item);
      });
      quickListEl.appendChild(btn);
    }
  }
}

/**
 * Sets up dropdown change, custom business registration, download PNG, and copy link buttons.
 */
function initQrControls() {
  const selectEl = document.getElementById("qrBusinessSelect");
  const quickForm = document.getElementById("quickRegisterBusinessForm");
  const downloadBtn = document.getElementById("downloadQrBtn");
  const copyBtn = document.getElementById("copyQrUrlBtn");

  if (selectEl) {
    selectEl.addEventListener("change", function () {
      const selectedId = this.value;
      if (!selectedId) {
        return;
      }
      for (let i = 0; i < qrBusinessesList.length; i++) {
        if (qrBusinessesList[i].id === selectedId) {
          generateQrForBusiness(qrBusinessesList[i]);
          break;
        }
      }
    });
  }

  if (quickForm) {
    quickForm.addEventListener("submit", async function (event) {
      event.preventDefault();
      const nameInput = document.getElementById("newQrBusinessName");
      const categorySelect = document.getElementById("newQrBusinessCategory");
      const btn = document.getElementById("generateCustomQrBtn");

      const rawName = (nameInput.value || "").trim();
      const category = categorySelect.value;

      if (rawName.length < 2) {
        showQrAlert("error", "Please enter a business name (at least 2 characters).");
        return;
      }

      if (!isSupabaseConfigured()) {
        showQrAlert("error", "Please configure Supabase in js/supabase.js first.");
        return;
      }

      btn.disabled = true;
      btn.textContent = "Saving...";

      try {
        // Use normalization so existing businesses are reused instead of duplicated
        const business = await findOrCreateBusiness(rawName, category);
        nameInput.value = "";
        qrBusinessesList = await fetchBusinesses();
        renderQrBusinessOptions();

        if (selectEl) {
          selectEl.value = business.id;
        }
        generateQrForBusiness(business);
        showQrAlert("success", "QR code ready for <strong>" + escapeHTML(business.business_name) + "</strong>.");
      } catch (error) {
        showQrAlert("error", "Could not register business: " + escapeHTML(error.message));
      } finally {
        btn.disabled = false;
        btn.textContent = "Save Business & Generate QR Code";
      }
    });
  }

  if (downloadBtn) {
    downloadBtn.addEventListener("click", downloadQrAsPng);
  }

  if (copyBtn) {
    copyBtn.addEventListener("click", function () {
      if (!activeQrUrl) {
        return;
      }
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(activeQrUrl).then(function () {
          copyBtn.textContent = "Copied!";
          setTimeout(function () {
            copyBtn.textContent = "Copy Feedback Link";
          }, 1800);
        });
      }
    });
  }
}

/**
 * Builds the destination feedback URL pointing to index.html for the selected business.
 * @param {object} business
 * @returns {string}
 */
function buildFeedbackUrlForBusiness(business) {
  const targetUrl = new URL("index.html", window.location.href);
  targetUrl.searchParams.set("business_id", business.id);
  targetUrl.searchParams.set("business", business.business_name);
  return targetUrl.toString();
}

/**
 * Renders the QR code into #qrcodeContainer using QRCode.js.
 * @param {object} business
 */
function generateQrForBusiness(business) {
  const container = document.getElementById("qrcodeContainer");
  const titleEl = document.getElementById("qrPosterTitle");
  const badgeEl = document.getElementById("qrCategoryBadge");
  const urlBox = document.getElementById("qrTargetUrl");
  const downloadBtn = document.getElementById("downloadQrBtn");
  const copyBtn = document.getElementById("copyQrUrlBtn");
  const openLinkBtn = document.getElementById("openQrLinkBtn");

  if (!container || typeof QRCode === "undefined") {
    showQrAlert("error", "QRCode.js library could not be loaded.");
    return;
  }

  activeQrBusiness = business;
  activeQrUrl = buildFeedbackUrlForBusiness(business);

  badgeEl.textContent = business.category || "Business";
  titleEl.textContent = business.business_name;
  urlBox.textContent = activeQrUrl;

  // Clear previous QR code before generating a new one
  container.innerHTML = "";
  new QRCode(container, {
    text: activeQrUrl,
    width: 200,
    height: 200,
    colorDark: "#0f172a",
    colorLight: "#ffffff",
    correctLevel: QRCode.CorrectLevel.H
  });

  downloadBtn.disabled = false;
  copyBtn.disabled = false;
  openLinkBtn.href = activeQrUrl;
  openLinkBtn.classList.remove("hidden");
}

/**
 * Downloads the generated QR code canvas/image as a PNG file.
 */
function downloadQrAsPng() {
  if (!activeQrBusiness) {
    return;
  }

  const container = document.getElementById("qrcodeContainer");
  const canvas = container.querySelector("canvas");
  const img = container.querySelector("img");

  let dataUrl = "";
  if (canvas && typeof canvas.toDataURL === "function") {
    dataUrl = canvas.toDataURL("image/png");
  } else if (img && img.src) {
    dataUrl = img.src;
  }

  if (!dataUrl) {
    showQrAlert("error", "Unable to extract QR code image for download.");
    return;
  }

  const fileSlug = (activeQrBusiness.normalized_name || "business").replace(/[^a-z0-9]+/g, "-");
  const link = document.createElement("a");
  link.href = dataUrl;
  link.download = "reviewsense-qr-" + fileSlug + ".png";
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
}

/**
 * Shows a status/error banner on the QR Code Generator page.
 */
function showQrAlert(type, message) {
  const alertEl = document.getElementById("qrAlert");
  if (!alertEl) {
    return;
  }
  alertEl.className = "alert " + (type === "success" ? "alert-success" : "alert-error");
  alertEl.innerHTML = "<div>" + message + "</div>";
  alertEl.classList.remove("hidden");
}
