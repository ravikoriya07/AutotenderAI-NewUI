/** @type {import('next').NextConfig} */
const nextConfig = {
  async redirects() {
    // The client UI opens on its dashboard.
    return [{ source: "/", destination: "/dashboard", permanent: false }];
  },
};

export default nextConfig;
