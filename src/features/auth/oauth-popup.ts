/** localStorage key (shared by all tabs of the web origin) marking a Google sign-in started from a web tab. */
const WEB_OAUTH_FLAG = "doit4jesus.oauth.web";

/** Returns web storage when the platform provides a working one. */
function getStorage(): Pick<Storage, "getItem" | "removeItem" | "setItem"> | undefined {
  const storage = (globalThis as { localStorage?: Partial<Storage> }).localStorage;
  return typeof storage?.getItem === "function" &&
    typeof storage.setItem === "function" &&
    typeof storage.removeItem === "function"
    ? (storage as Storage)
    : undefined;
}

export function markWebOAuthStarted(): void {
  getStorage()?.setItem(WEB_OAUTH_FLAG, "1");
}

export function isWebOAuthPending(): boolean {
  return getStorage()?.getItem(WEB_OAUTH_FLAG) === "1";
}

export function clearWebOAuthFlag(): void {
  getStorage()?.removeItem(WEB_OAUTH_FLAG);
}
