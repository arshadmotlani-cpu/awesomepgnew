'use client';

export function ProductOwnerSignOut() {
  return (
    <button
      type="button"
      className="rounded-xl border border-[var(--po-border)] px-4 py-2.5 text-sm font-semibold"
      onClick={async () => {
        await fetch('/api/auth/logout', {
          method: 'POST',
          headers: { 'content-type': 'application/json' },
          body: JSON.stringify({ scope: 'admin' }),
        });
        window.location.href = '/admin/login';
      }}
    >
      Sign out
    </button>
  );
}