/* ==========================================================================
   ReviewSense - Home Page (Customer Booking & Feedback Form)
   ==========================================================================
   Handles:
   1. Interactive 5-star rating system (hover + click + keyboard accessible)
   2. Reading URL query parameters (?business_id=... or ?business=...) from QR codes
   3. Loading existing business suggestions into the datalist
   4. Validating customer, business, rating, and feedback fields
   5. Preventing accidental duplicate form submissions
   6. Normalizing business names & saving data to Supabase
   ========================================================================== */

let selectedRating = 0;
let isSubmittingForm = false;
let lockedQrBusinessId = null;

// Friendly experience labels corresponding to 1 to 5 stars
const RATING_LABELS = {
  1: "1 Star - Poor",
  2: "2 Stars - Fair",
  3: "3 Stars - Good",
  4: "4 Stars - Very Good",
  5: "5 Stars - Excellent"
};

document.addEventListener("DOMContentLoaded", function () {
  setDefaultVisitDate();
  initStarRatingWidget();
  initBusinessAutocomplete();
  checkQrCodeUrlParameters();
  initFeedbackFormSubmit();
});

/**
 * Sets the visit date input default to today's date.
 */
function setDefaultVisitDate() {
  const visitDateInput = document.getElementById("visitDate");
  if (visitDateInput && !visitDateInput.value) {
    const today = new Date().toISOString().split("T")[0];
    visitDateInput.value = today;
  }
}

/**
 * Sets up click and hover behavior for the 5-star rating buttons.
 */
function initStarRatingWidget() {
  const starButtons = document.querySelectorAll(".star-btn");
  const ratingInput = document.getElementById("ratingValue");
  const ratingLabelText = document.getElementById("ratingLabelText");
  const experienceSelect = document.getElementById("overallExperience");

  if (!starButtons.length) {
    return;
  }

  function updateStarVisuals(highlightCount, isHover) {
    for (let i = 0; i < starButtons.length; i++) {
      const btn = starButtons[i];
      const value = Number(btn.getAttribute("data-value"));
      btn.classList.remove("active", "hovered");

      if (value <= highlightCount) {
        btn.classList.add(isHover ? "hovered" : "active");
      }
    }
  }

  for (let i = 0; i < starButtons.length; i++) {
    const button = starButtons[i];

    // Preview stars when hovering
    button.addEventListener("mouseenter", function () {
      const hoverVal = Number(this.getAttribute("data-value"));
      updateStarVisuals(hoverVal, true);
    });

    // Restore selected stars when mouse leaves
    button.addEventListener("mouseleave", function () {
      updateStarVisuals(selectedRating, false);
    });

    // Lock in rating when clicked
    button.addEventListener("click", function () {
      selectedRating = Number(this.getAttribute("data-value"));
      ratingInput.value = String(selectedRating);
      updateStarVisuals(selectedRating, false);
      ratingLabelText.textContent = RATING_LABELS[selectedRating] || "Rated";

      // Clear any previous validation error on rating
      document.getElementById("ratingError").textContent = "";

      // Sync the Overall Experience dropdown if user hasn't picked one manually
      if (experienceSelect) {
        const mapExp = {
          1: "Poor",
          2: "Fair",
          3: "Good",
          4: "Very Good",
          5: "Excellent"
        };
        experienceSelect.value = mapExp[selectedRating] || "";
      }
    });
  }
}

/**
 * Loads existing businesses from Supabase into the <datalist> for easy selection.
 */
async function initBusinessAutocomplete() {
  const datalist = document.getElementById("businessSuggestions");
  if (!datalist || !isSupabaseConfigured()) {
    return;
  }

  try {
    const businesses = await fetchBusinesses();
    datalist.innerHTML = "";
    for (let i = 0; i < businesses.length; i++) {
      const option = document.createElement("option");
      option.value = businesses[i].business_name;
      datalist.appendChild(option);
    }
  } catch (error) {
    console.warn("Could not preload business suggestions:", error.message);
  }
}

/**
 * Checks if the user opened the form by scanning a business QR code.
 * Expected URL params: ?business_id=<uuid>&business=<name>
 */
async function checkQrCodeUrlParameters() {
  const params = new URLSearchParams(window.location.search);
  const businessIdParam = params.get("business_id");
  const businessNameParam = params.get("business");
  const categoryParam = params.get("category");

  const businessInput = document.getElementById("businessName");
  const categorySelect = document.getElementById("businessCategory");
  const qrBanner = document.getElementById("qrDetectedBanner");
  const qrDisplayName = document.getElementById("qrBusinessDisplayName");
  const unlockBtn = document.getElementById("unlockBusinessBtn");

  if (!businessIdParam && !businessNameParam) {
    return;
  }

  let resolvedName = businessNameParam ? formatBusinessDisplayName(businessNameParam) : "";
  let resolvedCategory = categoryParam || "";

  // If business_id is present and Supabase is configured, fetch exact business details
  if (businessIdParam && isSupabaseConfigured()) {
    try {
      const business = await fetchBusinessById(businessIdParam);
      if (business) {
        lockedQrBusinessId = business.id;
        resolvedName = business.business_name;
        resolvedCategory = business.category;
      }
    } catch (error) {
      console.warn("Could not fetch QR business by ID:", error.message);
    }
  }

  if (resolvedName && businessInput) {
    businessInput.value = resolvedName;
    businessInput.readOnly = true;
    businessInput.style.backgroundColor = "#f1f5f9";
  }

  if (resolvedCategory && categorySelect) {
    categorySelect.value = resolvedCategory;
  }

  if (qrBanner && qrDisplayName && resolvedName) {
    qrDisplayName.textContent = resolvedName;
    qrBanner.classList.remove("hidden");
  }

  if (unlockBtn) {
    unlockBtn.addEventListener("click", function () {
      lockedQrBusinessId = null;
      if (businessInput) {
        businessInput.readOnly = false;
        businessInput.style.backgroundColor = "#ffffff";
        businessInput.focus();
      }
      if (qrBanner) {
        qrBanner.classList.add("hidden");
      }
    });
  }
}

/**
 * Clears all validation error messages and red input borders.
 */
function clearFormErrors() {
  const errorIds = [
    "customerNameError",
    "customerEmailError",
    "customerPhoneError",
    "businessNameError",
    "ratingError",
    "feedbackTextError"
  ];
  for (let i = 0; i < errorIds.length; i++) {
    const el = document.getElementById(errorIds[i]);
    if (el) {
      el.textContent = "";
    }
  }

  const invalidInputs = document.querySelectorAll(".input-error");
  for (let j = 0; j < invalidInputs.length; j++) {
    invalidInputs[j].classList.remove("input-error");
  }
}

/**
 * Displays an inline error message below a specific form field.
 * @param {string} inputId
 * @param {string} errorId
 * @param {string} message
 */
function setFieldError(inputId, errorId, message) {
  const inputEl = document.getElementById(inputId);
  const errorEl = document.getElementById(errorId);
  if (inputEl) {
    inputEl.classList.add("input-error");
  }
  if (errorEl) {
    errorEl.textContent = message;
  }
}

/**
 * Shows a top alert banner above the form.
 * @param {string} type - "success" or "error"
 * @param {string} htmlMessage
 */
function showFormAlert(type, htmlMessage) {
  const alertBox = document.getElementById("formAlert");
  if (!alertBox) {
    return;
  }
  alertBox.className = "alert " + (type === "success" ? "alert-success" : "alert-error");
  alertBox.innerHTML = "<div>" + htmlMessage + "</div>";
  alertBox.classList.remove("hidden");
  alertBox.scrollIntoView({ behavior: "smooth", block: "nearest" });
}

/**
 * Validates all required fields in the booking/feedback form.
 * @returns {boolean}
 */
function validateBookingForm() {
  clearFormErrors();
  let isValid = true;

  const customerName = document.getElementById("customerName").value.trim();
  const customerEmail = document.getElementById("customerEmail").value.trim();
  const customerPhone = document.getElementById("customerPhone").value.trim();
  const businessName = document.getElementById("businessName").value.trim();
  const feedbackText = document.getElementById("feedbackText").value.trim();

  if (customerName.length < 2) {
    setFieldError("customerName", "customerNameError", "Please enter your full name (at least 2 characters).");
    isValid = false;
  }

  const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  if (!emailPattern.test(customerEmail)) {
    setFieldError("customerEmail", "customerEmailError", "Please enter a valid email address.");
    isValid = false;
  }

  if (customerPhone.length > 0) {
    const digitsOnly = customerPhone.replace(/\D/g, "");
    if (digitsOnly.length < 7 || digitsOnly.length > 15) {
      setFieldError("customerPhone", "customerPhoneError", "Phone number should have between 7 and 15 digits.");
      isValid = false;
    }
  }

  if (businessName.length < 2) {
    setFieldError("businessName", "businessNameError", "Please enter the business or company name.");
    isValid = false;
  }

  if (selectedRating < 1 || selectedRating > 5) {
    document.getElementById("ratingError").textContent = "Please select a star rating from 1 to 5.";
    isValid = false;
  }

  if (feedbackText.length < 5) {
    setFieldError("feedbackText", "feedbackTextError", "Please write at least 5 characters of feedback.");
    isValid = false;
  }

  return isValid;
}

/**
 * Resets the form state including the 5-star selection.
 */
function resetFeedbackFormState() {
  const form = document.getElementById("feedbackForm");
  const ratingInput = document.getElementById("ratingValue");
  const ratingLabelText = document.getElementById("ratingLabelText");
  const starButtons = document.querySelectorAll(".star-btn");
  const businessInput = document.getElementById("businessName");
  const savedBusinessValue = lockedQrBusinessId && businessInput ? businessInput.value : "";

  if (form) {
    form.reset();
  }

  selectedRating = 0;
  if (ratingInput) {
    ratingInput.value = "";
  }
  if (ratingLabelText) {
    ratingLabelText.textContent = "Click a star to rate (1 to 5)";
  }
  for (let i = 0; i < starButtons.length; i++) {
    starButtons[i].classList.remove("active", "hovered");
  }

  // Keep QR pre-filled business name if user came from a QR code
  if (lockedQrBusinessId && businessInput && savedBusinessValue) {
    businessInput.value = savedBusinessValue;
  }

  setDefaultVisitDate();
  clearFormErrors();
}

/**
 * Handles form submission, prevents duplicate clicks, normalizes business name,
 * and saves both business and review records in Supabase.
 */
function initFeedbackFormSubmit() {
  const form = document.getElementById("feedbackForm");
  const resetBtn = document.getElementById("resetBtn");
  const submitBtn = document.getElementById("submitBtn");

  if (!form) {
    return;
  }

  if (resetBtn) {
    resetBtn.addEventListener("click", function (event) {
      event.preventDefault();
      resetFeedbackFormState();
    });
  }

  form.addEventListener("submit", async function (event) {
    event.preventDefault();

    // Prevent accidental duplicate submissions while already submitting
    if (isSubmittingForm) {
      return;
    }

    if (!validateBookingForm()) {
      showFormAlert("error", "<strong>Please fix the highlighted fields</strong> before submitting your feedback.");
      return;
    }

    if (!isSupabaseConfigured()) {
      showFormAlert(
        "error",
        "<strong>Supabase is not configured yet.</strong> Please add your Supabase URL and Anon Key in <code>js/supabase.js</code>."
      );
      return;
    }

    isSubmittingForm = true;
    submitBtn.disabled = true;
    submitBtn.textContent = "Submitting...";

    try {
      const customerName = document.getElementById("customerName").value.trim();
      const customerEmail = document.getElementById("customerEmail").value.trim();
      const customerPhone = document.getElementById("customerPhone").value.trim();
      const rawBusinessName = document.getElementById("businessName").value.trim();
      const businessCategory = document.getElementById("businessCategory").value;
      const serviceReceived = document.getElementById("serviceReceived").value.trim();
      const feedbackText = document.getElementById("feedbackText").value.trim();
      const visitDate = document.getElementById("visitDate").value;

      // Step 1: Resolve business record via normalization (or locked QR business ID)
      let businessRecord = null;
      if (lockedQrBusinessId) {
        businessRecord = await fetchBusinessById(lockedQrBusinessId);
      }
      if (!businessRecord) {
        businessRecord = await findOrCreateBusiness(rawBusinessName, businessCategory);
      }

      // Step 2: Insert customer review linked via business_id foreign key
      await submitReviewRecord({
        business_id: businessRecord.id,
        customer_name: customerName,
        customer_email: customerEmail,
        customer_phone: customerPhone,
        service_received: serviceReceived,
        rating: selectedRating,
        feedback: feedbackText,
        visit_date: visitDate
      });

      const submittedStars = selectedRating;
      resetFeedbackFormState();
      initBusinessAutocomplete();

      showFormAlert(
        "success",
        "<strong>Thank you, " +
          escapeHTML(customerName) +
          "!</strong> Your " +
          submittedStars +
          "-star review for <strong>" +
          escapeHTML(businessRecord.business_name) +
          '</strong> has been saved. <a href="dashboard.html" style="text-decoration:underline; margin-left:6px;">View on Dashboard &rarr;</a>'
      );
    } catch (error) {
      console.error("Submission error:", error);
      showFormAlert("error", "<strong>Submission Failed:</strong> " + escapeHTML(error.message));
    } finally {
      isSubmittingForm = false;
      submitBtn.disabled = false;
      submitBtn.textContent = "Submit Feedback";
    }
  });
}
