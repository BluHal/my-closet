# Deployment

- Repository: <https://github.com/BluHal/my-closet> (private)
- Vercel project: `my-closet`, in the `bluhals-projects` workspace
- Landing page: <https://blue-hal.com/>
- Wardrobe: <https://blue-hal.com/app/index.html>
- Custom domain: `blue-hal.com` — attached, ownership-verified, and valid in Vercel
- Fallback deployment: <https://my-closet-one-rust.vercel.app/>
- Production branch: `main`
- Application root: `landing`
- Runtime for builds: Node.js 24.x
- No environment variables or API keys required

The GitHub repository is connected to Vercel. Automatic production deployment
from a subsequent push to `main` was verified. Future pushes are eligible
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
The domain is currently proxied through Cloudflare. Public DNS therefore returns
Cloudflare edge addresses rather than the origin addresses above. Vercel reports
`misconfigured: false`, and both <https://blue-hal.com/> and
<https://blue-hal.com/app/index.html> return HTTP 200 with a valid certificate.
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

The custom domain's records were confirmed through Cloudflare and Google public
DNS resolvers. Its landing page and wardrobe both returned HTTP 200 with TLS
verification enabled when routed to the observed Cloudflare edge address.
The deployed landing page and 16-piece sample wardrobe were also checked in the
browser using the Vercel fallback address. The checking computer retained a
negative DNS cache for the newly activated domain at that moment, so direct
browser verification of the custom hostname was initially unavailable. DNS
cache refresh can take a few minutes after a new record is created.
