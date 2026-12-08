/**
 * What to tell someone when a page of the app fails to load.
 *
 * The likely cause depends on where they are: with no connection, the page is not in the saved
 * copy; on a local copy, the dev server has stopped; on the hosted app, the course was most
 * likely republished while the tab was open, so the files this tab expects are gone.
 */
export function loadFailureAdvice({ online, hostname }: { online: boolean; hostname: string }): string {
  if (!online) return "You are offline, and this page is not saved on this device yet. Reconnect, then reload.";
  if (/^(localhost|127\.0\.0\.1|\[::1\])$/.test(hostname) || hostname.endsWith(".localhost")) return "Make sure the local app is running, then reload.";
  return "The course may have been updated since you opened this tab, or the connection dropped. Reload to get the current version.";
}
