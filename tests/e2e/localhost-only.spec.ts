import { connect } from "node:net";
import { networkInterfaces } from "node:os";
import { expect, test } from "@playwright/test";
import { ROUND_TRIP } from "./registers";

/**
 * There is no login, so the listener being local is the access control (ADR-003). Asked of the
 * watchdog's server, because `scripts/start.mjs` is what DF run and Next's own default is to listen
 * on every interface.
 */

function connects(host: string): Promise<boolean> {
  return new Promise((settle) => {
    const socket = connect({ host, port: ROUND_TRIP.port, timeout: 3_000 });
    const answer = (reached: boolean) => () => {
      socket.destroy();
      settle(reached);
    };
    socket.once("connect", answer(true));
    socket.once("error", answer(false));
    socket.once("timeout", answer(false));
  });
}

test("the software is reachable from its own machine and from no other", async () => {
  const outward = Object.values(networkInterfaces())
    .flatMap((addresses) => addresses ?? [])
    .filter(({ internal, family }) => !internal && family === "IPv4")
    .map(({ address }) => address);
  test.skip(outward.length === 0, "this machine has no network address to be reached at");

  expect(await connects("127.0.0.1")).toBe(true);
  for (const address of outward) {
    expect(await connects(address), `reachable at ${address}`).toBe(false);
  }
});
