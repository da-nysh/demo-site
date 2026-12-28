# Demo Site

A responsive photo-gallery application built with React, React Router, and Vite.

## Getting started

```sh
npm install
npm run dev
```

## Build

```sh
npm run build
```

## Studio dashboard

Open `/admin` to manage albums, channels, and model profiles. Dashboard records
are cached in browser local storage. The shared catalog and uploaded image
objects are stored in the `demo-site-media` R2 bucket through the Worker.

## R2 media gateway

Two Workers in `cloudflare/` share the private `demo-site-media` R2 bucket.
`demo-site-public-media` serves published images and the catalog publicly;
`demo-site-media-gateway` handles uploads, catalog changes, and deletions
behind Cloudflare Access. Never enable public access on the R2 bucket itself.

Restrict the Access application on
`demo-site-media-gateway.dbro39265.workers.dev` to the site owner's identity.
The Worker verifies the JWT's issuer, audience, expiry, and signature. Its
Access team domain, audience, allowed browser origins, and public Worker origin
are configured in the Wrangler files.

Deploy both Workers from this directory:

```sh
npx wrangler deploy --config cloudflare/wrangler.jsonc
npx wrangler deploy --config cloudflare/wrangler.public.jsonc
```

The Studio upload dialog's **Connect Cloudflare Access for uploads** link opens
the Access-protected authorization check. Once authorized, uploads are sent
directly to the Worker, which stores them in R2 and publishes the catalog.
Do not put R2 credentials in the React app or Hostinger.

Run the gateway tests with:

```sh
node --test cloudflare/worker.test.js
```
