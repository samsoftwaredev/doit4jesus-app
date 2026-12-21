const mockCreateUrl = jest.fn(() => "doit4jesus://");
const mockOpenBrowserAsync = jest.fn();
const mockOpenAuthSessionAsync = jest.fn();
const mockExchangeCode = jest.fn();
const mockSetSession = jest.fn();
const mockSignInWithOAuth = jest.fn();

jest.mock("expo-apple-authentication", () => ({ signInAsync: jest.fn() }));

jest.mock("expo-linking", () => ({
  createURL: mockCreateUrl,
}));

jest.mock("expo-web-browser", () => ({
  openBrowserAsync: mockOpenBrowserAsync,
  openAuthSessionAsync: mockOpenAuthSessionAsync,
}));

jest.mock("@/lib/supabase", () => ({
  supabase: {
    auth: {
      exchangeCodeForSession: mockExchangeCode,
      setSession: mockSetSession,
      signInWithOAuth: mockSignInWithOAuth,
    },
  },
  supabaseConfigurationError: null,
}));

const { createAuthRedirectUrl, readAuthParameters, startGoogleOAuth } = jest.requireActual<
  typeof import("@/features/auth/auth-provider")
>("@/features/auth/auth-provider");

describe("Supabase auth deep links", () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockSetSession.mockResolvedValue({ data: { session: { access_token: "access" } }, error: null });
  });

  it("sends native Google authentication through the web callback and back into the app", async () => {
    const { Platform } = jest.requireActual<typeof import("react-native")>("react-native");
    Object.defineProperty(Platform, "OS", { configurable: true, value: "ios" });
    mockSignInWithOAuth.mockResolvedValue({ data: { url: "https://accounts.example/google" }, error: null });
    mockOpenAuthSessionAsync.mockResolvedValue({ type: "success", url: "doit4jesus://?code=abc" });
    mockExchangeCode.mockResolvedValue({ data: { session: { access_token: "access" } }, error: null });

    await startGoogleOAuth();
    Object.defineProperty(Platform, "OS", { configurable: true, value: "web" });

    expect(mockSignInWithOAuth).toHaveBeenCalledWith({
      provider: "google",
      options: { redirectTo: "https://app.doitforjesus.com/auth/callback", skipBrowserRedirect: true },
    });
    expect(mockOpenAuthSessionAsync).toHaveBeenCalledWith("https://accounts.example/google", "doit4jesus://");
    expect(mockExchangeCode).toHaveBeenCalledWith("abc");
    expect(mockOpenBrowserAsync).not.toHaveBeenCalled();
  });

  it("sends web Google authentication through the canonical callback page and flags the tab", async () => {
    mockSignInWithOAuth.mockResolvedValue({ data: { url: "https://accounts.example/google" }, error: null });
    mockOpenBrowserAsync.mockResolvedValue({ type: "opened" });
    const setItem = jest.fn();
    Object.defineProperty(globalThis, "localStorage", {
      configurable: true,
      value: { getItem: jest.fn(), removeItem: jest.fn(), setItem },
    });

    await startGoogleOAuth();

    expect(setItem).toHaveBeenCalledWith("doit4jesus.oauth.web", "1");
    expect(mockCreateUrl).not.toHaveBeenCalled();
    expect(mockSignInWithOAuth).toHaveBeenCalledWith({
      provider: "google",
      options: {
        redirectTo: "https://app.doitforjesus.com/auth/callback",
        skipBrowserRedirect: true,
      },
    });
    expect(mockOpenBrowserAsync).toHaveBeenCalledWith("https://accounts.example/google");
    expect(mockSetSession).not.toHaveBeenCalled();
  });

  it("keeps local web callbacks on the development server", () => {
    mockCreateUrl.mockReturnValueOnce("http://localhost:8081/reset-password");

    expect(createAuthRedirectUrl("/reset-password")).toBe("http://localhost:8081/reset-password");
  });

  it("does not canonicalize obsolete legacy web callback URLs", () => {
    mockCreateUrl.mockReturnValueOnce("https://www.doitforjesus.com/app/reset-password");

    expect(createAuthRedirectUrl("/reset-password")).toBe("https://www.doitforjesus.com/app/reset-password");
  });

  it("reads recovery tokens from the URL fragment", () => {
    const parameters = readAuthParameters(
      "doit4jesus://reset-password#access_token=access&refresh_token=refresh&type=recovery",
    );

    expect(parameters.get("access_token")).toBe("access");
    expect(parameters.get("refresh_token")).toBe("refresh");
    expect(parameters.get("type")).toBe("recovery");
  });

  it("reads a PKCE code from the query string", () => {
    expect(readAuthParameters("doit4jesus://?code=verification-code").get("code")).toBe("verification-code");
  });

  it("reports an OAuth setup error before opening the browser", async () => {
    mockSignInWithOAuth.mockResolvedValue({ data: { url: null }, error: new Error("Google provider is disabled.") });

    await expect(startGoogleOAuth()).rejects.toThrow("Google provider is disabled.");
    expect(mockOpenBrowserAsync).not.toHaveBeenCalled();
  });

  it("fails native Google sign-in when the callback returns no session data", async () => {
    const { Platform } = jest.requireActual<typeof import("react-native")>("react-native");
    Object.defineProperty(Platform, "OS", { configurable: true, value: "ios" });
    mockSignInWithOAuth.mockResolvedValue({ data: { url: "https://accounts.example/google" }, error: null });
    mockOpenAuthSessionAsync.mockResolvedValue({ type: "success", url: "doit4jesus://" });

    await expect(startGoogleOAuth()).rejects.toThrow("Google sign-in did not return a session.");
    Object.defineProperty(Platform, "OS", { configurable: true, value: "web" });
  });

  it("treats a dismissed native Google sheet as a normal cancellation", async () => {
    const { Platform } = jest.requireActual<typeof import("react-native")>("react-native");
    Object.defineProperty(Platform, "OS", { configurable: true, value: "ios" });
    mockSignInWithOAuth.mockResolvedValue({ data: { url: "https://accounts.example/google" }, error: null });
    mockOpenAuthSessionAsync.mockResolvedValue({ type: "cancel" });

    await expect(startGoogleOAuth()).resolves.toBeUndefined();
    Object.defineProperty(Platform, "OS", { configurable: true, value: "web" });
    expect(mockExchangeCode).not.toHaveBeenCalled();
  });
});
