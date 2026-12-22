import { cleanup, render } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { Icon } from "./Icon";

afterEach(cleanup);

describe("Icon", () => {
  it("tiap nama menggambar bentuk yang berbeda dan tersembunyi dari pembaca layar", () => {
    const names = ["previous", "next", "leave", "denied", "failed", "offline"] as const;
    const shapes = names.map((name) => {
      const svg = render(<Icon name={name} />).container.querySelector("svg")!;
      expect(svg.getAttribute("aria-hidden")).toBe("true");
      return svg.querySelector("path")!.getAttribute("d");
    });
    expect(shapes.filter(Boolean)).toHaveLength(names.length);
    expect(new Set(shapes).size).toBe(names.length);
  });
});
