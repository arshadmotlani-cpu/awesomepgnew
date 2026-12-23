import { createHmac, timingSafeEqual } from 'node:crypto';
import { NextRequest } from 'next/server';
import { runDeployWatchdog } from '@/src/lib/deploy/watchdog';
import { withSelfHealing } from '@/src/lib/healing/withSelfHealing';
import { logger } from '@/src/lib/logger';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';
export const maxDuration = 60;

type VercelWebhookPayload = {
  type?: string;
  id?: string;
  payload?: {
    deployment?: { id?: string; url?: string; name?: string };
    project?: { id?: string };
    target?: string;
  };
};

// This endpoint can trigger a rollback, so it refuses everything without a secret.
function verifyWebhookSecret(req: NextRequest, rawBody: string): boolean {
  const secret = process.env.VERCEL_WEBHOOK_SECRET?.trim();
  if (!secret) return false;
  if (req.headers.get('authorization') === `Bearer ${secret}`) return true;
  // Vercel signs the raw body: hex HMAC-SHA1 in x-vercel-signature.
  const signature = Buffer.from(req.headers.get('x-vercel-signature') ?? '');
  const expected = Buffer.from(createHmac('sha1', secret).update(rawBody).digest('hex'));
  return signature.length === expected.length && timingSafeEqual(signature, expected);
}

async function handle(req: NextRequest) {
  const rawBody = await req.text();
  if (!verifyWebhookSecret(req, rawBody)) {
    return Response.json({ ok: false, error: 'Invalid webhook secret' }, { status: 401 });
  }

  let body: VercelWebhookPayload;
  try {
    body = JSON.parse(rawBody) as VercelWebhookPayload;
  } catch {
    return Response.json({ ok: false, error: 'Invalid JSON' }, { status: 400 });
  }

  const eventType = body.type ?? '';
  const deploymentId = body.payload?.deployment?.id;

  if (!deploymentId) {
    return Response.json({ ok: true, message: 'ignored — no deployment id' });
  }

  const successEvents = [
    'deployment.succeeded',
    'deployment.ready',
    'deployment.promoted',
  ];

  if (!successEvents.some((e) => eventType.includes(e) || eventType === e)) {
    return Response.json({ ok: true, message: `ignored event: ${eventType}` });
  }

  if (body.payload?.target && body.payload.target !== 'production') {
    return Response.json({ ok: true, message: 'ignored — not production' });
  }

  logger.info('vercel webhook: starting watchdog', { eventType, deploymentId });

  const result = await runDeployWatchdog(deploymentId);

  return Response.json({
    ok: true,
    watchdog: {
      deploymentId: result.deploymentId,
      stable: result.stable,
      warmupMs: result.warmupMs,
      summary: result.report.summary,
      rollback: result.rollback ?? null,
    },
  });
}

export const POST = withSelfHealing(handle, '/api/webhooks/vercel');
