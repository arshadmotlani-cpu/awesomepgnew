#!/usr/bin/env python3
"""Read-only production recon for APG-2026-0108. Prints no connection strings."""
import hashlib
import os
import subprocess
from pathlib import Path
from urllib.parse import urlparse

ROOT = Path("/Users/aashumotlani/awesomepg")
ENV_FILE = ROOT / ".env.production.pull"
EXPECTED_PROD_HASH = "716356ea9cda"


def load_env(path: Path) -> dict[str, str]:
    values: dict[str, str] = {}
    for raw in path.read_text().splitlines():
        line = raw.strip()
        if not line or line.startswith("#") or "=" not in line:
            continue
        key, value = line.split("=", 1)
        values[key.strip()] = value.strip().strip('"').strip("'")
    return values


def host_hash(url: str) -> str:
    host = urlparse(url.replace("postgres://", "postgresql://")).hostname or ""
    return hashlib.sha256(host.encode()).hexdigest()[:12]


def main() -> None:
    env = load_env(ENV_FILE)
    url = env.get("DATABASE_URL") or env.get("POSTGRES_URL") or ""
    if not url:
        raise SystemExit("production DATABASE_URL missing")
    hashed = host_hash(url)
    print(f"production host hash: {hashed}")
    if hashed != EXPECTED_PROD_HASH:
        raise SystemExit("refusing recon: host hash is not production")

    sql = r"""
SELECT json_build_object(
  'booking', (
    SELECT json_build_object(
      'id', b.id,
      'code', b.booking_code,
      'status', b.status,
      'customerId', b.customer_id,
      'depositPaise', b.deposit_paise
    )
    FROM bookings b
    WHERE b.booking_code = 'APG-2026-0108'
  ),
  'customerName', (
    SELECT c.full_name
    FROM bookings b
    JOIN customers c ON c.id = b.customer_id
    WHERE b.booking_code = 'APG-2026-0108'
  ),
  'depositLedger', (
    SELECT coalesce(json_agg(json_build_object(
      'kind', d.entry_kind,
      'amountPaise', d.amount_paise,
      'reason', d.reason
    ) ORDER BY d.created_at), '[]'::json)
    FROM deposit_ledger d
    JOIN bookings b ON b.id = d.booking_id
    WHERE b.booking_code = 'APG-2026-0108'
  ),
  'rent', (
    SELECT coalesce(json_agg(json_build_object(
      'invoice', r.invoice_number,
      'month', r.billing_month,
      'status', r.status,
      'rentPaise', r.rent_paise,
      'paidPrincipalPaise', r.paid_principal_paise,
      'paidLateFeePaise', r.paid_late_fee_paise,
      'utr', r.payment_proof_transaction_ref
    ) ORDER BY r.billing_month), '[]'::json)
    FROM rent_invoices r
    JOIN bookings b ON b.id = r.booking_id
    WHERE b.booking_code = 'APG-2026-0108'
  )
);
"""
    proc_env = os.environ.copy()
    proc_env["PGOPTIONS"] = "-c default_transaction_read_only=on"
    result = subprocess.run(
        ["psql", url, "-v", "ON_ERROR_STOP=1", "-t", "-A", "-c", sql],
        env=proc_env,
        capture_output=True,
        text=True,
        check=False,
    )
    if result.returncode != 0:
        err = result.stderr.replace(url, "[redacted]")
        raise SystemExit(err.strip() or "recon query failed")
    print(result.stdout.strip())


if __name__ == "__main__":
    main()
