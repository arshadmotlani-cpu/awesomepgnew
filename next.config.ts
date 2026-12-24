import type { NextConfig } from 'next';
import { withSentryConfig } from '@sentry/nextjs';

const skipNextBuildtimeTypecheck = process.env.SKIP_NEXT_BUILDTIME_TYPECHECK === '1';

const nextConfig: NextConfig = {
  typescript: {
    // When set (vercel-build.sh after `tsc -p tsconfig.deploy.json`), skip Next's duplicate
    // build-time typecheck — avoids redundant work and rare 45m hangs on constrained CI CPUs.
    ignoreBuildErrors: skipNextBuildtimeTypecheck,
    tsconfigPath: 'tsconfig.deploy.json',
  },
  env: {
    NEXT_PUBLIC_DEPLOY_ID:
      process.env.VERCEL_GIT_COMMIT_SHA ??
      process.env.VERCEL_DEPLOYMENT_ID ??
      'development',
  },
  experimental: {
    serverActions: {
      bodySizeLimit: '10mb',
    },
  },
  // Evidence stays outside public/. The admin route reads these files at runtime,
  // so the Vercel function bundle must include them.
  outputFileTracingIncludes: {
    '/api/admin/evidence/[...path]': ['./qa-evidence/**/*', './qa-evidence-staging/**/*'],
  },
  async headers() {
    return [
      {
        source: '/sw.js',
        headers: [
          { key: 'Cache-Control', value: 'no-cache, no-store, must-revalidate' },
          { key: 'Service-Worker-Allowed', value: '/' },
        ],
      },
      {
        source: '/admin-os/manifest.webmanifest',
        headers: [{ key: 'Cache-Control', value: 'public, max-age=0, must-revalidate' }],
      },
    ];
  },
};

export default withSentryConfig(nextConfig, {
  org: process.env.SENTRY_ORG,
  project: process.env.SENTRY_PROJECT,
  silent: !process.env.CI,
  widenClientFileUpload: true,
  disableLogger: true,
});
