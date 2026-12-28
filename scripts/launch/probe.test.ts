import { createServer, type RequestListener } from "node:http";
import { existsSync } from "node:fs";
import type { AddressInfo } from "node:net";
import { describe, expect, it } from "vitest";
import { STATUS_PATH, probe } from "./probe.mjs";

async function asked(listener: RequestListener): Promise<string> {
  const server = createServer(listener);
  await new Promise<void>((settle) => server.listen(0, "127.0.0.1", settle));
  try {
    return await probe((server.address() as AddressInfo).port, 300);
  } finally {
    server.closeAllConnections();
    server.close();
  }
}

it("asks a route the application has", () => {
  expect(existsSync(`src/app${STATUS_PATH}/route.ts`)).toBe(true);
});

describe("what answers on the software's address", () => {
  it("is the software when it says which start it is", async () => {
    const seen: (string | undefined)[] = [];
    const answer = await asked((request, response) => {
      seen.push(request.url);
      response.end(JSON.stringify({ bootId: "synthetic", staged: false, failure: null }));
    });
    expect(answer).toBe("ours");
    expect(seen).toEqual(["/einstellungen/datensicherung/status"]);
  });

  it("is another program when it merely answers", async () => {
    expect(await asked((_, response) => response.end("hello"))).toBe("occupied");
    expect(await asked((_, response) => response.end("null"))).toBe("occupied");
    expect(await asked((_, response) => response.end('{"ok":true}'))).toBe("occupied");
  });

  it("is occupied when it takes the call and never answers", async () => {
    expect(await asked(() => {})).toBe("occupied");
  });

  it("is free when nobody listens", async () => {
    const server = createServer();
    await new Promise<void>((settle) => server.listen(0, "127.0.0.1", settle));
    const { port } = server.address() as AddressInfo;
    await new Promise((settle) => server.close(settle));
    expect(await probe(port, 300)).toBe("free");
  });
});
