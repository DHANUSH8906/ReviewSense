/* ==========================================================================
   ReviewSense - Dashboard Analytics & Review Management
   ==========================================================================
   Handles:
   1. Fetching businesses, reviews, and customer count from Supabase
   2. Calculating overview KPIs (Total Businesses, Reviews, Avg Rating, Customers)
   3. Filtering reviews by business ID, star rating, and search query
   4. Displaying the selected business's 5-star rating distribution summary
   5. Optional Admin Sign-In (Supabase Auth) to view private contact details
   ========================================================================== */

let allBusinesses = [];
let allReviews = [];
let totalUniqueCustomers = 0;
let isAdminSignedIn = false;

document.addEventListener("DOMContentLoaded", function () {
  initDashboardFilters();
  initAdminAuthModal();
  loadDashboardData();
});

/**
 * Loads businesses, reviews, and unique customer count from Supabase.
 */
async function loadDashboardData() {
  const reviewsContainer = document.getElementById("dashboardReviewsList");
  const countLabel = document.getElementById("reviewsCountLabel");

  if (!isSupabaseConfigured()) {
    updateOverviewCards(0, 0, 0, 0);
    renderRatingDistribution([], null);
    if (countLabel) {
      countLabel.textContent = "Configure Supabase credentials in js/supabase.js to load live reviews.";
    }
    if (reviewsContainer) {
      reviewsContainer.innerHTML =
        '<div class="empty-state" style="grid-column:1/-1;">' +
        "<h3>Supabase Not Configured Yet</h3>" +
        "<p>Add your Supabase URL and Anon Key in <code>js/supabase.js</code> and run the SQL schema to begin.</p>" +
        "</div>";
    }
    return;
  }

  try {
    if (countLabel) {
      countLabel.textContent = "Loading latest reviews from Supabase...";
    }

    // Check if an admin is currently signed in via Supabase Auth
    const client = getSupabaseClient();
    const sessionResult = await client.auth.getSession();
    isAdminSignedIn = Boolean(sessionResult.data && sessionResult.data.session);
    updateAdminBadgeUI(sessionResult.data ? sessionResult.data.session : null);

    // Fetch businesses, reviews, and total customer count
    allBusinesses = await fetchBusinesses();
    allReviews = await fetchReviews(isAdminSignedIn);
    totalUniqueCustomers = await fetchTotalCustomers(allReviews);

    // Populate Business filter dropdown (keep current selection if still valid)
    populateBusinessFilterDropdown();

    // Update top Overview Stat Cards using all stored data
    const overallStats = calculateReviewStats(allReviews);
    updateOverviewCards(
      allBusinesses.length,
      overallStats.totalReviews,
      overallStats.averageRating,
      totalUniqueCustomers
    );

    // Apply current filters to render Summary + Review Cards
    applyDashboardFilters();
  } catch (error) {
    console.error("Dashboard load error:", error);
    showDashboardAlert("error", "Could not load dashboard data: " + escapeHTML(error.message));
  }
}

/**
 * Updates the 4 overview KPI cards on the Dashboard.
 */
function updateOverviewCards(totalBiz, totalRev, avgRating, totalCust) {
  document.getElementById("statTotalBusinesses").textContent = String(totalBiz);
  document.getElementById("statTotalReviews").textContent = String(totalRev);
  document.getElementById("statAverageRating").textContent = avgRating > 0 ? avgRating.toFixed(1) + " ★" : "0.0";
  document.getElementById("statTotalCustomers").textContent = String(totalCust);
}

/**
 * Populates the "Filter by Business" dropdown using businesses from Supabase.
 */
function populateBusinessFilterDropdown() {
  const selectEl = document.getElementById("filterBusinessSelect");
  if (!selectEl) {
    return;
  }

  const previousValue = selectEl.value;
  selectEl.innerHTML = '<option value="all">All Businesses</option>';

  for (let i = 0; i < allBusinesses.length; i++) {
    const biz = allBusinesses[i];
    const option = document.createElement("option");
    option.value = biz.id;
    option.textContent = biz.business_name + " (" + (biz.category || "Other") + ")";
    selectEl.appendChild(option);
  }

  // Restore previous selection if it still exists
  if (previousValue && selectEl.querySelector('option[value="' + previousValue + '"]')) {
    selectEl.value = previousValue;
  }
}

/**
 * Registers event listeners for filter inputs and refresh button.
 */
function initDashboardFilters() {
  const searchInput = document.getElementById("searchBusinessInput");
  const businessSelect = document.getElementById("filterBusinessSelect");
  const ratingSelect = document.getElementById("filterRatingSelect");
  const resetBtn = document.getElementById("resetFiltersBtn");
  const refreshBtn = document.getElementById("refreshDashboardBtn");

  if (searchInput) {
    searchInput.addEventListener("input", applyDashboardFilters);
  }
  if (businessSelect) {
    businessSelect.addEventListener("change", applyDashboardFilters);
  }
  if (ratingSelect) {
    ratingSelect.addEventListener("change", applyDashboardFilters);
  }
  if (resetBtn) {
    resetBtn.addEventListener("click", function () {
      if (searchInput) searchInput.value = "";
      if (businessSelect) businessSelect.value = "all";
      if (ratingSelect) ratingSelect.value = "all";
      applyDashboardFilters();
    });
  }
  if (refreshBtn) {
    refreshBtn.addEventListener("click", function () {
      loadDashboardData();
    });
  }
}

/**
 * Filters allReviews based on selected business, star rating, and search text,
 * then updates both the Business Review Summary and the Review Cards list.
 */
function applyDashboardFilters() {
  const searchTerm = (document.getElementById("searchBusinessInput").value || "").trim().toLowerCase();
  const selectedBusinessId = document.getElementById("filterBusinessSelect").value;
  const selectedRating = document.getElementById("filterRatingSelect").value;

  // Step 1: Collect reviews for the selected business (used for Business Summary & distribution)
  const businessScopedReviews = [];
  for (let i = 0; i < allReviews.length; i++) {
    const rev = allReviews[i];
    if (selectedBusinessId === "all" || rev.business_id === selectedBusinessId) {
      businessScopedReviews.push(rev);
    }
  }

  // Find selected business object if one specific business is chosen
  let selectedBusinessObj = null;
  if (selectedBusinessId !== "all") {
    for (let j = 0; j < allBusinesses.length; j++) {
      if (allBusinesses[j].id === selectedBusinessId) {
        selectedBusinessObj = allBusinesses[j];
        break;
      }
    }
  }

  renderRatingDistribution(businessScopedReviews, selectedBusinessObj);

  // Step 2: Further filter by star rating and search text for the review cards
  const filteredReviews = [];
  for (let k = 0; k < businessScopedReviews.length; k++) {
    const item = businessScopedReviews[k];

    if (selectedRating !== "all" && Number(item.rating) !== Number(selectedRating)) {
      continue;
    }

    if (searchTerm) {
      const searchable =
        (item.business_name || "").toLowerCase() +
        " " +
        (item.customer_name || "").toLowerCase() +
        " " +
        (item.feedback || "").toLowerCase() +
        " " +
        (item.service_received || "").toLowerCase();

      if (searchable.indexOf(searchTerm) === -1) {
        continue;
      }
    }

    filteredReviews.push(item);
  }

  renderDashboardReviewCards(filteredReviews);
}

/**
 * Renders the 5-star rating distribution bars and average score summary.
 * @param {Array} reviewsList
 * @param {object|null} businessObj
 */
function renderRatingDistribution(reviewsList, businessObj) {
  const titleEl = document.getElementById("summaryBusinessTitle");
  const subtitleEl = document.getElementById("summaryBusinessSubtitle");
  const actionsEl = document.getElementById("summaryActions");
  const qrLinkEl = document.getElementById("summaryQrLink");
  const avgScoreEl = document.getElementById("summaryAvgScore");
  const avgStarsEl = document.getElementById("summaryAvgStars");
  const countTextEl = document.getElementById("summaryReviewCountText");
  const barsContainer = document.getElementById("ratingDistributionBars");

  const stats = calculateReviewStats(reviewsList);

  if (businessObj) {
    titleEl.textContent = businessObj.business_name + " — Review Summary";
    subtitleEl.textContent = "Category: " + (businessObj.category || "Other") + " • Organized by Business ID";
    actionsEl.classList.remove("hidden");
    qrLinkEl.href = "qr-code.html?business_id=" + encodeURIComponent(businessObj.id);
  } else {
    titleEl.textContent = "Overall Rating Distribution";
    subtitleEl.textContent = "Select a specific business above to inspect its individual breakdown.";
    actionsEl.classList.add("hidden");
  }

  avgScoreEl.textContent = stats.totalReviews > 0 ? stats.averageRating.toFixed(1) : "0.0";
  avgStarsEl.innerHTML = renderStarsHTML(stats.averageRating);
  countTextEl.textContent =
    "Based on " + stats.totalReviews + (stats.totalReviews === 1 ? " review" : " reviews");

  barsContainer.innerHTML = "";
  for (let star = 5; star >= 1; star--) {
    const count = stats.distribution[star];
    const percent = stats.totalReviews > 0 ? Math.round((count / stats.totalReviews) * 100) : 0;

    const row = document.createElement("div");
    row.className = "rating-bar-row";
    row.innerHTML =
      "<span>" + star + " &#9733;</span>" +
      '<div class="rating-track"><div class="rating-fill" style="width:' + percent + '%;"></div></div>' +
      '<span style="text-align:right;">' + count + " (" + percent + "%)</span>";
    barsContainer.appendChild(row);
  }
}

/**
 * Renders the filtered review cards in the Review Management section.
 * @param {Array} reviewsList
 */
function renderDashboardReviewCards(reviewsList) {
  const container = document.getElementById("dashboardReviewsList");
  const countLabel = document.getElementById("reviewsCountLabel");
  if (!container) {
    return;
  }

  countLabel.textContent =
    "Showing " + reviewsList.length + (reviewsList.length === 1 ? " review" : " reviews");

  container.innerHTML = "";

  if (reviewsList.length === 0) {
    container.innerHTML =
      '<div class="empty-state" style="grid-column:1/-1;">' +
      "<h3>No Reviews Match Your Filters</h3>" +
      '<p>Try clearing filters or <a href="index.html">submit a new customer review</a>.</p>' +
      "</div>";
    return;
  }

  for (let i = 0; i < reviewsList.length; i++) {
    const card = createReviewCardElement(reviewsList[i], isAdminSignedIn);
    container.appendChild(card);
  }
}

/**
 * Displays a dashboard status or error banner.
 */
function showDashboardAlert(type, message) {
  const alertEl = document.getElementById("dashboardAlert");
  if (!alertEl) {
    return;
  }
  alertEl.className = "alert " + (type === "success" ? "alert-success" : "alert-error");
  alertEl.innerHTML = "<div>" + message + "</div>";
  alertEl.classList.remove("hidden");
}

/**
 * Sets up the optional Admin Sign-In modal using Supabase Auth.
 */
function initAdminAuthModal() {
  const authBtn = document.getElementById("adminAuthBtn");
  const modal = document.getElementById("adminLoginModal");
  const closeBtn = document.getElementById("closeAdminModalBtn");
  const form = document.getElementById("adminLoginForm");
  const modalError = document.getElementById("adminModalError");

  if (!authBtn || !modal) {
    return;
  }

  authBtn.addEventListener("click", async function () {
    const client = getSupabaseClient();
    if (!client) {
      showDashboardAlert("error", "Configure Supabase credentials in js/supabase.js first.");
      return;
    }

    if (isAdminSignedIn) {
      await client.auth.signOut();
      isAdminSignedIn = false;
      showDashboardAlert("success", "Signed out of Admin View. Private customer contacts are now hidden.");
      loadDashboardData();
      return;
    }

    modalError.classList.add("hidden");
    modal.classList.remove("hidden");
  });

  if (closeBtn) {
    closeBtn.addEventListener("click", function () {
      modal.classList.add("hidden");
    });
  }

  if (form) {
    form.addEventListener("submit", async function (event) {
      event.preventDefault();
      const client = getSupabaseClient();
      if (!client) {
        return;
      }

      const email = document.getElementById("adminEmail").value.trim();
      const password = document.getElementById("adminPassword").value;
      const submitBtn = document.getElementById("adminSignInSubmit");

      submitBtn.disabled = true;
      submitBtn.textContent = "Signing in...";
      modalError.classList.add("hidden");

      try {
        const result = await client.auth.signInWithPassword({
          email: email,
          password: password
        });

        if (result.error) {
          modalError.textContent = result.error.message;
          modalError.classList.remove("hidden");
        } else {
          modal.classList.add("hidden");
          form.reset();
          showDashboardAlert("success", "Signed in as Admin. Customer contact details are now visible.");
          await loadDashboardData();
        }
      } catch (err) {
        modalError.textContent = err.message;
        modalError.classList.remove("hidden");
      } finally {
        submitBtn.disabled = false;
        submitBtn.textContent = "Sign In";
      }
    });
  }
}

/**
 * Updates the Admin Status badge and button text.
 */
function updateAdminBadgeUI(session) {
  const badge = document.getElementById("adminStatusBadge");
  const btn = document.getElementById("adminAuthBtn");
  if (!badge || !btn) {
    return;
  }

  if (session && session.user) {
    badge.textContent = "Admin: " + (session.user.email || "Signed In");
    badge.className = "badge badge-success";
    btn.textContent = "Sign Out";
  } else {
    badge.textContent = "Public Safe View";
    badge.className = "badge";
    btn.textContent = "Admin Sign-In";
  }
}
