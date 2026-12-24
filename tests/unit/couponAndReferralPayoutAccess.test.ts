import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { describe, it } from 'node:test';
import { sidebarItemsForRole } from '@/src/lib/admin/sidebarModules';

const revenuePage = readFileSync('app/(admin)/admin/revenue/page.tsx', 'utf8');
const withdrawalsPage = readFileSync(
  'app/(admin)/admin/revenue/referral-withdrawals/page.tsx',
  'utf8',
);
const promoActions = readFileSync('app/(admin)/admin/revenue/promo-actions.ts', 'utf8');
const payoutActions = readFileSync(
  'app/(admin)/admin/revenue/referral-withdrawal-actions.ts',
  'utf8',
);
const promoPanel = readFileSync('src/components/admin/PromoCouponsAdminPanel.tsx', 'utf8');
const payoutPanel = readFileSync('src/components/admin/ReferralWithdrawalsAdminPanel.tsx', 'utf8');

describe('coupon and referral payout access', () => {
  it('lets a signed-in admin, including an accountant, open the revenue records', () => {
    assert.match(revenuePage, /requireAdminSession\('\/admin\/revenue'\)/);
    assert.match(withdrawalsPage, /requireAdminSession\('\/admin\/revenue\/referral-withdrawals'\)/);
    assert.match(revenuePage, /listPromoCouponsAdmin\(\)/);
    assert.match(withdrawalsPage, /listReferralWithdrawalsForAdmin\(\)/);
    const visible = sidebarItemsForRole([{ key: 'revenue' as const }], 'accountant');
    assert.deepEqual(visible, [{ key: 'revenue' }]);
  });

  it('hides coupon and payout controls unless the admin is Super Admin', () => {
    assert.match(revenuePage, /canManage=\{session\.role === 'super_admin'\}/);
    assert.match(withdrawalsPage, /canManage=\{session\.role === 'super_admin'\}/);
    assert.match(promoPanel, /\{canManage \? \(/);
    assert.match(payoutPanel, /\{canManage && r\.status === 'pending'/);
    assert.match(payoutPanel, /\{canManage && r\.status === 'approved'/);
  });

  it('rejects coupon changes and payout authorization unless the caller is Super Admin', () => {
    for (const action of [
      'createPromoCouponAction',
      'togglePromoCouponAction',
      'deletePromoCouponAction',
    ]) {
      const body = promoActions.slice(promoActions.indexOf(`export async function ${action}`));
      assert.match(body.slice(0, 400), /requireSuperAdmin\(\)/, action);
    }
    for (const action of [
      'approveReferralWithdrawalAction',
      'rejectReferralWithdrawalAction',
      'markReferralWithdrawalPaidAction',
    ]) {
      const body = payoutActions.slice(payoutActions.indexOf(`export async function ${action}`));
      assert.match(body.slice(0, 300), /requireSuperAdmin\(\)/, action);
    }
  });
});
