import { createServer, Server } from "http";
import { AddressInfo } from "net";
import { OpenaiService, providerUrl } from "./openai.service";

describe("DeepSeek request bounds and SDK backoff", () => {
  let server: Server;
  let service: OpenaiService;
  let calls: number;
  let status: number;
  beforeEach(async () => {
    calls = 0;
    status = 429;
    server = createServer((req, res) => {
      req.resume();
      calls++;
      res.setHeader("Content-Type", "application/json");
      if (calls === 1 || status === 401) {
        res.statusCode = status;
        res.setHeader("retry-after-ms", "1");
        res.end(JSON.stringify({ error: { message: "test provider error" } }));
      } else
        res.end(
          JSON.stringify({
            model: "test-model",
            choices: [{ message: { content: '{"questions":[]}' } }],
            usage: { total_tokens: 10 },
          }),
        );
    });
    await new Promise<void>((r) => server.listen(0, "127.0.0.1", r));
    service = new OpenaiService({
      get: (key: string) =>
        key === "DEEPSEEK_API_KEY" ? "test-key" : undefined,
    } as any);
    // Only the transport endpoint changes; use the production SDK options.
    (service as any).client.baseURL =
      `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
  });
  afterEach(async () => {
    server.closeAllConnections();
    await new Promise<void>((r) => server.close(() => r()));
  });
  it("bounds each request and retries rate limits using Retry-After", async () => {
    expect((service as any).client.timeout).toBe(180000);
    expect((service as any).client.maxRetries).toBe(2);
    expect(await service.generateAssignment("test")).toMatchObject({
      content: { questions: [] },
      usage: { totalTokens: 10 },
    });
    expect(calls).toBe(2);
  });
  it("does not retry invalid provider credentials", async () => {
    status = 401;
    await expect(service.generateAssignment("test")).rejects.toMatchObject({
      reason: "NOT_CONFIGURED",
      retryable: false,
    });
    expect(calls).toBe(1);
  });
  it.each([
    [402, "INSUFFICIENT_BALANCE"],
    [400, "INVALID_REQUEST"],
    [404, "INVALID_REQUEST"],
    [422, "INVALID_REQUEST"],
  ])(
    "classifies HTTP %i without retrying an unchanged request",
    async (httpStatus, reason) => {
      status = httpStatus as number;
      await expect(service.generateAssignment("test")).rejects.toMatchObject({
        reason,
        retryable: false,
      });
      expect(calls).toBe(1);
    },
  );
});

describe("providerUrl", () => {
  const url = (value?: string, NODE_ENV = "staging") => providerUrl({ AI_SIMULATED_PROVIDER_URL: value, NODE_ENV } as NodeJS.ProcessEnv);
  it("uses a stand-in only on this computer and never in production", () => {
    expect(url("http://127.0.0.1:4010")).toBe("http://127.0.0.1:4010");
    for (const [value, env] of [[undefined, "staging"], ["http://127.0.0.1:4010", "production"], ["http://example.test:4010", "staging"], ["http://127.0.0.1:4010@example.test", "staging"], ["https://127.0.0.1:4010/x", "staging"]] as const)
      expect(url(value, env)).toBe("https://api.deepseek.com");
  });
});
