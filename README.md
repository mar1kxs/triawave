# Triawave Studio

The Triawave website is built with React, TypeScript, and Vite. It includes the home, about, and work pages; service pages; privacy and cookie information; and shared navigation, consent, and motion components. Pages that are still in progress are marked `noindex` in the route configuration.

## Requirements

- Node.js 20.19 or newer
- npm

## Getting started

```bash
npm install
npm run dev
```

Vite prints the local development URL, usually `http://localhost:5173`.

## Commands

| Command | Description |
| --- | --- |
| `npm run dev` | Start the development server with hot reload. |
| `npm run check` | Run the TypeScript project checks. |
| `npm run projects:check` | Check project data and referenced images. |
| `npm run build` | Run checks, create client and server builds, prerender routes, and check SEO output. |
| `npm run preview` | Preview the production build locally. |
| `npm run seo:check` | Check the generated SEO output in `dist`. Run after building. |
| `npm run seo:check:http -- https://example.com` | Check SEO and HTTP responses on a deployed site. |
| `npm run audit:cookies` | Run the browser-based cookie consent audit against the local site. |
| `npm run images:optimize` | Generate optimized image assets and update the image manifest. |
| `npm run icons:generate` | Generate favicon files from `public/favicon.svg`. |

## Project structure

```text
src/
  app/          Application routing and SEO helpers
  components/   Shared layout and UI components
  config/       Site settings and route metadata
  content/      Shared service content
  data/         Project portfolio data
  pages/        Page components and page-specific content
  styles/       Global and shared stylesheets
  generated/    Generated image manifest
  entry-server.tsx  Server-rendering entry point
  main.tsx          Browser entry point
scripts/        Build, audit, asset, and SEO utilities
public/         Static files and images
```

## Updating content

- Update the site name, domain, and contact details in `src/config/site.ts`.
- Update route titles, descriptions, and indexing status in `src/config/routes.ts`.
- Edit service content in `src/content/` and page copy in the relevant `src/pages/<page>/content.ts` files.
- Edit portfolio entries in `src/data/projects.ts` and keep referenced image files under `public/`.

## Production build and deployment

Run `npm run build` to create the production site in `dist`. The build prerenders configured routes and generates SEO metadata, sitemap, robots rules, and social images. Deploy the complete `dist` directory; `vercel.json` is configured to build the project and publish that directory on Vercel.

For a deployed site, run `npm run seo:check:http -- https://your-domain.example` to check rendered pages and HTTP responses. The development server uses client-side rendering, so use the production build when checking prerendered SEO output.

## Cookie consent audit

Start the local site in one terminal, then run `npm run audit:cookies` in another. The audit uses Playwright and the locally installed Chrome browser to inspect consent behavior and analytics requests. Set `COOKIE_AUDIT_ORIGIN` to target a different local origin if needed.
