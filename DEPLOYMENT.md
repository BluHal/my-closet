# Deployment

- Repository: <https://github.com/BluHal/my-closet> (private)
- Vercel project: `my-closet`, in the `bluhals-projects` workspace
- Landing page: <https://my-closet.blue-hal.com/>
- Wardrobe: <https://my-closet.blue-hal.com/app/index.html>
- Custom hostname: `my-closet.blue-hal.com` — active; DNS and HTTPS verified on 16 November 2026
- Fallback deployment: <https://my-closet-one-rust.vercel.app/>
- Production branch: `main`
- Application root: `landing`
- Runtime for builds: Node.js 24.x
- Production accounts use the existing Supabase project `sutfdjevdxonvlzpcqni`. Its two public connection values are configured in Vercel Production; see [cloud setup](landing/CLOUD_SETUP.md). Local mode needs no environment variables.

The GitHub repository is connected to Vercel. Automatic production deployment
from a subsequent push to `main` was verified. Future pushes are eligible for
production deployment. Check the Vercel deployment result before assuming a new
version is live. Build settings are in `landing/vercel.json`; the root directory
and Node version are project settings.

## Custom subdomain DNS

Cloudflare manages the `blue-hal.com` zone. Vercel confirmed this target for the
My Closet project on 16 November 2026. The record is installed:

| Type | Name | Target | Proxy | TTL |
| --- | --- | --- | --- | --- |
| CNAME | `my-closet` | `71cb3c3a0cf5a8de.vercel-dns-017.com` | DNS only | Auto |

The apex `blue-hal.com` was attached to this project by mistake and has been
removed from its Vercel domain list. The temporary apex A records introduced
during that setup (`216.198.79.1` and `64.29.17.1`, both named `@`) should also be
removed from Cloudflare. Preserve every unrelated DNS record and the existing
`furiscope.blue-hal.com` project. Nameserver changes are unnecessary.

Cloudflare and Google public DNS resolve the CNAME, and Vercel reports the
domain correctly configured. The automatically renewing certificate is installed.
Use Vercel's current project-specific DNS recommendations for any future changes.

## Data when changing addresses

Wardrobes are stored separately for each origin. Moving from localhost, the
Vercel address, or the apex to `my-closet.blue-hal.com` does not move existing items
automatically. Export the old wardrobe from Settings, open the final hostname,
and restore the ZIP there. Continue using that hostname afterward.

## Verification

The production build completes from the private GitHub repository. The landing
page, wardrobe entry point, manifest, service worker, bundled cutout model, and
its JavaScript/WASM runtime returned HTTP 200 over HTTPS on the Vercel deployment.
The service worker is served with `Cache-Control: no-cache, no-store,
must-revalidate`. Automatic redeployment after a GitHub push was verified.
Local unit tests, lint, and the production build passed before pushing. Full
browser regression results are in `landing/AUDIT.md`.

On 16 November 2026, authoritative DNS, Cloudflare DNS, and Google DNS returned
the configured CNAME. Vercel reported `misconfigured: false`. HTTPS certificate
validation and HTTP 200 responses were verified for the custom hostname's landing
page and wardrobe entry point using its public DNS-resolved address. Local DNS
caches can temporarily retain the earlier missing-record response.
