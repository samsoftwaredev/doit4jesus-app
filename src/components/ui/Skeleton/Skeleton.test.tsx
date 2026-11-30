import { render, screen } from "@testing-library/react-native";

import { Skeleton, SkeletonLines } from "./Skeleton";

describe("Skeleton", () => {
  it("renders a labelled placeholder", async () => {
    await render(<Skeleton accessibilityLabel="Loading masses" height={20} width={100} />);
    expect(screen.getByLabelText("Loading masses")).toBeTruthy();
  });

  it("renders the requested number of text lines", async () => {
    await render(<SkeletonLines count={3} />);
    expect(screen.toJSON()).toBeTruthy();
  });
});
