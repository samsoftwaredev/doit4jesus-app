import { render } from "@testing-library/react-native";

import AuthCallbackScreen from "@/app/auth/callback";

describe("AuthCallbackScreen", () => {
  it("forwards the OAuth result to the app deep link", async () => {
    const replace = jest.fn();
    Object.defineProperty(window, "location", {
      configurable: true,
      value: { hash: "#a=1", replace, search: "?code=abc" },
    });

    await render(<AuthCallbackScreen />);

    expect(replace).toHaveBeenCalledWith("doit4jesus://?code=abc#a=1");
  });
});
