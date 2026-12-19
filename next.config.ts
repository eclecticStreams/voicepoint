import type { NextConfig } from "next";
const config: NextConfig = {
  experimental: { serverActions: { bodySizeLimit: "11mb" } }, // media uploads are capped at 10 MB in code
};
export default config;
