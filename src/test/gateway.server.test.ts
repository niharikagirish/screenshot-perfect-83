import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

// The SDK is replaced entirely: these tests make no network calls.
vi.mock("@lovable.dev/ai-gateway", () => {
  class GatewayError extends Error {
    constructor(readonly code: string) {
      super(`gateway ${code}`);
    }
  }
  return { GatewayError, generateChatCompletion: vi.fn() };
});

import { GatewayError, generateChatCompletion } from "@lovable.dev/ai-gateway";

import {
  DEFAULT_PREFERENCE_MODEL,
  callPreferenceModel,
  isAiConfigured,
} from "@/lib/ai/gateway.server";
import type { ExtractionRequest } from "@/lib/extraction-contract";

const mockedGenerate = vi.mocked(generateChatCompletion);
const MockGatewayError = GatewayError as unknown as new (code: string) => Error;

const request: ExtractionRequest = {
  message: "Medium pressure worked well.",
  rating: 5,
  categoryHint: "Spa",
};

function completionWith(content: unknown) {
  return { choices: [{ message: { content } }] } as unknown as Awaited<
    ReturnType<typeof generateChatCompletion>
  >;
}

describe("isAiConfigured", () => {
  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it("is false when the key is missing or blank, and true when present", () => {
    vi.stubEnv("LOVABLE_API_KEY", "");
    expect(isAiConfigured()).toBe(false);
    vi.stubEnv("LOVABLE_API_KEY", "   ");
    expect(isAiConfigured()).toBe(false);
    vi.stubEnv("LOVABLE_API_KEY", "test-placeholder");
    expect(isAiConfigured()).toBe(true);
  });
});

describe("callPreferenceModel", () => {
  let consoleError: ReturnType<typeof vi.spyOn>;
  let consoleInfo: ReturnType<typeof vi.spyOn>;

  beforeEach(() => {
    mockedGenerate.mockReset();
    // A placeholder, never a real key: the SDK itself is mocked.
    vi.stubEnv("LOVABLE_API_KEY", "test-placeholder");
    consoleError = vi.spyOn(console, "error").mockImplementation(() => {});
    consoleInfo = vi.spyOn(console, "info").mockImplementation(() => {});
  });

  afterEach(() => {
    vi.unstubAllEnvs();
    consoleError.mockRestore();
    consoleInfo.mockRestore();
  });

  it("uses the low-cost flash-lite model by default", () => {
    expect(DEFAULT_PREFERENCE_MODEL).toBe("google/gemini-3.1-flash-lite");
  });

  it("without LOVABLE_API_KEY, reports not_configured and never calls the gateway", async () => {
    vi.stubEnv("LOVABLE_API_KEY", "");
    expect(await callPreferenceModel(request)).toEqual({
      ok: false,
      failure: "not_configured",
      retryable: false,
    });
    expect(mockedGenerate).not.toHaveBeenCalled();
    expect(JSON.stringify(consoleError.mock.calls)).toContain("LOVABLE_API_KEY is missing");
  });

  it("logs each answered call with the model and timing only", async () => {
    mockedGenerate.mockResolvedValue(completionWith("{}"));
    await callPreferenceModel(request);
    const logged = JSON.stringify(consoleInfo.mock.calls);
    expect(logged).toContain("model=google/gemini-3.1-flash-lite");
    expect(logged).not.toContain("Medium pressure");
  });

  it("calls the default model at temperature 0 with a strict JSON schema and no rating", async () => {
    mockedGenerate.mockResolvedValue(completionWith('{"ok":1}'));

    await callPreferenceModel(request);

    expect(mockedGenerate).toHaveBeenCalledTimes(1);
    const [payload, options] = mockedGenerate.mock.calls[0] ?? [];
    expect(payload).toMatchObject({
      model: DEFAULT_PREFERENCE_MODEL,
      temperature: 0,
      response_format: { type: "json_schema", json_schema: { strict: true } },
    });
    const userMessage = JSON.stringify(payload?.messages?.[1]);
    expect(userMessage).toContain("Medium pressure worked well.");
    expect(userMessage).not.toContain("rating");
    // No key is passed explicitly: the SDK reads it from the server environment.
    expect(options).not.toHaveProperty("apiKey");
    expect(options?.signal).toBeInstanceOf(AbortSignal);
  });

  it("asks for avoid instructions and only real complaints", async () => {
    mockedGenerate.mockResolvedValue(completionWith('{"ok":1}'));
    await callPreferenceModel(request);
    const [payload] = mockedGenerate.mock.calls[0] ?? [];
    const schema = JSON.stringify(payload?.response_format);
    expect(schema).toContain('"enum":["preference","avoid","timing","frequency"]');
    const system = JSON.stringify(payload?.messages?.[0]);
    expect(system).toContain("'avoid'");
    expect(system).toContain("is a preference, not a complaint");
    expect(system).toContain("return an empty list");
  });

  it("uses an overriding model when given", async () => {
    mockedGenerate.mockResolvedValue(completionWith("{}"));
    await callPreferenceModel(request, { model: "google/gemini-3.8-flash" });
    expect(mockedGenerate.mock.calls[0]?.[0]).toMatchObject({
      model: "google/gemini-3.8-flash",
    });
  });

  it("returns the parsed JSON output", async () => {
    mockedGenerate.mockResolvedValue(completionWith('{"category":"Spa"}'));
    expect(await callPreferenceModel(request)).toEqual({ ok: true, output: { category: "Spa" } });
  });

  it.each([
    ["text that is not JSON", "Sure! Here are the preferences"],
    ["a missing message", undefined],
    ["non-text content", [{ type: "text", text: "{}" }]],
  ])("reports invalid_json for %s", async (_label, content) => {
    mockedGenerate.mockResolvedValue(completionWith(content));
    expect(await callPreferenceModel(request)).toEqual({ ok: false, failure: "invalid_json" });
  });

  it.each([
    ["configuration_error", { ok: false, failure: "not_configured", retryable: false }],
    ["authentication_error", { ok: false, failure: "not_configured", retryable: false }],
    ["rate_limited", { ok: false, failure: "rate_limited", retryable: true }],
    ["payment_required", { ok: false, failure: "payment_required", retryable: false }],
    ["network_error", { ok: false, failure: "network", retryable: true }],
    ["timeout", { ok: false, failure: "timeout", retryable: true }],
    ["cancelled", { ok: false, failure: "timeout", retryable: true }],
    ["operation_failed", { ok: false, failure: "upstream_error", retryable: true }],
    ["invalid_response", { ok: false, failure: "invalid_json" }],
    ["something_new", { ok: false, failure: "unknown", retryable: true }],
  ])("maps gateway error %s to a safe outcome", async (code, expected) => {
    mockedGenerate.mockRejectedValue(new MockGatewayError(code));
    expect(await callPreferenceModel(request)).toEqual(expected);
  });

  it("maps a non-gateway error to unknown", async () => {
    mockedGenerate.mockRejectedValue(new TypeError("fetch failed"));
    expect(await callPreferenceModel(request)).toEqual({
      ok: false,
      failure: "unknown",
      retryable: true,
    });
  });

  it("logs only an error code, never the customer's text or the prompt", async () => {
    mockedGenerate.mockRejectedValue(new MockGatewayError("network_error"));

    await callPreferenceModel(request);

    expect(consoleError).toHaveBeenCalledTimes(1);
    const logged = JSON.stringify(consoleError.mock.calls);
    expect(logged).toContain("network_error");
    expect(logged).not.toContain("Medium pressure");
    expect(logged).not.toContain("You extract");
  });
});
