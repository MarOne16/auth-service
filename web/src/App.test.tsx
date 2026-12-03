import { describe, it, expect, afterEach, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { App } from "./App.js";

function failingFetch() {
  const fn = vi.fn(async () => ({
    ok: false,
    status: 401,
    headers: new Headers(),
    json: async () => ({ error: "missing_refresh" }),
  }));
  return fn as unknown as typeof fetch;
}

afterEach(() => vi.unstubAllGlobals());

describe("App", () => {
  it("shows the login form when there is no session", async () => {
    vi.stubGlobal("fetch", failingFetch());
    render(<App />);
    expect(await screen.findByRole("heading", { name: "Log in" })).toBeInTheDocument();
    expect(screen.getByPlaceholderText("email")).toBeInTheDocument();
  });

  it("toggles to the register view", async () => {
    vi.stubGlobal("fetch", failingFetch());
    render(<App />);
    await screen.findByRole("heading", { name: "Log in" });
    await userEvent.click(screen.getByRole("button", { name: "Need an account?" }));
    expect(screen.getByRole("heading", { name: "Create account" })).toBeInTheDocument();
  });
});
