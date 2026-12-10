# ReviewSense — Customer Review & Feedback Management System

ReviewSense is a beginner-friendly SaaS web application built with **HTML5**, **CSS3**, **Vanilla JavaScript**, **Supabase**, and **QRCode.js** to collect, organize, and analyse customer reviews by business.

## Features

- **Customer Booking & Feedback Form (`index.html`)**: Collects customer details, business details, service received, visit date, interactive 5-star rating, and written feedback with validation and duplicate-submit protection.
- **Business-Name Normalization**: Automatically groups variations like `"ABC Restaurant"`, `"abc restaurant"`, and `"ABC   Restaurant"` under one unique `business_id` using PostgreSQL + JavaScript normalization.
- **Analytics Dashboard (`dashboard.html`)**: Displays total businesses, total reviews, average star rating, unique customers, 5-star distribution bars, filtering, and optional Admin Sign-In.
- **Businesses Directory (`businesses.html`)**: Organizes companies with per-business review counts, average ratings, and quick links.
- **Reviews Explorer (`reviews.html`)**: Search, filter, and sort all public reviews.
- **QR Code Generator (`qr-code.html`)**: Generates business-specific feedback QR codes with PNG download and automatic form pre-filling.
- **Privacy & RLS (`database/supabase-schema.sql`)**: Customers can submit reviews without accessing private customer emails or phone numbers.

## Setup

1. Run [`database/supabase-schema.sql`](database/supabase-schema.sql) in your Supabase **SQL Editor**.
2. Set `SUPABASE_URL` and `SUPABASE_ANON_KEY` (public anon/publishable key) in [`js/supabase.js`](js/supabase.js).
3. Serve the project directory over HTTP (e.g., `python -m http.server 8123` or VS Code Live Server) and open `index.html`.
