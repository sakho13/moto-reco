/** @type {import('next').NextConfig} */
const nextConfig = {
  transpilePackages: [
    '@repo/database',
    '@repo/email',
    '@repo/firebase-auth-server',
    '@repo/shared-domain',
    '@repo/shared-types',
  ],
  output: 'standalone',
  agentRules: false,
}

export default nextConfig
