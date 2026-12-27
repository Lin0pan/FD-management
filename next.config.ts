import type { NextConfig } from "next";

// Next reports usage when it builds and develops. Nothing leaves this machine (ADR-003), and set here
// it holds on every one: the configuration is loaded before the reporting is set up.
process.env.NEXT_TELEMETRY_DISABLED = "1";

const nextConfig: NextConfig = {};

export default nextConfig;
