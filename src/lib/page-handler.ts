/**
 * How the service worker answers when someone opens a page: from the network, so that an update shows straight away.
 * Without a connection, or when the network takes more than three seconds, it uses the copy saved on the device.
 *
 * The build copies this function into the worker as text, so it can't use anything from outside itself.
 */
export async function openPage({ request }: { request: Request }): Promise<Response> {
  const { origin, pathname } = new URL(request.url);
  const home = new URL('./', (globalThis as unknown as { location: Location }).location.href).href;
  // Saved addresses have a version on the end, and links from social media have tracking codes.
  const saved = (address: string) => caches.match(address, { ignoreSearch: true, ignoreVary: true });
  // /iron is saved as iron.html, and a folder as its index.html.
  const file = pathname.endsWith('/') ? `${pathname}index.html` : pathname.endsWith('.html') ? pathname : `${pathname}.html`;

  // "no-cache" asks the server whether the page has changed. Otherwise the browser may reuse one from ten minutes ago.
  const fresh = fetch(request, { cache: 'no-cache' });
  const late = new Promise<undefined>((resolve) => setTimeout(resolve, 3000));
  const inTime = await Promise.race([fresh, late]).catch(() => undefined);
  // A server error is no better than no connection, but a missing page is a real answer.
  if (inTime && inTime.status < 500) return inTime;
  return (await saved(origin + file)) ?? fresh.catch(async () => (await saved(`${home}404.html`)) ?? Response.error());
}
