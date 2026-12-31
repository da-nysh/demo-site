# Demo Site

A responsive photo-gallery application built with React, React Router, and Vite.

## Getting started

From the repository root, install dependencies and start the Vite app:

```sh
npm install
npm run dev
```

In a second terminal, start the local downloader API:

```sh
npm run dev:api
```

## Build

```sh
npm run build
```

## Studio dashboard

Open `/admin` to manage albums, channels, and model profiles. Dashboard records
are stored in the `demo-site-media` R2 bucket through the Worker. Only the
configured Studio admin email can change the catalog or upload/delete media.

The admin dashboard also includes a JoyReactor image downloader. It scans
allowed JoyReactor/Reactor URLs through the Node API in `server.js`. The server
fetches reduced-size previews and full-resolution imports, and sends imports
directly to the authenticated media Worker. The browser only receives preview
images; full-resolution import bytes never pass through it. In local
development the API uses the local machine’s network; in production it runs on
the hosted server.
If the downloader reports that the host returned the site page instead of API
data, those paths are falling through to the static site's HTML fallback. The
API must run in the Node app; uploading only a Vite `dist` folder does not
deploy it.

### Hostinger Node.js deployment

Run the existing site and API in the same Express deployment so `/api/*`
requests cannot fall through to Hostinger's static-site fallback:

1. Use the repository root (`./`) and Node.js 22.
2. Select the Express framework preset.
3. Use `npm run build` as the build command and `dist` as the output directory.
4. Start the app with `npm start` and set `NODE_ENV=production`.
5. Keep the existing domain assigned to this Node.js deployment.

The Express server serves `dist` and the downloader API from the same origin.
Unknown `/api/*` requests return JSON 404 responses instead of the site's HTML.

## Google sign-in

The entire site requires a verified Google sign-in. The Worker verifies ID
tokens against Google's signing keys; the browser never decides account access
on its own. Gallery reads are restricted to the configured email/domain
allowlist, while Studio mutations are restricted to `GOOGLE_ADMIN_EMAILS`.
Image requests include the short-lived Google ID token and are not publicly
readable by direct URL.

Before deploying, create a Google OAuth 2.0 Web client and add these authorized
JavaScript origins:

- `https://demo123.rewaya-edu.site`
- `http://localhost:5173`
- `http://localhost:5174`

Set `GOOGLE_CLIENT_ID`, `GOOGLE_ADMIN_EMAILS`, and a random `SESSION_SECRET` as Worker secrets, and set
`GOOGLE_ALLOWED_DOMAINS` to `gmail.com` (or configure a narrower policy) in the
Worker variables. For example:

```sh
npx wrangler secret put GOOGLE_CLIENT_ID --config cloudflare/wrangler.public.jsonc
npx wrangler secret put GOOGLE_ADMIN_EMAILS --config cloudflare/wrangler.public.jsonc
npx wrangler secret put SESSION_SECRET --config cloudflare/wrangler.public.jsonc
```

Do not commit OAuth credentials or ID tokens. The `/api/config` endpoint
exposes only the public client ID used by Google's browser button.

## R2 media gateway

Two Workers in `cloudflare/` share the private `demo-site-media` R2 bucket.
`demo-site-public-media` verifies Google identity for catalog/media reads and
requires the configured admin email for uploads, catalog changes, and
deletions. Never enable public access on the R2 bucket itself. The older
`demo-site-media-gateway` Worker may remain deployed but is not used by the
site's Google-authenticated API.

The Worker uses `GOOGLE_CLIENT_ID` as the token audience and restricts CORS to
the site origin plus local development origins in `wrangler.public.jsonc`.

Deploy the public Worker after configuring its secrets:

```sh
npx wrangler deploy --config cloudflare/wrangler.public.jsonc
```

Do not put R2 credentials in the React app or Hostinger.

Run the gateway tests with:

```sh
node --test cloudflare/worker.test.js
```
