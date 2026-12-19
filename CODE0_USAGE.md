# Code0 Usage Documentation

## Project: SwapSpace
**Technology:** MERN Stack (MongoDB Atlas, Express.js, React.js + Vite, Node.js, Tailwind CSS, Socket.IO, node-cron, Cloudinary)  
**AI Development Assistant:** Code0 (CodeZero) VS Code Extension

---

## 1. Introduction

Code0 was used during the development of **SwapSpace** as an AI-assisted development and code review tool.

It helped me analyze the end-to-end MERN architecture, review Mongoose schema design and relationships, audit authentication and authorization controls, validate the multi-step exchange and deadline-expiry workflows, and uncover concurrency and edge-case bugs.

I independently reviewed and verified the implementation, traced the API and Socket.IO flows across files, and tested affected components and build scripts before finalizing any changes in the project.

---

## 2. Development Activities

### Activity 1: Project Architecture Analysis

**Objective:** Understand the overall application architecture and communication between the React frontend, Express backend, Socket.IO real-time layer, Cloudinary media pipeline, and MongoDB Atlas database.

**Prompt:**
> Analyze the structure of the SwapSpace project across `frontend/` and `backend/`. Review project features, stack, directory layout, API overview, exchange/deadline behavior, and align `README.md` with the current repository configuration.

**Code0 Assistance:**
Code0 inspected the repository layout, `README.md`, and backend/frontend modules, mapping out how the client and server communicate:
- **Backend Entry & App Setup:** `backend/src/server.js` loads environment variables, configures Cloudinary (`configureCloudinary`), connects to MongoDB Atlas (`connectDB`), initializes the Express app (`createApp` in `backend/src/app.js`), attaches Socket.IO (`initSocket`), and starts the `node-cron` expiry job (`startOfferExpiryJob`).
- **REST API Communication:** `frontend/src/api/axios.js` configures an Axios instance against `VITE_API_URL`, injects `Authorization: Bearer <token>` from `localStorage`, and dispatches a `swapspace:unauthorized` event on `401` responses (handled by `frontend/src/context/AuthContext.jsx`).
- **Real-Time Layer:** `frontend/src/context/SocketContext.jsx` opens an authenticated Socket.IO connection to `VITE_SOCKET_URL`, listens for `notification:new` events, updates unread badges, and displays toast alerts via `ToastContext.jsx`. On `ExchangeDetailPage.jsx`, participants join `exchange:<id>` rooms for live chat (`message:new`), typing indicators (`exchange:typing`), and offer status refreshes (`exchange:updated`).
- **Media Upload Pipeline:** `ImageUploader.jsx` posts multipart form data to `POST /api/uploads/images`, where `backend/src/middleware/upload.js` buffers up to 8 images (5MB each) in memory and `backend/src/config/cloudinary.js` streams them to Cloudinary.

**Independent Verification:**
- Traced routes mounted in `backend/src/app.js` (`/api/auth`, `/api/users`, `/api/products`, `/api/exchanges`, `/api/notifications`, `/api/uploads`) to their handlers in `backend/src/routes/`.
- Verified frontend route definitions in `frontend/src/App.jsx` across all 14 public and protected pages.
- Reviewed the updated `README.md` against `backend/package.json`, `frontend/package.json`, and `.env.example` files.

**Outcome:**
Confirmed a clean separation of concerns between `routes/`, `services/`, `models/`, `middleware/`, and `jobs/` on the backend, and `api/`, `context/`, `components/`, and `pages/` on the frontend, with aligned setup documentation in `README.md`.

![CodeZero architecture and README analysis](docs/image%20copy%202.png)

---

### Activity 2: Database Schema Review

**Objective:** Review the Mongoose schemas and relationships between users, products, exchange threads, versioned offers, chat messages, and notifications.

**Prompt:**
> Analyze the Mongoose schemas and relationships in `backend/src/models/` (`User.js`, `Product.js`, `Exchange.js`, `Offer.js`, `Message.js`, `Notification.js`) and check how product references behave across listings, exchanges, and historical offers.

**Code0 Assistance:**
Code0 reviewed the six Mongoose schemas and cross-model references:
- **`User.js`:** Stores credentials (`email` unique index, `password` with `select: false`), profile fields (`name`, `avatar`, `bio`, `location`), `completedSwapsCount`, and `defaultResponseDeadline` (defaulting to `preset: 'NO_LIMIT'`).
- **`Product.js`:** References `owner` (`User`), validates `1–8` images, includes `category`, `condition`, optional `estimatedValue`, `preferredSwapFor`, a text index across searchable fields, and `status` (`AVAILABLE`, `RESERVED`, `EXCHANGED`, `ARCHIVED`) paired with `reservedByExchange`.
- **`Exchange.js` & `Offer.js`:** Separating the overarching `Exchange` thread from individual `Offer` versions allows every counteroffer (`version: 1, 2, ...`, enforced by `{ exchange: 1, version: 1 }`) to retain its own `offeredProduct`, `offerType` (`PRODUCT_ONLY`, `PRODUCT_PLUS_CASH`, `CASH_ONLY`), `cashAmount`, `cashDirection`, `deadlineConfig`, `expiresAt`, and `status` (`PENDING`, `ACCEPTED`, `REJECTED`, `COUNTERED`, `TIMED_OUT`, `CANCELLED`).
- **Cross-Schema Reference Finding:** Code0 also flagged that in `productRoutes.js`, `DELETE /api/products/:id` checked `Exchange.targetProduct` and `Exchange.offeredProduct`, whereas historical counteroffer versions may reference a product through `Offer.requestedProduct` or `Offer.offeredProduct` even if it is no longer the exchange's current `offeredProduct`.
- **Indexing for Scheduled Expiry:** `Offer.js` defines `{ status: 1, expiresAt: 1 }` so `processExpiredOffers()` in `exchangeService.js` can efficiently query expired pending offers.

**Independent Verification:**
- Inspected each schema file in `backend/src/models/` to verify required fields, enum values, validation messages, and indexes.
- Verified `DELETE /api/products/:id` in `backend/src/routes/productRoutes.js` and confirmed how `Offer` documents retain references to superseded offered products (`OfferTimeline.jsx` and `ExchangeHistoryPage.jsx`).

**Outcome:**
Confirmed that splitting `Exchange` and `Offer` preserves full negotiation and deadline history without bloating the parent `Exchange` document, and identified the `Offer` reference check improvement for product archiving.

![CodeZero Mongoose schema and Offer-reference review](docs/image.png)

---

### Activity 3: Security and Authorization Review

**Objective:** Identify potential security issues in authentication, JWT handling, file uploads, and API/Socket.IO authorization.

**Prompt:**
> Audit `backend/src/middleware/auth.js`, `backend/src/routes/authRoutes.js`, `backend/src/routes/userRoutes.js`, `backend/src/routes/productRoutes.js`, `backend/src/routes/uploadRoutes.js`, `frontend/src/context/AuthContext.jsx`, and `frontend/src/api/axios.js` for security and authorization issues.

**Code0 Assistance:**
Code0 produced a severity-ranked security review across the authentication, upload, and listing layers:
- **Ownership & Access Control:** Confirmed no broken access-control issue in product ownership checks—updates and deletes verify `product.owner` against `req.user._id` before modifying records.
- **Password & Token Security:** `User.js` hashes passwords with `bcryptjs` (`genSalt(12)`) and excludes `password` by default (`select: false`). `auth.js` verifies Bearer JWTs in `protect` and rejects missing or invalid tokens with `401`.
- **Environment Variable Validation:** During startup testing, a missing `JWT_SECRET` in `backend/.env` caused `POST /api/auth/register` and `/api/auth/login` to throw `Error: secretOrPrivateKey must have a value` inside `generateToken` after user creation. Adding an explicit startup check in `backend/src/server.js` prevents the server from booting without `JWT_SECRET`.
- **Participant & Socket Authorization:** `exchangeService.js` enforces `assertExchangeParticipant` on every exchange action, restricts `acceptOffer`, `rejectOffer`, and `createCounterOffer` to `currentOffer.respondingUser`, and `socketService.js` verifies JWTs on handshake and checks membership on `exchange:join`.
- **Upload Hardening:** `upload.js` restricts uploads to `image/jpeg`, `image/png`, `image/webp`, `image/gif`, and `image/avif`, capped at 5MB per file and 8 files per request.

**Independent Verification:**
- Tested `backend/src/server.js` startup checks and verified `generateToken` behavior with a Node verification check after setting `JWT_SECRET` in `backend/.env`.
- Inspected `backend/src/middleware/errorHandler.js` to confirm Mongoose validation errors, duplicate key errors (`11000`), cast errors, and Multer errors return clean JSON responses without leaking internal stack traces.
- Verified `userRoutes.js` (`GET /api/users/:id`) excludes `email` from public user profile responses.

**Outcome:**
Added a fail-fast `JWT_SECRET` check in `backend/src/server.js`, configured a secure `JWT_SECRET` and properly URL-encoded `MONGODB_URI` in `backend/.env`, and confirmed participant-level authorization across REST routes and Socket.IO rooms.

![CodeZero security and authorization audit](docs/image%20copy.png)

---

### Activity 4: Exchange Workflow Review

**Objective:** Verify the proposal, counteroffer, acceptance, completion confirmation, safe cancellation, and configurable response deadline workflows.

**Prompt:**
> Trace the complete exchange lifecycle in `backend/src/services/exchangeService.js`, `backend/src/utils/deadline.js`, `backend/src/jobs/offerExpiryJob.js`, and `frontend/src/components/exchange/` to ensure configurable response deadlines and counteroffers work reliably.

**Code0 Assistance:**
Code0 walked through the workflow and identified key validation points:
- **Configurable Deadlines (`deadline.js` & `DeadlineSelector.jsx`):** Supports `NO_LIMIT` (default), `6H`, `12H`, `24H`, `48H`, `3D`, `7D`, and `CUSTOM` (minutes, hours, or days, bounded between 1 minute and 90 days). Users can set a default policy in their profile (`EditProfilePage.jsx` / `RegisterPage.jsx`) and override it per proposal (`ProposeExchangeModal.jsx`) or counteroffer (`CounterOfferModal.jsx`).
- **Dual Enforcement of Expiry:**
  - `offerExpiryJob.js` runs `processExpiredOffers()` on a `node-cron` schedule (`* * * * *`) as well as a startup sweep 3 seconds after boot.
  - `acceptOffer`, `rejectOffer`, `createCounterOffer`, and `GET /api/exchanges/:id` also invoke `expireOfferIfPastDeadline` before proceeding, preventing a user from acting on an offer whose deadline passed between cron ticks.
- **Counteroffer Versioning:** `createCounterOffer` atomically updates the active `Offer` from `PENDING` to `COUNTERED` and creates a new `Offer` with `version = currentOffer.version + 1` and a newly computed `expiresAt`, preserving prior versions in MongoDB.
- **Completion & Safe Cancellation:** `confirmExchangeCompletion` requires both `initiatorConfirmed` and `recipientConfirmed` before setting `exchange.status = 'COMPLETED'`, marking reserved products `EXCHANGED`, and incrementing `completedSwapsCount` on both users. `cancelExchange` safely restores `RESERVED` products (scoped by `reservedByExchange: exchange._id`) back to `AVAILABLE`.

**Independent Verification:**
- Executed a Node assertion test against `resolveDeadlineConfig` in `backend/src/utils/deadline.js` verifying `NO_LIMIT` (`expiresAt === null`), `24H` (`durationMinutes === 1440`), and `CUSTOM` (`2 DAYS` -> `2880` minutes).
- Checked `OfferTimeline.jsx` and `CountdownBadge.jsx` to verify live countdown display and accurate rendering of historical `COUNTERED` and `TIMED_OUT` versions.

**Outcome:**
Confirmed that backend deadline validation covers both scheduled cron sweeps and real-time HTTP requests, and that counteroffers preserve complete negotiation history with fresh expiration timestamps.

---

### Activity 5: Testing and Edge Case Identification

**Objective:** Identify concurrency hazards and edge cases that could cause inconsistent product states, premature asset deletion, or duplicate notifications.

**Prompt:**
> Identify edge cases and race conditions in `exchangeService.js`, `productRoutes.js`, and `offerExpiryJob.js`—specifically around concurrent offer acceptance, cron vs. user action races, Cloudinary image cleanup, and listing deletion/editing while in an active exchange.

**Code0 Assistance:**
Code0 surfaced several critical edge cases across the codebase:
1. **Concurrent Acceptance Race Condition:** If two users have pending proposals involving the same `targetProduct` (or the same `offeredProduct`) and both owners click **Accept** simultaneously, naive read-then-write updates could double-reserve a product.
   - *Safeguard verified in `acceptOffer` (`exchangeService.js`):* Product IDs (`requestedProduct` and optional `offeredProduct`) are sorted lexicographically and reserved sequentially using atomic conditional updates (`Product.findOneAndUpdate({ _id: pid, status: 'AVAILABLE' }, { $set: { status: 'RESERVED', reservedByExchange: exchange._id } })`). If either reservation or the atomic `Offer.findOneAndUpdate` fails, any newly reserved products are rolled back to `AVAILABLE` and a `409 Conflict` is returned.
2. **Cron Sweep vs. Concurrent Accept/Reject Race:**
   - *Safeguard verified in `expireOfferIfPastDeadline`:* Uses atomic `Offer.findOneAndUpdate({ _id: offerDoc._id, status: 'PENDING', expiresAt: { $ne: null, $lte: now } }, { $set: { status: 'TIMED_OUT', timedOutAt: now } })`. If another request already transitioned the offer, `updatedOffer` is `null` and duplicate `OFFER_TIMED_OUT` notifications are skipped.
3. **Editing, Deleting, and Cloudinary Cleanup on Listings:**
   - *Safeguard verified in `productRoutes.js`:* `PUT /api/products/:id` blocks edits when `status` is `RESERVED` or `EXCHANGED`, and `DELETE /api/products/:id` blocks deletion when `RESERVED` or `EXCHANGED` and archives listings referenced by `Exchange`. Code0 also noted two edge-case improvements: checking `Offer.exists` alongside `Exchange.exists` before hard-deleting, and running Cloudinary asset deletion (`deleteFromCloudinary`) only after `product.save()` succeeds in `PUT /api/products/:id`.
4. **Duplicate Active Proposals & Empty Offers:**
   - *Safeguard verified in `createExchangeProposal`:* Blocks creating a second `PENDING` or `ACCEPTED` exchange by the same initiator on the same `targetProduct`, and `determineOfferTypeAndCash` rejects proposals with neither an `offeredProduct` nor a positive `cashAmount`.

**Independent Verification:**
- Ran `node --check` across every `.js` file in `backend/src/` and verified `createApp` initialization in Node.
- Ran `npm run build` (`vite build`) in `frontend/` after UI updates to confirm all 14 pages, modals, and Tailwind CSS bundles compile cleanly without errors.

**Outcome:**
Verified that atomic MongoDB conditional updates, deterministic lock ordering, and non-destructive listing archiving protect data integrity across concurrent requests and historical audit trails, while documenting the `Offer.exists` and post-save Cloudinary cleanup edge cases for hardening.

---

## 3. Overall Experience

Using Code0 helped me inspect the SwapSpace codebase systematically—from high-level MERN communication down to atomic Mongoose queries, deadline state transitions, security audits, and edge-case analysis.

AI-generated suggestions were never accepted blindly. I reviewed each schema, route, and service implementation against the requirements, resolved environment configuration issues (such as URL-encoding special characters in `MONGODB_URI` and adding a missing `JWT_SECRET` check), and ran syntax and production build checks to verify the final behavior.

All architectural choices, workflow rules, and code changes in SwapSpace were reviewed and understood by me.
