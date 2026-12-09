# Two bilingual Hugo sites

The corporate source and GitHub Pages domain stay in `christianglezper/glezper`. Do not deploy this repository to the personal portfolio, either publication’s newsroom, or any other host.
The previous static tree is in Git history (pre-restructure commit `b5e22ada15205224a1cc0bb0a6977de8c6acee63`). The earlier Publii export remains on `backup/publii-2026-09-17`.

## Source and publication

- Corporate: `hugo/content/{en,es}`, `hugo/hugo.toml`, English at root and Spanish at `/es/`. The repository root contains the output consumed by the existing GitHub Pages setup.
- Publisher: `hugo/publications/{en,es}`, `hugo/publisher.toml`. Same pinned theme (Blowfish) and Hugo Extended 0.165.0; independent content, menus, images, language pairs, metadata, sitemaps, feeds and search.
- `publisher-dist/` contains only the built public publisher site. The Worker **glezper-media-web** is attached only to `media.glezper.com`; it serves an allowlist of static files from that directory on Pages. Hugo generates all canonical URLs for the publishing hostname, not the artifact path. No custom domain per second GitHub repository, or change to corporate DNS/Pages settings, is needed.
- Portfolio and direct publication sites are external destinations. No email/DNS routing is part of the build.
- No confidential manual, pricing, private telephone numbers, partner logos or audience claims go into the source/build. The brand logos in the publisher are first-party publication marks.
- English/Spanish legacy media links redirect to the publisher. Old 360° links map to services; existing business paths map to the business customer journey. The previous provider referral remains available off-navigation and unindexed.

## Build and check

Initialize the pinned submodule. Install the Hugo Extended release specified above. From the repository root:

```sh
git submodule update --init --recursive
python3 scripts/build_sites.py --publish-tree
node --test ops/worker.test.mjs
```

This rebuilds both sites in fresh temporary directories, verifies routes, language alternates, canonicals, social metadata, assets, form actions, legacy redirects and content exclusions, and copies the verified output to the Pages tree. Review the generated diff and commit source and output together. `ops/public-files.mjs` is generated alongside it. Keep the existing build-only Actions review workflow and its single-argument validator compatible. Do not deploy temporary preview manifests.

## Inquiries and operations

The HTML forms work without JavaScript. They post to the same organization's `https://media.glezper.com/api/inquiries`. The Worker validates the site, origin, required fields, allowed topics and consent, uses a honeypot and per-location rate limiting, and writes through a bound, parameterized D1 query. Only after a successful write does it return the bilingual receipt. There is no public API to list inquiries. No customer financial documents or private statements are accepted.

The owner reviews incoming requests in **Cloudflare → Workers & Pages → D1 / D1 SQL databases → glezper-web-inquiries → Studio → inquiries**. Use the creation timestamp and site/topic to triage and remove information when it is no longer needed. No automatic email notification or third-party mail processor is enabled. Direct email remains a separate option. Never commit inquiry exports, credentials or customer data to Git.

The module `ops/publisher-worker.mjs` imports the generated `ops/public-files.mjs`. Deploy both modules together to the existing Worker after a build that changes the allowlist; keep the `INQUIRIES` D1 binding and `FORM_LIMIT` rate-limiting binding. `ops/inquiries.sql` is an idempotent schema definition, not a data export. Do not modify the zone's MX/SPF records or the apex or portfolio CNAME. Restoring earlier content requires a new revert commit, not force-pushing a branch.
