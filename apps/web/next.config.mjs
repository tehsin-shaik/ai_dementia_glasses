/** @type {import('next').NextConfig} */
const nextConfig = {
  distDir: process.env.NEXT_DIST_DIR ?? ".next",
  // The hosted project serves the API beside the site and has no image optimizer route, so ship the
  // already-sized WebP/PNG files as they are.
  images: { unoptimized: true },
};

export default nextConfig;
