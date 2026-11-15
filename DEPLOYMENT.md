# Deployment

- Repository: <https://github.com/BluHal/my-closet> (private)
- Vercel project: `my-closet`, in the `bluhals-projects` workspace
- Landing page: <https://my-closet-one-rust.vercel.app/>
- Wardrobe: <https://my-closet-one-rust.vercel.app/app/index.html>
- Custom domain: `blue-hal.com` — attached and ownership-verified; DNS activation pending
- Production branch: `main`
- Application root: `landing`
- Runtime for builds: Node.js 24.x
- No environment variables or API keys required

The GitHub repository is connected to Vercel. Future pushes to `main` are eligible
for production deployment. Check the Vercel deployment result before assuming a
new version is live. Build settings are in `landing/vercel.json`; the root directory
and Node version are project settings.

## Custom domain DNS

Cloudflare is the authoritative DNS provider. Vercel supplied these preferred
IPv4 addresses on 15 November 2026:

| Type | Name | Value | Proxy | TTL |
| --- | --- | --- | --- | --- |
| A | `@` | `216.198.79.1` | DNS only | Auto |
| A | `@` | `64.29.17.1` | DNS only | Auto |

Leave other records unchanged. There is no need to change the nameservers.
After adding these records, confirm Vercel's domain configuration is valid and
verify that both <https://blue-hal.com/> and
<https://blue-hal.com/app/index.html> load with a valid HTTPS certificate.
These addresses are project recommendations at the time of setup; consult Vercel
before changing them in the future.

## Data when changing addresses

Wardrobes are stored separately for each origin. Moving from localhost or the
Vercel address to `blue-hal.com` does not move existing items automatically.
Export the old wardrobe from Settings, open the final domain, and restore the ZIP
there. Continue using that same hostname afterward.

## Verified deployment checks

The initial production build completed successfully from the private GitHub
repository. Both HTML entry points, the manifest, the service worker, the bundled
cutout model, and its JavaScript/WASM runtime returned HTTP 200 over HTTPS.
The service worker is served with `Cache-Control: no-cache, no-store,
must-revalidate`. Local unit tests, lint, and the production build passed before
pushing. Full browser regression results are in `landing/AUDIT.md`.

The custom domain's public DNS/HTTPS and browser rendering must be checked after
DNS activation; attaching a domain alone does not establish that it is live.
