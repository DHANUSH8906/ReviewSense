/* ==========================================================================
   ReviewSense - Supabase Client, Business Normalization & Shared Helpers
   ==========================================================================
   SECURITY NOTE:
   - Only use your Supabase Project URL and public ANON (publishable) key here.
   - NEVER place the service_role key in any frontend JavaScript file.
   - Row Level Security (RLS) in Supabase protects private customer records.
   ========================================================================== */

// Replace these two values with your own Supabase Project URL and Anon Key
// from Supabase Dashboard -> Project Settings -> API
const SUPABASE_URL = "https://fuhuvpoqlkpbouwlpuut.supabase.co";
const SUPABASE_ANON_KEY = "sb_publishable_Uhwr2Gym6LK79iUZPyfNNA_poBvHv-y";

// Initialize the Supabase client when the CDN SDK is loaded and keys are set
let supabaseClient = null;

/**
 * Checks whether the developer has replaced the placeholder Supabase credentials.
 * @returns {boolean}
 */
function isSupabaseConfigured() {
  return (
    SUPABASE_URL &&
    SUPABASE_ANON_KEY &&
    !SUPABASE_URL.includes("YOUR_PROJECT_ID") &&
    !SUPABASE_ANON_KEY.includes("YOUR_SUPABASE_ANON_KEY")
  );
}

/**
 * Creates and returns the Supabase client instance.
 * @returns {object|null}
 */
function getSupabaseClient() {
  if (supabaseClient) {
    return supabaseClient;
  }

  if (!isSupabaseConfigured()) {
    return null;
  }

  if (typeof window.supabase === "undefined" || typeof window.supabase.createClient !== "function") {
    console.error("Supabase JS library failed to load.");
    return null;
  }

  supabaseClient = window.supabase.createClient(SUPABASE_URL, SUPABASE_ANON_KEY);
  return supabaseClient;
}

/**
 * Normalizes a business name so variations like "ABC Restaurant",
 * "abc restaurant", and "  ABC   Restaurant " map to the same key.
 * @param {string} name
 * @returns {string}
 */
function normalizeBusinessName(name) {
  if (!name) {
    return "";
  }
  return String(name).trim().replace(/\s+/g, " ").toLowerCase();
}

/**
 * Cleans extra spaces for display while preserving original capitalization.
 * @param {string} name
 * @returns {string}
 */
function formatBusinessDisplayName(name) {
  if (!name) {
    return "";
  }
  return String(name).trim().replace(/\s+/g, " ");
}

/**
 * Finds an existing business in Supabase by normalized_name, or creates a new one.
 * Returns the matched or newly created business object (including its unique UUID).
 * @param {string} rawBusinessName
 * @param {string} category
 * @returns {Promise<object>}
 */
async function findOrCreateBusiness(rawBusinessName, category) {
  const client = getSupabaseClient();
  if (!client) {
    throw new Error("Supabase is not configured. Please add your URL and Anon Key in js/supabase.js.");
  }

  const displayName = formatBusinessDisplayName(rawBusinessName);
  const normalizedName = normalizeBusinessName(rawBusinessName);
  const cleanCategory = category ? String(category).trim() : "Other";

  // Step 1: Look up existing business using normalized_name
  const existingResult = await client
    .from("businesses")
    .select("id, business_name, normalized_name, category, created_at")
    .eq("normalized_name", normalizedName)
    .limit(1);

  if (existingResult.error) {
    throw new Error("Could not check existing businesses: " + existingResult.error.message);
  }

  if (existingResult.data && existingResult.data.length > 0) {
    return existingResult.data[0];
  }

  // Step 2: Insert a new business if no normalized match was found
  const insertResult = await client
    .from("businesses")
    .insert({
      business_name: displayName,
      normalized_name: normalizedName,
      category: cleanCategory
    })
    .select("id, business_name, normalized_name, category, created_at")
    .single();

  if (insertResult.error) {
    // Handle race condition if two users create the same business simultaneously (code 23505)
    if (insertResult.error.code === "23505") {
      const retryResult = await client
        .from("businesses")
        .select("id, business_name, normalized_name, category, created_at")
        .eq("normalized_name", normalizedName)
        .limit(1);

      if (!retryResult.error && retryResult.data && retryResult.data.length > 0) {
        return retryResult.data[0];
      }
    }
    throw new Error("Could not save business: " + insertResult.error.message);
  }

  return insertResult.data;
}

/**
 * Inserts a new customer review into the reviews table.
 * Notice we do NOT chain .select() here because anonymous users only have INSERT
 * permission on the reviews table (protecting private customer email/phone data).
 * @param {object} reviewData
 * @returns {Promise<void>}
 */
async function submitReviewRecord(reviewData) {
  const client = getSupabaseClient();
  if (!client) {
    throw new Error("Supabase is not configured. Please add your URL and Anon Key in js/supabase.js.");
  }

  const result = await client.from("reviews").insert({
    business_id: reviewData.business_id,
    customer_name: reviewData.customer_name,
    customer_email: reviewData.customer_email,
    customer_phone: reviewData.customer_phone || null,
    service_received: reviewData.service_received || null,
    rating: reviewData.rating,
    feedback: reviewData.feedback,
    visit_date: reviewData.visit_date || null
  });

  if (result.error) {
    throw new Error("Could not submit review: " + result.error.message);
  }
}

/**
 * Fetches all registered businesses sorted alphabetically.
 * @returns {Promise<Array>}
 */
async function fetchBusinesses() {
  const client = getSupabaseClient();
  if (!client) {
    return [];
  }

  const result = await client
    .from("businesses")
    .select("id, business_name, normalized_name, category, created_at")
    .order("business_name", { ascending: true });

  if (result.error) {
    throw new Error("Failed to load businesses: " + result.error.message);
  }

  return result.data || [];
}

/**
 * Fetches a single business record by its UUID.
 * @param {string} businessId
 * @returns {Promise<object|null>}
 */
async function fetchBusinessById(businessId) {
  const client = getSupabaseClient();
  if (!client || !businessId) {
    return null;
  }

  const result = await client
    .from("businesses")
    .select("id, business_name, normalized_name, category, created_at")
    .eq("id", businessId)
    .limit(1);

  if (result.error) {
    throw new Error("Failed to load business details: " + result.error.message);
  }

  if (result.data && result.data.length > 0) {
    return result.data[0];
  }
  return null;
}

/**
 * Fetches reviews for the Dashboard and Reviews pages.
 * - For public visitors: reads from the safe `public_reviews` view (no email/phone).
 * - For signed-in admins: reads full details from `reviews` joined with `businesses`.
 * @param {boolean} includeAdminContacts
 * @returns {Promise<Array>}
 */
async function fetchReviews(includeAdminContacts) {
  const client = getSupabaseClient();
  if (!client) {
    return [];
  }

  if (includeAdminContacts) {
    const adminResult = await client
      .from("reviews")
      .select(
        "id, business_id, customer_name, customer_email, customer_phone, service_received, rating, feedback, visit_date, created_at, businesses(business_name, normalized_name, category)"
      )
      .order("created_at", { ascending: false });

    if (adminResult.error) {
      throw new Error("Failed to load admin reviews: " + adminResult.error.message);
    }

    const rows = adminResult.data || [];
    const formatted = [];
    for (let i = 0; i < rows.length; i++) {
      const row = rows[i];
      formatted.push({
        id: row.id,
        business_id: row.business_id,
        business_name: row.businesses ? row.businesses.business_name : "Unknown Business",
        normalized_name: row.businesses ? row.businesses.normalized_name : "",
        category: row.businesses ? row.businesses.category : "Other",
        customer_name: row.customer_name,
        customer_email: row.customer_email,
        customer_phone: row.customer_phone,
        service_received: row.service_received,
        rating: row.rating,
        feedback: row.feedback,
        visit_date: row.visit_date,
        created_at: row.created_at
      });
    }
    return formatted;
  }

  // Public safe view (excludes customer_email and customer_phone)
  const publicResult = await client
    .from("public_reviews")
    .select(
      "id, business_id, business_name, normalized_name, category, customer_name, service_received, rating, feedback, visit_date, created_at"
    )
    .order("created_at", { ascending: false });

  if (publicResult.error) {
    throw new Error("Failed to load reviews: " + publicResult.error.message);
  }

  return publicResult.data || [];
}

/**
 * Fetches the total number of unique customers safely using an RPC function.
 * Falls back to counting unique customer names if the RPC is unavailable.
 * @param {Array} fallbackReviews
 * @returns {Promise<number>}
 */
async function fetchTotalCustomers(fallbackReviews) {
  const client = getSupabaseClient();
  if (!client) {
    return 0;
  }

  const rpcResult = await client.rpc("get_total_customers");
  if (!rpcResult.error && typeof rpcResult.data === "number") {
    return rpcResult.data;
  }

  // Fallback: count unique customer names from loaded reviews
  const seenNames = {};
  let uniqueCount = 0;
  const list = fallbackReviews || [];
  for (let i = 0; i < list.length; i++) {
    const key = String(list[i].customer_name || "").trim().toLowerCase();
    if (key && !seenNames[key]) {
      seenNames[key] = true;
      uniqueCount++;
    }
  }
  return uniqueCount;
}

/**
 * Calculates total reviews, average rating, and 1-5 star distribution
 * from an array of review objects using a simple loop.
 * @param {Array} reviewsList
 * @returns {object}
 */
function calculateReviewStats(reviewsList) {
  const distribution = { 5: 0, 4: 0, 3: 0, 2: 0, 1: 0 };
  const totalReviews = reviewsList.length;
  let ratingSum = 0;

  for (let i = 0; i < totalReviews; i++) {
    const rating = Number(reviewsList[i].rating) || 0;
    ratingSum += rating;
    if (distribution[rating] !== undefined) {
      distribution[rating] += 1;
    }
  }

  const averageRating = totalReviews > 0 ? ratingSum / totalReviews : 0;

  return {
    totalReviews: totalReviews,
    averageRating: averageRating,
    distribution: distribution
  };
}

/**
 * Escapes HTML special characters to safely display user-submitted text.
 * @param {string} value
 * @returns {string}
 */
function escapeHTML(value) {
  if (value === null || value === undefined) {
    return "";
  }
  return String(value)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

/**
 * Builds HTML for a 5-star visual display.
 * @param {number} rating
 * @returns {string}
 */
function renderStarsHTML(rating) {
  const rounded = Math.round(Number(rating) || 0);
  let html = '<span class="stars-display" aria-label="' + rounded + ' out of 5 stars">';
  for (let i = 1; i <= 5; i++) {
    if (i <= rounded) {
      html += "<span>&#9733;</span>";
    } else {
      html += '<span class="star-off">&#9733;</span>';
    }
  }
  html += "</span>";
  return html;
}

/**
 * Formats an ISO timestamp or YYYY-MM-DD string into a readable date.
 * @param {string} dateValue
 * @returns {string}
 */
function formatDate(dateValue) {
  if (!dateValue) {
    return "N/A";
  }
  const dateObj = new Date(dateValue);
  if (isNaN(dateObj.getTime())) {
    return escapeHTML(dateValue);
  }
  return dateObj.toLocaleDateString("en-IN", {
    day: "numeric",
    month: "short",
    year: "numeric"
  });
}

/**
 * Creates a reusable review card DOM element.
 * @param {object} review
 * @param {boolean} showAdminContact
 * @returns {HTMLElement}
 */
function createReviewCardElement(review, showAdminContact) {
  const card = document.createElement("article");
  card.className = "review-card";

  const customerName = review.customer_name || "Customer";
  const initial = customerName.trim().charAt(0).toUpperCase() || "C";
  const serviceText = review.service_received ? escapeHTML(review.service_received) : "General Service";
  const visitText = review.visit_date ? formatDate(review.visit_date) : "Not specified";
  const submittedText = formatDate(review.created_at);

  let adminContactHTML = "";
  if (showAdminContact && review.customer_email) {
    adminContactHTML =
      '<div class="badge badge-purple" style="width:fit-content;">' +
      "Contact: " +
      escapeHTML(review.customer_email) +
      (review.customer_phone ? " | " + escapeHTML(review.customer_phone) : "") +
      "</div>";
  }

  card.innerHTML =
    '<div class="review-card-top">' +
    '<div class="review-customer">' +
    '<div class="avatar-circle">' + escapeHTML(initial) + "</div>" +
    "<div>" +
    '<div class="review-customer-name">' + escapeHTML(customerName) + "</div>" +
    '<div class="review-meta">' + escapeHTML(review.business_name) + " &bull; " + escapeHTML(review.category || "Other") + "</div>" +
    "</div>" +
    "</div>" +
    '<div style="text-align:right;">' +
    renderStarsHTML(review.rating) +
    '<div class="review-meta">' + Number(review.rating) + ".0 / 5</div>" +
    "</div>" +
    "</div>" +
    adminContactHTML +
    '<p class="review-feedback-text">' + escapeHTML(review.feedback) + "</p>" +
    '<div class="review-card-footer">' +
    "<span>Service: <strong>" + serviceText + "</strong></span>" +
    "<span>Visited: " + visitText + " &bull; Posted: " + submittedText + "</span>" +
    "</div>";

  return card;
}

/**
 * Displays a helpful banner if Supabase credentials have not been configured yet.
 */
function showConfigBannerIfNeeded() {
  const banner = document.getElementById("configBanner");
  if (!banner) {
    return;
  }

  if (!isSupabaseConfigured()) {
    banner.innerHTML =
      "<div>" +
      "<strong>Supabase Setup Required:</strong> Open <code>js/supabase.js</code> and replace " +
      "<code>SUPABASE_URL</code> and <code>SUPABASE_ANON_KEY</code> with your Supabase project credentials, " +
      "then run <code>database/supabase-schema.sql</code> in the Supabase SQL Editor." +
      "</div>";
    banner.classList.remove("hidden");
  } else {
    banner.classList.add("hidden");
  }
}

/**
 * Initializes the mobile hamburger menu toggle in the navbar.
 */
function initMobileNavbar() {
  const toggleBtn = document.getElementById("navToggle");
  const navLinks = document.getElementById("navLinks");
  if (!toggleBtn || !navLinks) {
    return;
  }

  toggleBtn.addEventListener("click", function () {
    const isOpen = navLinks.classList.toggle("open");
    toggleBtn.setAttribute("aria-expanded", isOpen ? "true" : "false");
  });
}

// Run shared navigation & config checks as soon as the page loads
document.addEventListener("DOMContentLoaded", function () {
  initMobileNavbar();
  showConfigBannerIfNeeded();
});
