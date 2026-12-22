# Security policy

This is a personal portfolio, maintained on a best-effort basis. There is no bug bounty.

## Reporting a vulnerability

Please report security problems privately through GitHub: on this repository, open the **Security** tab and choose
**Report a vulnerability**. Do not open a public issue with the details. If private reporting is not available, open an
issue that only asks for a private contact, without describing the problem.

## What is in place

- The site is static files. It has no server code, no accounts, no cookies and no third-party requests.
- Every page has a Content-Security-Policy that allows only this site's own files, with no inline scripts or styles. The inner
  pages also refuse network requests unless they need one (`search.html`, `activity.html`) and turn on Trusted Types.
- Text from the address bar, the search index and `data/activity.json` is written with `textContent`, never as HTML.
- The daily workflow that updates `data/activity.json` is the only job with write access. Actions are pinned to commit hashes.
