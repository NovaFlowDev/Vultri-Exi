import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  devIndicators: false,
  async redirects() {
    return [{ source: "/scanner", destination: "/#analysis", permanent: false }];
  },
};

export default nextConfig;
