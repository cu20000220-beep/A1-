// The separate a1 Worker only directs visitors to the public Pages site.
// Explicit fragments prevent the browser from carrying over an incoming hash.
const destinations = new Map([
  ['/', '#main-content'],
  ['/index.html', '#main-content'],
  ['/search', '#shopping-search'],
  ['/fitting', '#main-fitting-studio'],
  ['/fitting-studio', '#main-fitting-studio'],
  ['/fitting-studio.html', '#main-fitting-studio']
]);

export default {
  fetch(request) {
    const headers = {
      'Cache-Control': 'no-store',
      'Referrer-Policy': 'no-referrer',
      'X-Content-Type-Options': 'nosniff'
    };
    const anchor = destinations.get(new URL(request.url).pathname);
    if (!anchor) return new Response(null, { status: 404, headers });
    if (request.method !== 'GET' && request.method !== 'HEAD') {
      return new Response(null, { status: 405, headers: { ...headers, Allow: 'GET, HEAD' } });
    }
    headers.Location = 'https://a1fashion.pages.dev/' + anchor;
    return new Response(null, { status: 302, headers });
  }
};
