// preview.monsoon.fyi: serves the latest deploy of the Pages `preview` branch
// (scripts/deploy.sh preview), so there is one stable address for unreleased
// work. Every response is marked noindex; the pages keep their monsoon.fyi
// canonical links.
const ORIGIN = 'preview.monsoon-24p.pages.dev';

export default {
  async fetch(request) {
    const url = new URL(request.url);
    const publicHost = url.host;
    url.protocol = 'https:';
    url.host = ORIGIN;
    const res = await fetch(new Request(url, request), { redirect: 'manual' });

    const headers = new Headers(res.headers);
    headers.set('X-Robots-Tag', 'noindex, nofollow');
    const location = headers.get('Location');
    if (location) headers.set('Location', location.replace(`//${ORIGIN}`, `//${publicHost}`));
    return new Response(res.body, { status: res.status, statusText: res.statusText, headers });
  },
};
