# My Portal

A mobile-friendly website shortcut dashboard hosted on GitHub Pages. Firebase Authentication provides Google and email/password sign-in. Cloud Firestore stores each user's own website shortcuts and footer preference.

## Included
- Responsive dashboard for mobile, tablet and desktop
- Google sign-in and email/password registration/sign-in
- Password reset email
- Email change with verification link
- Add, edit, delete and search website shortcuts
- Website favicon lookup based on each site's URL
- Custom header logo upload (saved in the current browser)
- Per-user Firestore data isolation
- Opens saved websites in a new browser tab

## 1. Create and configure Firebase

1. Open https://console.firebase.google.com/ and create a Firebase project.
2. In **Project settings > General > Your apps**, add a **Web app** and copy its Firebase configuration.
3. Replace the placeholder values in `firebase-config.js` with the config values from Firebase.
4. Open **Authentication > Sign-in method** and enable:
   - Google
   - Email/Password
5. In **Authentication > Settings > Authorized domains**, add your GitHub Pages domain, for example `YOUR_GITHUB_USERNAME.github.io`. If you use a custom domain, add that domain too.
6. Open **Firestore Database**, create a database, then open its **Rules** tab.
7. Replace the rules with the contents of `firestore.rules` and publish them.

Firebase web configuration is not a server secret. The actual protection comes from Firebase Authentication and the Firestore security rules. Never put a Firebase Admin SDK private key or service-account JSON in this repository.

## 2. Upload to GitHub

1. Create a new GitHub repository, for example `my-login-portal`.
2. Upload all files and folders from this project. Keep `index.html`, `app.html`, `app.js`, `style.css`, `firebase-config.js`, `firestore.rules`, `.nojekyll`, and `assets/` at the repository root.
3. In the repository, open **Settings > Pages**.
4. Under **Build and deployment**, select **Deploy from a branch**.
5. Choose branch `main` and folder `/ (root)`, then save.
6. Wait for GitHub Pages to publish the site. Open the URL shown in the Pages settings.
7. Add that exact deployed host to Firebase Authentication's authorized domains if it is not already there.

## 3. First use

- Choose **Create account** to register the first email/password account, or use Google sign-in.
- Email/password registration sends a verification email. Google sign-in can be used immediately.
- Each authenticated user sees their own website list. A user cannot read or modify another user's saved sites under the included rules.
- Add website names and login URLs from **My websites > Add website**.
- The favicon is fetched from Google's favicon service using the website URL. Some websites may not publish a favicon; the default portal icon is used as a fallback.
- A custom logo is stored in that browser's local storage, so upload it separately on each device/browser where you want it displayed. The footer preference is stored in that user's Firestore settings.

## 4. Important notes

- **Multiple users:** This version allows anyone who can reach the public page to register an account. Each user's data is private to their Firebase UID. If you want invitation-only access, disable public sign-up and add a trusted invite/allowlist workflow before launch.
- **Email changes:** Firebase sends a verification link to the new email. The change is not complete until the user follows that link. Firebase may require a recent sign-in for sensitive account changes.
- **Google sign-in popup:** If the browser blocks popups, allow popups for the site or use a full browser.
- **New tab behavior:** Websites open in a new tab. Some third-party sites block being embedded in iframes, which is why this project uses a new tab.
- **No password vault:** The portal stores website URLs and labels only. It does not store the usernames/passwords for those external websites.
- **Static hosting:** GitHub Pages serves the frontend. Firebase handles authentication and cloud data. Do not treat hiding a page with CSS or JavaScript as security; Firestore rules enforce the data boundary.

## 5. Troubleshooting

- `auth/unauthorized-domain`: add your exact GitHub Pages host under Firebase Authentication > Settings > Authorized domains.
- `auth/operation-not-allowed`: enable the corresponding sign-in provider.
- `permission-denied`: publish the supplied Firestore rules and confirm Firestore Database has been created.
- Blank page: check that `firebase-config.js` contains the real config and that the repository paths and filename capitalization match.
- Google popup closes or is blocked: allow popups and third-party sign-in for the site, then try again.

## Firebase documentation

- Web setup: https://firebase.google.com/docs/web/setup
- CDN setup: https://firebase.google.com/docs/web/alt-setup
- Email/password authentication: https://firebase.google.com/docs/auth/web/password-auth
- Firestore security rules: https://firebase.google.com/docs/firestore/security/get-started

## Admin panel

`admin.html` is a separate admin page that shows how many users have registered, with name, email, sign-in method, join date and last login. Users' saved websites stay private and are never shown to admins.

1. Publish the latest `firestore.rules` (Firestore Database → Rules → Publish).
2. Sign in once at `admin.html`. You will see "Access denied" with your **User ID**. Copy it (also shown in Authentication → Users).
3. In Firestore Database → Data, click **Start collection**, name it `admins`, use your User ID as the **Document ID**, and add any field (for example `role` = `admin`). Save.
4. Reload `admin.html`. The admin dashboard opens.

Each user is added to the list when they sign in to the portal, so older users appear after their next sign-in. Firebase Console → Authentication → Users always shows the exact total.

## Text size

Users (and admins) can choose **Small / Medium / Large** text from the `A A A` switch in the top bar or in Settings. The choice is remembered in the browser and saved to the user's account.

## Contact admin

Users can click **Contact admin** (sidebar, top bar ✉, or Settings) to:
- send a message, which appears in the admin panel under **Messages** (unread badge, mark read, reply by email, delete); users see whether the admin has seen their message;
- email or WhatsApp the admin directly. The admin sets the email and WhatsApp number in **admin.html → Settings**. Leave a field empty to hide that button.

Publish the latest `firestore.rules` after updating; the `messages` and `config` rules are required.

## Recommended websites (added by admin)

In **admin.html → Recommended sites** the admin can add, edit, reorder (display order number) and delete website buttons. They appear on every user's dashboard under **Recommended websites** and in **My websites**, marked "★ Admin". Users can open them but cannot edit or delete them. Requires the latest `firestore.rules` (the `presetSites` rule).

## Ad banners

In **admin.html → Ad banners** the admin manages up to 10 banners shown as a slider (3 visible at a time on mobile and desktop, auto-slides every 4 seconds when there are more than 3, with arrows, dots and swipe) right after the সর্বশেষ সংবাদ ticker on every user's dashboard (followed by the recommended websites, then জরুরি যোগাযোগ), marked "Ad". For each banner: upload any type of image (JPG, PNG, GIF, WEBP, SVG, BMP, AVIF…; GIF/SVG files up to ~650 KB and other files under ~220 KB are kept as-is so animated GIFs keep moving; larger ones are resized to 1000 px wide and compressed; stored in Firestore — no Firebase Storage needed) or paste an image URL, set an optional click-through link and title, and switch it on/off. Banner size: **675 × 450 px**. Requires the latest `firestore.rules` (the `ads` rule).

## Bangla news ticker

A scrolling ticker under the top bar of the user panel shows the latest **Google News Bangla** (Bangladesh edition) headlines, each linking to the full story in a new tab. Hovering (or keyboard focus) pauses it; users who prefer reduced motion get a still, swipeable line instead.

Google News RSS can't be read directly by a web page, so `news-ticker.js` fetches it through free public feed services (rss2json.com, then allorigins.win, then codetabs.com as backups). Headlines are cached in the browser for 15 minutes and refreshed every 15 minutes. If every service is down, the last saved headlines are shown, or the ticker hides itself.

## জরুরি যোগাযোগ (emergency contacts)

Below the news ticker, the user dashboard shows 22 Bangladesh emergency and government hotlines as tap-to-call buttons (`tel:` links). 999 is highlighted in red. The first 8 are shown; "সব দেখুন" reveals the rest (remembered per browser). To change names or numbers, edit `emergency-contacts.js`: `number` is what users see, `tel` is what the phone dials.

## টিভি ও পত্রিকা (TV channels and newspapers)

Below জরুরি যোগাযোগ, users pick from three lists, **টিভি চ্যানেল**, **প্রিন্ট পত্রিকা** (Bangla and English dailies) and **অনলাইন নিউজ পোর্টাল**, and press **দেখুন** to open it in a new tab. The last choice is remembered. Edit the lists in `newspapers.js`.

## ভিডিও ডাউনলোড (video download)

Paste a direct video file link (`.mp4`, `.webm`, `.mov`, …) and press **ডাউনলোড**. The file downloads with a progress bar; if the other site blocks this (or the file is over 1 GB), the video opens in a new tab to save from there. YouTube, Facebook, TikTok and similar links open in SaveFrom.net in a new tab (this static site has no server to fetch them), and the **SaveFrom দিয়ে ডাউনলোড** button sends any link there.

## জেলাভিত্তিক জরুরি সেবা (hospitals, ambulances, police, fire service, electricity and WASA by district)

Below জরুরি যোগাযোগ, users pick one of the 64 districts (grouped by division) and switch between **হাসপাতাল**, **অ্যাম্বুলেন্স**, **থানা** (police stations, outposts and other police offices), **ফায়ার সার্ভিস**, **বিদ্যুৎ** (Palli Bidyut, BPDB, DPDC, DESCO, WZPDCO, NESCO offices) and **ওয়াসা** (WASA, DPHE and water supply offices). Tabs and their searches are set in the `TABS` list in `hospitals.js`. Results come live from OpenStreetMap through the Overpass API, searched inside the district's boundary (`districts-data.js`, simplified from the BBS/OCHA boundaries in [bangladesh-geocode](https://github.com/nuhil/bangladesh-geocode)). Each result shows the name, type (government/private, emergency, beds), address, tap-to-call phone buttons when OpenStreetMap has a number, and a map link. Users can filter by name or show only entries with phone numbers. Results are cached in the browser for 7 days. Hotlines are shown on top: 999 (ambulance, police, fire), 102 (fire), 16999 (electricity) and 16162 (Dhaka WASA, for Dhaka and Narayanganj). Every tab links to a Google Maps search for the district. Code: `hospitals.js`. No Firebase changes needed.

## Google AdSense (ads)

Ads are off until `adsense-config.js` has a publisher ID (`ca-pub-…`) and ad-unit slot numbers; `adsense.js` then loads AdSense and fills the two slots (before YOUR DIGITAL WORKSPACE, and above the footer). `privacy.html` is the privacy policy AdSense requires. Note the approval requirements in the pull request notes: a custom domain, public content pages, and no ads on login-only pages.

**Home page:** the site opens on `index.html`; login and the dashboard are at `app.html`. It shows only the admin-managed ad banner slider and Recommended websites (public-read in the Firestore rules); every other feature appears as a heading that opens the free-trial / sign-up dialog.

## Subscription (free trial, then bKash)

Controlled from **Admin → Settings → Subscription** (on/off, monthly price, bKash number, trial days). When switched on, every account gets a free trial (default 7 days; existing accounts start their trial the day you switch it on). After that, users who have not paid see only a payment screen and the public page.

How payment works (there is no automatic charging, bKash needs its own API approval and a server for that): the user sends the monthly price to your bKash number, then submits their bKash number and the TrxID. You check the TrxID in your bKash merchant account and press **Approve (+30 days)** in **Admin → Payments**. Each TrxID can be submitted only once. Admins are never locked out. Publish the updated `firestore.rules` (it adds `config/billing`, `subscriptions`, `payments`). The lock is enforced in the app, not by Firestore rules, so a technical user could bypass it.


## Site setup checklist (SEO, privacy, ads, analytics)
- **AdSense:** fill `publisherId` and the slot IDs in `adsense-config.js`. Ads load only after the visitor accepts ads cookies (`consent.js`). AdSense also asks for an `ads.txt` file at the domain root, which needs a custom domain (a github.io project page cannot serve it).
- **Analytics:** Google Analytics 4 uses `measurementId` from `firebase-config.js`; it loads only after the visitor accepts analytics cookies. Not loaded on the admin page.
- **Spam protection:** honeypot field + cooldowns on sign-up, contact and payment forms; Firestore rules limit message size. For stronger protection set a reCAPTCHA v3 site key in `appcheck-config.js` and enable App Check in the Firebase Console.
- **Secrets:** the Firebase web `apiKey` in `firebase-config.js` is public by design. Protect the project with Firestore rules, App Check, and by restricting the API key to your site's domain in Google Cloud Console → APIs & Services → Credentials.
- `sitemap.xml`, `robots.txt`, `404.html`, `terms.html`, `privacy.html`, Open Graph image (`assets/og-image.png`) and favicons are included. If you move to a custom domain, update the URLs in `sitemap.xml`, `robots.txt` and the `canonical` / `og:` tags.

## Build & deploy (minified + obfuscated)
The readable source stays in this repo. `.github/workflows/deploy.yml` runs `npm run build` (see `build.mjs`) and publishes `dist/` — minified HTML/CSS and obfuscated JS — to GitHub Pages on every push to `main`.
**One-time setup:** repo → Settings → Pages → *Build and deployment* → Source: **GitHub Actions**. Local test: `npm install && npm run build`, then serve `dist/`.
`adsense-config.js` and `appcheck-config.js` are copied unobfuscated so you can read/edit them. Obfuscation only makes copied code harder to read; it is not encryption.

## Code copying
This is a static site, so the browser must download its HTML/JS/CSS — nobody can make it truly uncopyable. `protect.js` only deters casual copying (right-click, text selection, view-source/dev-tools shortcuts). For real protection: keep rules in Firestore (already done), restrict the API key by domain, and claim your rights in the footer/Terms (already there). A minify + obfuscate build step can be added if you want the source harder to read.
