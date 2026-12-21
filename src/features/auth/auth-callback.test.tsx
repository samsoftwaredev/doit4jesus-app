import { render } from "@testing-library/react-native";

import AuthCallbackScreen from "@/app/auth/callback";

const mockReplace = jest.fn();
let mockSession: unknown = null;

jest.mock("expo-router", () => ({ useRouter: () => ({ replace: mockReplace }) }));
jest.mock("@/features/auth", () => ({ useAuth: () => ({ session: mockSession }) }));

describe("AuthCallbackScreen", () => {
  const replace = jest.fn();
  const close = jest.fn();
  const store = new Map<string, string>();

  beforeEach(() => {
    jest.clearAllMocks();
    mockSession = null;
    store.clear();
    Object.defineProperty(globalThis, "localStorage", {
      configurable: true,
      value: {
        getItem: (key: string) => store.get(key) ?? null,
        removeItem: (key: string) => store.delete(key),
        setItem: (key: string, value: string) => store.set(key, value),
      },
    });
    Object.defineProperty(globalThis, "window", {
      configurable: true,
      value: { close, location: { hash: "#a=1", replace, search: "?code=abc" } },
    });
  });

  it("forwards the OAuth result to the app deep link for the native auth sheet", async () => {
    await render(<AuthCallbackScreen />);

    expect(replace).toHaveBeenCalledWith("doit4jesus://?code=abc#a=1");
    expect(close).not.toHaveBeenCalled();
  });

  it("closes the tab opened by a web sign-in once the session exists", async () => {
    store.set("doit4jesus.oauth.web", "1");
    mockSession = { access_token: "access" };

    await render(<AuthCallbackScreen />);

    expect(replace).not.toHaveBeenCalled();
    expect(close).toHaveBeenCalled();
    expect(store.has("doit4jesus.oauth.web")).toBe(false);
  });
});
