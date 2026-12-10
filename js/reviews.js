/* ==========================================================================
   ReviewSense - All Reviews Explorer Page
   ==========================================================================
   Handles:
   1. Loading businesses & reviews from Supabase
   2. Pre-filtering if ?business_id=<id> is passed from the Businesses page
   3. Searching, filtering by business/star rating, and sorting reviews
   ========================================================================== */

let explorerBusinesses = [];
let explorerReviews = [];

document.addEventListener("DOMContentLoaded", function () {
  initReviewsPageControls();
  loadReviewsPageData();
});

/**
 * Fetches businesses and public reviews from Supabase.
 */
async function loadReviewsPageData() {
  const container = document.getElementById("reviewsContainer");
  const summaryMeta = document.getElementById("reviewsSummaryMeta");

  if (!isSupabaseConfigured()) {
    summaryMeta.textContent = "Supabase setup required.";
    container.innerHTML =
      '<div class="empty-state" style="grid-column:1/-1;">' +
      "<h3>Supabase Not Configured Yet</h3>" +
      "<p>Add your Supabase URL and Anon Key in <code>js/supabase.js</code> to view customer reviews.</p>" +
      "</div>";
    return;
  }

  try {
    summaryMeta.textContent = "Loading reviews from Supabase...";
    explorerBusinesses = await fetchBusinesses();
    explorerReviews = await fetchReviews(false);

    populateReviewsBusinessDropdown();

    // Check if ?business_id=... was passed in URL
    const params = new URLSearchParams(window.location.search);
    const businessIdParam = params.get("business_id");
    const businessFilter = document.getElementById("reviewsBusinessFilter");
    if (businessIdParam && businessFilter && businessFilter.querySelector('option[value="' + businessIdParam + '"]')) {
      businessFilter.value = businessIdParam;
    }

    renderFilteredReviews();
  } catch (error) {
    console.error("Reviews page error:", error);
    summaryMeta.textContent = "Error: " + error.message;
  }
}

/**
 * Populates the business dropdown filter.
 */
function populateReviewsBusinessDropdown() {
  const selectEl = document.getElementById("reviewsBusinessFilter");
  if (!selectEl) {
    return;
  }

  selectEl.innerHTML = '<option value="all">All Businesses</option>';
  for (let i = 0; i < explorerBusinesses.length; i++) {
    const biz = explorerBusinesses[i];
    const option = document.createElement("option");
    option.value = biz.id;
    option.textContent = biz.business_name;
    selectEl.appendChild(option);
  }
}

/**
 * Attaches listeners to search, filters, sort dropdown, and reset button.
 */
function initReviewsPageControls() {
  const searchInput = document.getElementById("reviewsSearchInput");
  const businessSelect = document.getElementById("reviewsBusinessFilter");
  const ratingSelect = document.getElementById("reviewsRatingFilter");
  const sortSelect = document.getElementById("reviewsSortSelect");
  const resetBtn = document.getElementById("reviewsResetBtn");

  if (searchInput) searchInput.addEventListener("input", renderFilteredReviews);
  if (businessSelect) businessSelect.addEventListener("change", renderFilteredReviews);
  if (ratingSelect) ratingSelect.addEventListener("change", renderFilteredReviews);
  if (sortSelect) sortSelect.addEventListener("change", renderFilteredReviews);

  if (resetBtn) {
    resetBtn.addEventListener("click", function () {
      if (searchInput) searchInput.value = "";
      if (businessSelect) businessSelect.value = "all";
      if (ratingSelect) ratingSelect.value = "all";
      if (sortSelect) sortSelect.value = "newest";
      renderFilteredReviews();
    });
  }
}

/**
 * Filters, sorts, and displays reviews in the Reviews container.
 */
function renderFilteredReviews() {
  const searchTerm = (document.getElementById("reviewsSearchInput").value || "").trim().toLowerCase();
  const businessId = document.getElementById("reviewsBusinessFilter").value;
  const ratingFilter = document.getElementById("reviewsRatingFilter").value;
  const sortBy = document.getElementById("reviewsSortSelect").value;

  const container = document.getElementById("reviewsContainer");
  const summaryHeading = document.getElementById("reviewsSummaryHeading");
  const summaryMeta = document.getElementById("reviewsSummaryMeta");

  const filtered = [];
  for (let i = 0; i < explorerReviews.length; i++) {
    const rev = explorerReviews[i];

    if (businessId !== "all" && rev.business_id !== businessId) {
      continue;
    }

    if (ratingFilter !== "all" && Number(rev.rating) !== Number(ratingFilter)) {
      continue;
    }

    if (searchTerm) {
      const combined =
        (rev.business_name || "").toLowerCase() +
        " " +
        (rev.customer_name || "").toLowerCase() +
        " " +
        (rev.feedback || "").toLowerCase() +
        " " +
        (rev.service_received || "").toLowerCase();
      if (combined.indexOf(searchTerm) === -1) {
        continue;
      }
    }

    filtered.push(rev);
  }

  // Sort the filtered array
  filtered.sort(function (a, b) {
    if (sortBy === "oldest") {
      return new Date(a.created_at) - new Date(b.created_at);
    }
    if (sortBy === "highest") {
      return Number(b.rating) - Number(a.rating);
    }
    if (sortBy === "lowest") {
      return Number(a.rating) - Number(b.rating);
    }
    return new Date(b.created_at) - new Date(a.created_at);
  });

  const stats = calculateReviewStats(filtered);
  summaryHeading.textContent =
    "Showing " + filtered.length + (filtered.length === 1 ? " Review" : " Reviews");
  summaryMeta.textContent =
    filtered.length > 0
      ? "Average Rating for current selection: " + stats.averageRating.toFixed(1) + " / 5.0"
      : "No matching reviews found.";

  container.innerHTML = "";

  if (filtered.length === 0) {
    container.innerHTML =
      '<div class="empty-state" style="grid-column:1/-1;">' +
      "<h3>No Customer Reviews Found</h3>" +
      '<p>Adjust your search filters or <a href="index.html">submit a review</a>.</p>' +
      "</div>";
    return;
  }

  for (let j = 0; j < filtered.length; j++) {
    container.appendChild(createReviewCardElement(filtered[j], false));
  }
}
