/* ==========================================================================
   ReviewSense - Fake Company Login & 3-Restaurant Filter Demo
   ==========================================================================
   Provides:
   1. Hardcoded fake login credentials (ID + Password) for 3 companies
   2. Separate sample data for each company (persisted in localStorage)
   3. Ability for each logged-in company to add new entries under its account
   4. A "Show Only 3 Restaurants" filter over the demo dataset (which also
      includes 3 non-restaurant companies so the filter difference is clear)
   ========================================================================== */

const DEMO_COMPANIES = [
  {
    id: "abc_rest",
    password: "abc123",
    name: "ABC Restaurant",
    category: "Restaurant & Dining",
    location: "MG Road"
  },
  {
    id: "spice_garden",
    password: "spice123",
    name: "Spice Garden Restaurant",
    category: "Restaurant & Dining",
    location: "Indiranagar"
  },
  {
    id: "ocean_bistro",
    password: "ocean123",
    name: "Ocean View Bistro",
    category: "Restaurant & Dining",
    location: "Beachfront Avenue"
  }
];

// Additional non-restaurant businesses so "Show Only 3 Restaurants" clearly filters out non-restaurants
const EXTRA_NON_RESTAURANT_COMPANIES = [
  {
    id: "xyz_hotel",
    name: "XYZ Hotel",
    category: "Hotel & Hospitality",
    location: "Airport Road"
  },
  {
    id: "green_spa",
    name: "Green Leaf Spa",
    category: "Healthcare & Spa",
    location: "Jayanagar"
  },
  {
    id: "smart_elec",
    name: "Smart Electronics",
    category: "Retail & Electronics",
    location: "Tech Market"
  }
];

const INITIAL_DEMO_REVIEWS = [
  // Company 1: ABC Restaurant
  {
    id: "demo-1",
    companyId: "abc_rest",
    business_name: "ABC Restaurant",
    category: "Restaurant & Dining",
    customer_name: "Priya Sharma",
    service_received: "South Indian Thali",
    rating: 5,
    feedback: "Authentic flavors and super fast table service!",
    created_at: "2026-12-08T13:20:00Z"
  },
  {
    id: "demo-2",
    companyId: "abc_rest",
    business_name: "ABC Restaurant",
    category: "Restaurant & Dining",
    customer_name: "Rahul Verma",
    service_received: "Family Dinner Buffet",
    rating: 4,
    feedback: "Great ambience and warm hospitality. Desserts were lovely.",
    created_at: "2026-12-06T20:10:00Z"
  },
  {
    id: "demo-3",
    companyId: "abc_rest",
    business_name: "ABC Restaurant",
    category: "Restaurant & Dining",
    customer_name: "Sneha Nair",
    service_received: "Masala Dosa & Filter Coffee",
    rating: 5,
    feedback: "Crisp dosa and the best filter coffee in town.",
    created_at: "2026-12-04T09:45:00Z"
  },

  // Company 2: Spice Garden Restaurant
  {
    id: "demo-4",
    companyId: "spice_garden",
    business_name: "Spice Garden Restaurant",
    category: "Restaurant & Dining",
    customer_name: "Arjun Mehta",
    service_received: "Tandoori Platter",
    rating: 5,
    feedback: "Smoky tandoori starters and generous portions for groups.",
    created_at: "2026-12-09T19:30:00Z"
  },
  {
    id: "demo-5",
    companyId: "spice_garden",
    business_name: "Spice Garden Restaurant",
    category: "Restaurant & Dining",
    customer_name: "Kavya Iyer",
    service_received: "Weekend Lunch Combo",
    rating: 3,
    feedback: "Tasty curry, though weekend waiting time was around 20 minutes.",
    created_at: "2026-12-05T14:00:00Z"
  },
  {
    id: "demo-6",
    companyId: "spice_garden",
    business_name: "Spice Garden Restaurant",
    category: "Restaurant & Dining",
    customer_name: "Vikram Rao",
    service_received: "Hyderabadi Biryani",
    rating: 4,
    feedback: "Fragrant biryani with great spice balance and quick takeaway.",
    created_at: "2026-12-02T21:15:00Z"
  },

  // Company 3: Ocean View Bistro
  {
    id: "demo-7",
    companyId: "ocean_bistro",
    business_name: "Ocean View Bistro",
    category: "Restaurant & Dining",
    customer_name: "Meera Krishnan",
    service_received: "Grilled Seafood Platter",
    rating: 5,
    feedback: "Fresh catch, calm music, and a relaxing coastal view!",
    created_at: "2026-12-09T18:10:00Z"
  },
  {
    id: "demo-8",
    companyId: "ocean_bistro",
    business_name: "Ocean View Bistro",
    category: "Restaurant & Dining",
    customer_name: "Rohan Kulkarni",
    service_received: "Wood-Fired Margherita Pizza",
    rating: 4,
    feedback: "Thin crispy crust and lovely outdoor evening seating.",
    created_at: "2026-12-07T20:40:00Z"
  },
  {
    id: "demo-9",
    companyId: "ocean_bistro",
    business_name: "Ocean View Bistro",
    category: "Restaurant & Dining",
    customer_name: "Ananya Das",
    service_received: "Iced Latte & Alfredo Pasta",
    rating: 2,
    feedback: "View is gorgeous, but pasta arrived slightly lukewarm.",
    created_at: "2026-12-01T16:25:00Z"
  },

  // Non-restaurant sample data (hidden when "Show Only 3 Restaurants" filter is active)
  {
    id: "demo-10",
    companyId: "xyz_hotel",
    business_name: "XYZ Hotel",
    category: "Hotel & Hospitality",
    customer_name: "Suresh Menon",
    service_received: "Deluxe Suite Stay",
    rating: 5,
    feedback: "Spotless rooms and courteous front-desk check-in.",
    created_at: "2026-12-08T11:00:00Z"
  },
  {
    id: "demo-11",
    companyId: "green_spa",
    business_name: "Green Leaf Spa",
    category: "Healthcare & Spa",
    customer_name: "Divya Kapoor",
    service_received: "Aromatherapy Massage",
    rating: 5,
    feedback: "Very peaceful environment and skilled therapists.",
    created_at: "2026-12-07T15:30:00Z"
  },
  {
    id: "demo-12",
    companyId: "smart_elec",
    business_name: "Smart Electronics",
    category: "Retail & Electronics",
    customer_name: "Nikhil Joshi",
    service_received: "Laptop SSD Upgrade",
    rating: 4,
    feedback: "Fast upgrade and clear pricing breakdown.",
    created_at: "2026-12-03T12:15:00Z"
  }
];

const STORAGE_REVIEWS_KEY = "reviewsense_demo_company_reviews_v1";
const STORAGE_SESSION_KEY = "reviewsense_demo_logged_company_id";

let currentLoggedInCompany = null;
let showOnlyThreeRestaurants = true;

document.addEventListener("DOMContentLoaded", function () {
  renderDemoCredentialsHelper();
  initLoginForm();
  initPortalControls();
  restoreDemoLoginSession();
});

/**
 * Loads demo reviews from localStorage (or initializes with INITIAL_DEMO_REVIEWS).
 * @returns {Array}
 */
function getDemoReviews() {
  try {
    const saved = localStorage.getItem(STORAGE_REVIEWS_KEY);
    if (saved) {
      const parsed = JSON.parse(saved);
      if (Array.isArray(parsed)) {
        return parsed;
      }
    }
  } catch (e) {
    console.warn("Could not read localStorage demo reviews:", e);
  }
  localStorage.setItem(STORAGE_REVIEWS_KEY, JSON.stringify(INITIAL_DEMO_REVIEWS));
  return INITIAL_DEMO_REVIEWS.slice();
}

/**
 * Saves updated demo reviews array to localStorage.
 * @param {Array} reviewsList
 */
function saveDemoReviews(reviewsList) {
  localStorage.setItem(STORAGE_REVIEWS_KEY, JSON.stringify(reviewsList));
}

/**
 * Renders the 3 company credential cards with 1-click "Fill" buttons.
 */
function renderDemoCredentialsHelper() {
  const container = document.getElementById("demoCredentialsList");
  if (!container) {
    return;
  }

  container.innerHTML = "";
  for (let i = 0; i < DEMO_COMPANIES.length; i++) {
    const company = DEMO_COMPANIES[i];
    const card = document.createElement("div");
    card.style.cssText =
      "padding:12px 14px; border:1px solid var(--slate-200); border-radius:10px; background:var(--bg-page); display:flex; justify-content:space-between; align-items:center; gap:10px;";
    card.innerHTML =
      "<div>" +
        '<div style="font-weight:700; color:var(--navy-900); font-size:0.95rem;">' + escapeHTML(company.name) + "</div>" +
        '<div style="font-size:0.82rem; color:var(--slate-600); margin-top:2px;">' +
          "ID: <code>" + escapeHTML(company.id) + "</code> &bull; Pass: <code>" + escapeHTML(company.password) + "</code>" +
        "</div>" +
      "</div>" +
      '<button type="button" class="btn btn-secondary btn-sm fill-cred-btn">Fill</button>';

    const fillBtn = card.querySelector(".fill-cred-btn");
    fillBtn.addEventListener("click", function () {
      document.getElementById("companyIdInput").value = company.id;
      document.getElementById("companyPasswordInput").value = company.password;
      hideLoginAlert();
    });

    container.appendChild(card);
  }
}

/**
 * Sets up the Company ID & Password fake login form and password visibility toggle.
 */
function initLoginForm() {
  const form = document.getElementById("companyLoginForm");
  const toggleBtn = document.getElementById("togglePasswordBtn");
  const passwordInput = document.getElementById("companyPasswordInput");

  if (toggleBtn && passwordInput) {
    toggleBtn.addEventListener("click", function () {
      const isHidden = passwordInput.type === "password";
      passwordInput.type = isHidden ? "text" : "password";
      toggleBtn.textContent = isHidden ? "Hide" : "Show";
    });
  }

  if (!form) {
    return;
  }

  form.addEventListener("submit", function (event) {
    event.preventDefault();
    const enteredId = document.getElementById("companyIdInput").value.trim().toLowerCase();
    const enteredPass = document.getElementById("companyPasswordInput").value;

    let matchedCompany = null;
    for (let i = 0; i < DEMO_COMPANIES.length; i++) {
      if (DEMO_COMPANIES[i].id === enteredId && DEMO_COMPANIES[i].password === enteredPass) {
        matchedCompany = DEMO_COMPANIES[i];
        break;
      }
    }

    if (!matchedCompany) {
      showLoginAlert(
        "error",
        "<strong>Invalid Company ID or Password.</strong> Please use one of the 3 demo company credentials listed on the right."
      );
      return;
    }

    localStorage.setItem(STORAGE_SESSION_KEY, matchedCompany.id);
    openCompanyPortal(matchedCompany);
    showLoginAlert("success", "Signed in as <strong>" + escapeHTML(matchedCompany.name) + "</strong>.");
  });
}

/**
 * Restores a previously signed-in demo company if saved in localStorage.
 */
function restoreDemoLoginSession() {
  const savedId = localStorage.getItem(STORAGE_SESSION_KEY);
  if (!savedId) {
    return;
  }
  for (let i = 0; i < DEMO_COMPANIES.length; i++) {
    if (DEMO_COMPANIES[i].id === savedId) {
      openCompanyPortal(DEMO_COMPANIES[i]);
      break;
    }
  }
}

/**
 * Switches UI from Login Form to the logged-in Company Portal.
 * @param {object} company
 */
function openCompanyPortal(company) {
  currentLoggedInCompany = company;

  document.getElementById("loginSection").classList.add("hidden");
  document.getElementById("portalSection").classList.remove("hidden");

  document.getElementById("loggedInBadge").textContent = "ID: " + company.id + " • " + company.category;
  document.getElementById("portalCompanyName").textContent = company.name;
  document.getElementById("portalCompanySubtitle").textContent =
    "Location: " + company.location + " • Viewing data entered for " + company.name;
  document.getElementById("addEntrySubtitle").textContent = "New entries save directly under " + company.name + ".";

  switchPortalTab("company");
  renderLoggedInCompanyData();
  renderFilteredRestaurantResults();
}

/**
 * Sets up portal tab switching, logout, adding new entries, and restaurant filtering.
 */
function initPortalControls() {
  const tabCompanyBtn = document.getElementById("tabMyCompanyBtn");
  const tabFilterBtn = document.getElementById("tabRestaurantsFilterBtn");
  const logoutBtn = document.getElementById("companyLogoutBtn");
  const resetDemoBtn = document.getElementById("resetDemoDataBtn");
  const entryForm = document.getElementById("companyEntryForm");

  const only3Btn = document.getElementById("filterOnly3RestaurantsBtn");
  const all6Btn = document.getElementById("filterAllCompaniesBtn");
  const searchInput = document.getElementById("portalSearchInput");
  const ratingSelect = document.getElementById("portalRatingFilter");
  const resetFilterBtn = document.getElementById("portalResetFilterBtn");

  if (tabCompanyBtn) {
    tabCompanyBtn.addEventListener("click", function () {
      switchPortalTab("company");
    });
  }

  if (tabFilterBtn) {
    tabFilterBtn.addEventListener("click", function () {
      switchPortalTab("filter");
      renderFilteredRestaurantResults();
    });
  }

  if (logoutBtn) {
    logoutBtn.addEventListener("click", function () {
      currentLoggedInCompany = null;
      localStorage.removeItem(STORAGE_SESSION_KEY);
      document.getElementById("portalSection").classList.add("hidden");
      document.getElementById("loginSection").classList.remove("hidden");
      document.getElementById("companyLoginForm").reset();
      hideLoginAlert();
    });
  }

  if (resetDemoBtn) {
    resetDemoBtn.addEventListener("click", function () {
      saveDemoReviews(INITIAL_DEMO_REVIEWS.slice());
      renderLoggedInCompanyData();
      renderFilteredRestaurantResults();
      showLoginAlert("success", "Demo data reset to original 3 companies and sample reviews.");
    });
  }

  if (entryForm) {
    entryForm.addEventListener("submit", function (event) {
      event.preventDefault();
      if (!currentLoggedInCompany) {
        return;
      }

      const customerName = document.getElementById("entryCustomerName").value.trim();
      const service = document.getElementById("entryService").value.trim();
      const rating = Number(document.getElementById("entryRating").value);
      const feedback = document.getElementById("entryFeedback").value.trim();

      if (customerName.length < 2 || service.length < 2 || feedback.length < 3) {
        showLoginAlert("error", "Please fill in customer name, service received, and feedback.");
        return;
      }

      const allReviews = getDemoReviews();
      allReviews.unshift({
        id: "demo-" + Date.now(),
        companyId: currentLoggedInCompany.id,
        business_name: currentLoggedInCompany.name,
        category: currentLoggedInCompany.category,
        customer_name: customerName,
        service_received: service,
        rating: rating,
        feedback: feedback,
        created_at: new Date().toISOString()
      });

      saveDemoReviews(allReviews);
      entryForm.reset();
      renderLoggedInCompanyData();
      renderFilteredRestaurantResults();
      showLoginAlert("success", "Added new review entry for <strong>" + escapeHTML(currentLoggedInCompany.name) + "</strong>.");
    });
  }

  if (only3Btn) {
    only3Btn.addEventListener("click", function () {
      showOnlyThreeRestaurants = true;
      only3Btn.className = "btn btn-primary btn-sm";
      all6Btn.className = "btn btn-secondary btn-sm";
      renderFilteredRestaurantResults();
    });
  }

  if (all6Btn) {
    all6Btn.addEventListener("click", function () {
      showOnlyThreeRestaurants = false;
      all6Btn.className = "btn btn-primary btn-sm";
      only3Btn.className = "btn btn-secondary btn-sm";
      renderFilteredRestaurantResults();
    });
  }

  if (searchInput) searchInput.addEventListener("input", renderFilteredRestaurantResults);
  if (ratingSelect) ratingSelect.addEventListener("change", renderFilteredRestaurantResults);
  if (resetFilterBtn) {
    resetFilterBtn.addEventListener("click", function () {
      if (searchInput) searchInput.value = "";
      if (ratingSelect) ratingSelect.value = "all";
      showOnlyThreeRestaurants = true;
      if (only3Btn) only3Btn.className = "btn btn-primary btn-sm";
      if (all6Btn) all6Btn.className = "btn btn-secondary btn-sm";
      renderFilteredRestaurantResults();
    });
  }
}

/**
 * Toggles between "My Company Data" and "Filter: Show Only 3 Restaurants".
 * @param {string} mode - "company" or "filter"
 */
function switchPortalTab(mode) {
  const companyView = document.getElementById("myCompanyView");
  const filterView = document.getElementById("restaurantsFilterView");
  const tabCompanyBtn = document.getElementById("tabMyCompanyBtn");
  const tabFilterBtn = document.getElementById("tabRestaurantsFilterBtn");

  if (mode === "filter") {
    companyView.classList.add("hidden");
    filterView.classList.remove("hidden");
    tabCompanyBtn.className = "btn btn-secondary btn-sm";
    tabFilterBtn.className = "btn btn-primary btn-sm";
  } else {
    filterView.classList.add("hidden");
    companyView.classList.remove("hidden");
    tabCompanyBtn.className = "btn btn-primary btn-sm";
    tabFilterBtn.className = "btn btn-secondary btn-sm";
  }
}

/**
 * Displays ONLY the reviews belonging to currentLoggedInCompany.
 */
function renderLoggedInCompanyData() {
  if (!currentLoggedInCompany) {
    return;
  }

  const allReviews = getDemoReviews();
  const companyReviews = [];

  for (let i = 0; i < allReviews.length; i++) {
    if (allReviews[i].companyId === currentLoggedInCompany.id) {
      companyReviews.push(allReviews[i]);
    }
  }

  const stats = calculateReviewStats(companyReviews);
  document.getElementById("companyStatReviews").textContent = String(stats.totalReviews);
  document.getElementById("companyStatAvg").textContent =
    stats.totalReviews > 0 ? stats.averageRating.toFixed(1) + " ★" : "0.0";
  document.getElementById("companyStatFiveStar").textContent = String(stats.distribution[5]);
  document.getElementById("myCompanyReviewsHeading").textContent =
    "Reviews for " + currentLoggedInCompany.name + " (" + stats.totalReviews + ")";

  const listEl = document.getElementById("myCompanyReviewsList");
  listEl.innerHTML = "";

  if (companyReviews.length === 0) {
    listEl.innerHTML =
      '<div class="empty-state"><h3>No Reviews Yet</h3><p>Use the form on the right to add an entry for this company.</p></div>';
    return;
  }

  for (let j = 0; j < companyReviews.length; j++) {
    listEl.appendChild(createReviewCardElement(companyReviews[j], false));
  }
}

/**
 * Filters demo businesses and reviews to show ONLY the 3 restaurants (or all 6 when toggled).
 */
function renderFilteredRestaurantResults() {
  const searchTerm = (document.getElementById("portalSearchInput").value || "").trim().toLowerCase();
  const ratingFilter = document.getElementById("portalRatingFilter").value;

  const allCompanies = DEMO_COMPANIES.concat(EXTRA_NON_RESTAURANT_COMPANIES);
  const allReviews = getDemoReviews();

  // Step 1: Filter companies (if showOnlyThreeRestaurants is true, keep ONLY Restaurant & Dining and limit to 3)
  let scopedCompanies = [];
  for (let i = 0; i < allCompanies.length; i++) {
    const comp = allCompanies[i];
    if (showOnlyThreeRestaurants) {
      if (comp.category === "Restaurant & Dining" && scopedCompanies.length < 3) {
        scopedCompanies.push(comp);
      }
    } else {
      scopedCompanies.push(comp);
    }
  }

  // Apply search keyword across company name if provided
  const visibleCompanies = [];
  const visibleCompanyIds = {};
  for (let j = 0; j < scopedCompanies.length; j++) {
    const c = scopedCompanies[j];
    const companyMatchesSearch = !searchTerm || c.name.toLowerCase().indexOf(searchTerm) !== -1;

    // Also include company if any of its reviews match the search/rating filter
    let hasMatchingReview = false;
    for (let r = 0; r < allReviews.length; r++) {
      const rev = allReviews[r];
      if (rev.companyId !== c.id) continue;
      if (ratingFilter !== "all" && Number(rev.rating) !== Number(ratingFilter)) continue;
      const revText = (rev.business_name + " " + rev.customer_name + " " + rev.feedback + " " + rev.service_received).toLowerCase();
      if (!searchTerm || revText.indexOf(searchTerm) !== -1) {
        hasMatchingReview = true;
        break;
      }
    }

    if (companyMatchesSearch || hasMatchingReview) {
      visibleCompanies.push(c);
      visibleCompanyIds[c.id] = true;
    }
  }

  // Step 2: Filter reviews belonging to those visible companies + rating/search
  const visibleReviews = [];
  for (let k = 0; k < allReviews.length; k++) {
    const item = allReviews[k];
    if (!visibleCompanyIds[item.companyId]) {
      continue;
    }
    if (ratingFilter !== "all" && Number(item.rating) !== Number(ratingFilter)) {
      continue;
    }
    if (searchTerm) {
      const text = (item.business_name + " " + item.customer_name + " " + item.feedback + " " + item.service_received).toLowerCase();
      if (text.indexOf(searchTerm) === -1) {
        continue;
      }
    }
    visibleReviews.push(item);
  }

  // Update headings
  const filterStatusText = document.getElementById("filterStatusText");
  const companiesHeading = document.getElementById("filteredCompaniesHeading");
  const reviewsHeading = document.getElementById("filteredReviewsHeading");

  if (showOnlyThreeRestaurants) {
    filterStatusText.textContent =
      "Active Filter: Showing ONLY 3 Restaurants (filtered out XYZ Hotel, Green Leaf Spa, Smart Electronics).";
    companiesHeading.textContent = "Filtered Restaurants (" + visibleCompanies.length + " of 3)";
  } else {
    filterStatusText.textContent = "Showing all 6 demo businesses across Restaurants, Hotel, Spa, and Electronics.";
    companiesHeading.textContent = "All Demo Companies (" + visibleCompanies.length + ")";
  }
  reviewsHeading.textContent = "Matching Reviews (" + visibleReviews.length + ")";

  // Render company cards
  const companiesGrid = document.getElementById("filteredCompaniesGrid");
  companiesGrid.innerHTML = "";
  if (visibleCompanies.length === 0) {
    companiesGrid.innerHTML = '<div class="empty-state" style="grid-column:1/-1;"><h3>No Matching Restaurants</h3></div>';
  } else {
    for (let m = 0; m < visibleCompanies.length; m++) {
      const biz = visibleCompanies[m];
      const bizRevs = allReviews.filter(function (x) { return x.companyId === biz.id; });
      const stats = calculateReviewStats(bizRevs);

      const card = document.createElement("article");
      card.className = "card card-hover business-card";
      card.innerHTML =
        "<div>" +
          '<div style="display:flex; justify-content:space-between; gap:8px; margin-bottom:10px;">' +
            '<span class="badge badge-indigo">' + escapeHTML(biz.category) + "</span>" +
            '<span class="field-hint">' + escapeHTML(biz.location) + "</span>" +
          "</div>" +
          '<h3 class="card-title">' + escapeHTML(biz.name) + "</h3>" +
        "</div>" +
        '<div class="business-card-stats">' +
          "<div>" +
            '<div class="stat-label">Average Rating</div>' +
            '<div style="display:flex; align-items:center; gap:6px;"><strong>' +
              (stats.totalReviews > 0 ? stats.averageRating.toFixed(1) : "0.0") +
            "</strong>" + renderStarsHTML(stats.averageRating) + "</div>" +
          "</div>" +
          '<div style="text-align:right;"><div class="stat-label">Reviews</div><strong>' + stats.totalReviews + "</strong></div>" +
        "</div>";
      companiesGrid.appendChild(card);
    }
  }

  // Render filtered review cards
  const reviewsGrid = document.getElementById("filteredReviewsGrid");
  reviewsGrid.innerHTML = "";
  if (visibleReviews.length === 0) {
    reviewsGrid.innerHTML = '<div class="empty-state" style="grid-column:1/-1;"><h3>No Matching Reviews</h3></div>';
  } else {
    for (let n = 0; n < visibleReviews.length; n++) {
      reviewsGrid.appendChild(createReviewCardElement(visibleReviews[n], false));
    }
  }
}

function showLoginAlert(type, htmlMessage) {
  const el = document.getElementById("loginAlert");
  if (!el) return;
  el.className = "alert " + (type === "success" ? "alert-success" : "alert-error");
  el.innerHTML = "<div>" + htmlMessage + "</div>";
  el.classList.remove("hidden");
}

function hideLoginAlert() {
  const el = document.getElementById("loginAlert");
  if (el) el.classList.add("hidden");
}
