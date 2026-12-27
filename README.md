# Demo Site

A responsive photo-gallery demo built with React, React Router, and Vite. Gallery content uses mock data and placeholder images.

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
are saved in browser local storage, and images uploaded from the dashboard are
kept in browser IndexedDB. This is local browser storage, not a server upload;
the private media gateway below remains read-only.

## Private media gateway

The Cloudflare Worker in `cloudflare/` reads raster images from the private
`demo-site-media` R2 bucket. Keep the bucket private and protect all Worker
traffic with a Cloudflare Access application restricted to the owner's email.
The Worker only accepts `GET` and `HEAD` requests under `/media/`; it does not
provide uploads, object listing, or public caching.

Deploy with Wrangler from this directory after configuring the Worker-level
Access policy:

```sh
npx wrangler deploy --config cloudflare/wrangler.jsonc
```

Upload image objects directly to R2 using the Cloudflare dashboard. Their keys
are used after `/media/` in the gateway URL (for example,
`/media/gallery/cover.jpg`). Do not put R2 credentials in the React app or
Hostinger. The current gallery still uses placeholder images and is not yet
connected to this gateway.

Run the gateway tests with:

```sh
node --test cloudflare/worker.test.js
```
