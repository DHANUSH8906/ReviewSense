/* ==========================================================================
   ReviewSense - Businesses Directory Page
   ==========================================================================
   Groups all reviews by business_id and displays per-company stats,
   average star ratings, and quick links to View Reviews or Generate QR.
   ========================================================================== */

let directoryBusinesses = [];
let reviewsByBusinessId = {};
let onlyThreeRestaurantsMode = false;

document.addEventListener("DOMContentLoaded", function () {
  initDirectoryFilters();
  loadBusinessesDirectory();
});

/**
 * Fetches businesses and reviews from Supabase and groups reviews by business_id.
 */
async function loadBusinessesDirectory() {
  const statusEl = document.getElementById("businessesStatus");
  const gridEl = document.getElementById("businessesGrid");

  if (!isSupabaseConfigured()) {
    statusEl.textContent = "Supabase setup required.";
    gridEl.innerHTML =
      '<div class="empty-state" style="grid-column:1/-1;">' +
      "<h3>Supabase Not Configured Yet</h3>" +
      "<p>Add your Supabase URL and Anon Key in <code>js/supabase.js</code> to load businesses.</p>" +
      "</div>";
    return;
  }

  try {
    statusEl.textContent = "Loading businesses from Supabase...";
    directoryBusinesses = await fetchBusinesses();
    const allReviews = await fetchReviews(false);

    // Group reviews into a dictionary keyed by business_id
    reviewsByBusinessId = {};
    for (let i = 0; i < allReviews.length; i++) {
      const review = allReviews[i];
      if (!reviewsByBusinessId[review.business_id]) {
        reviewsByBusinessId[review.business_id] = [];
      }
      reviewsByBusinessId[review.business_id].push(review);
    }

    populateCategoryFilter();
    renderBusinessesDirectory();
  } catch (error) {
    console.error("Businesses directory error:", error);
    statusEl.textContent = "Error: " + error.message;
  }
}

/**
 * Populates the category dropdown from loaded businesses.
 */
function populateCategoryFilter() {
  const selectEl = document.getElementById("categoryFilterSelect");
  if (!selectEl) {
    return;
  }

  const seenCategories = {};
  selectEl.innerHTML = '<option value="all">All Categories</option>';

  for (let i = 0; i < directoryBusinesses.length; i++) {
    const cat = directoryBusinesses[i].category || "Other";
    if (!seenCategories[cat]) {
      seenCategories[cat] = true;
      const option = document.createElement("option");
      option.value = cat;
      option.textContent = cat;
      selectEl.appendChild(option);
    }
  }
}

/**
 * Sets up live search and category filter listeners.
 */
function initDirectoryFilters() {
  const searchInput = document.getElementById("businessSearchInput");
  const categorySelect = document.getElementById("categoryFilterSelect");
  const onlyThreeBtn = document.getElementById("onlyThreeRestaurantsBtn");
  const resetBtn = document.getElementById("resetBusinessFiltersBtn");

  if (searchInput) {
    searchInput.addEventListener("input", renderBusinessesDirectory);
  }
  if (categorySelect) {
    categorySelect.addEventListener("change", renderBusinessesDirectory);
  }
  if (onlyThreeBtn) {
    onlyThreeBtn.addEventListener("click", function () {
      onlyThreeRestaurantsMode = !onlyThreeRestaurantsMode;
      onlyThreeBtn.className = onlyThreeRestaurantsMode ? "btn btn-primary" : "btn btn-secondary";
      renderBusinessesDirectory();
    });
  }
  if (resetBtn) {
    resetBtn.addEventListener("click", function () {
      if (searchInput) searchInput.value = "";
      if (categorySelect) categorySelect.value = "all";
      onlyThreeRestaurantsMode = false;
      if (onlyThreeBtn) onlyThreeBtn.className = "btn btn-secondary";
      renderBusinessesDirectory();
    });
  }
}

/**
 * Filters and renders business cards in the directory grid.
 */
function renderBusinessesDirectory() {
  const searchTerm = (document.getElementById("businessSearchInput").value || "").trim().toLowerCase();
  const selectedCategory = document.getElementById("categoryFilterSelect").value;
  const gridEl = document.getElementById("businessesGrid");
  const statusEl = document.getElementById("businessesStatus");

  const matchingBusinesses = [];
  for (let i = 0; i < directoryBusinesses.length; i++) {
    const biz = directoryBusinesses[i];
    if (onlyThreeRestaurantsMode) {
      if ((biz.category || "Other") !== "Restaurant & Dining") {
        continue;
      }
      if (matchingBusinesses.length >= 3) {
        break;
      }
    } else if (selectedCategory !== "all" && (biz.category || "Other") !== selectedCategory) {
      continue;
    }
    if (searchTerm && biz.business_name.toLowerCase().indexOf(searchTerm) === -1) {
      continue;
    }
    matchingBusinesses.push(biz);
  }

  statusEl.textContent =
    "Showing " +
    matchingBusinesses.length +
    (matchingBusinesses.length === 1 ? " business" : " businesses");

  gridEl.innerHTML = "";

  if (matchingBusinesses.length === 0) {
    gridEl.innerHTML =
      '<div class="empty-state" style="grid-column:1/-1;">' +
      "<h3>No Businesses Found</h3>" +
      '<p>Submit a review on the <a href="index.html">Home page</a> to register a business automatically.</p>' +
      "</div>";
    return;
  }

  for (let j = 0; j < matchingBusinesses.length; j++) {
    const business = matchingBusinesses[j];
    const bizReviews = reviewsByBusinessId[business.id] || [];
    const stats = calculateReviewStats(bizReviews);
    const avgDisplay = stats.totalReviews > 0 ? stats.averageRating.toFixed(1) : "0.0";
    const latestFeedback =
      bizReviews.length > 0
        ? escapeHTML(bizReviews[0].feedback.slice(0, 110)) + (bizReviews[0].feedback.length > 110 ? "..." : "")
        : "No written feedback yet.";

    const card = document.createElement("article");
    card.className = "card card-hover business-card";
    card.innerHTML =
      "<div>" +
        '<div style="display:flex; justify-content:space-between; align-items:flex-start; gap:8px; margin-bottom:10px;">' +
          '<span class="badge badge-indigo">' + escapeHTML(business.category || "Other") + "</span>" +
          '<span class="field-hint">Key: <code>' + escapeHTML(business.normalized_name) + "</code></span>" +
        "</div>" +
        '<h2 class="card-title" style="margin-bottom:6px;">' + escapeHTML(business.business_name) + "</h2>" +
        '<p class="card-subtitle" style="margin-bottom:14px;">"' + latestFeedback + '"</p>' +
      "</div>" +
      "<div>" +
        '<div class="business-card-stats" style="margin-bottom:14px;">' +
          "<div>" +
            '<div class="stat-label">Average Rating</div>' +
            '<div style="display:flex; align-items:center; gap:6px; margin-top:2px;">' +
              "<strong>" + avgDisplay + "</strong>" +
              renderStarsHTML(stats.averageRating) +
            "</div>" +
          "</div>" +
          '<div style="text-align:right;">' +
            '<div class="stat-label">Reviews</div>' +
            "<strong>" + stats.totalReviews + "</strong>" +
          "</div>" +
        "</div>" +
        '<div class="business-card-actions">' +
          '<a href="reviews.html?business_id=' + encodeURIComponent(business.id) + '" class="btn btn-navy btn-sm">View Reviews</a>' +
          '<a href="qr-code.html?business_id=' + encodeURIComponent(business.id) + '" class="btn btn-secondary btn-sm">Generate QR</a>' +
        "</div>" +
      "</div>";

    gridEl.appendChild(card);
  }
}
