import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import test from 'node:test';
import {
  discountBpsFromWholePercent,
  parseWholeDiscountPercent,
  wholeDiscountPercentFromBps,
} from '@/src/hair/lib/quickSaleDiscountPercent';
import { priceBasket } from '@/src/hair/domain/basket/engine';
import type { Basket } from '@/src/hair/domain/basket/types';
import { discountPaiseFromBps } from '@/src/hair/lib/attributionMath';

const root = process.cwd();
function readSrc(rel: string) {
  return readFileSync(join(root, rel), 'utf8');
}

test('10 discount accepts whole-number percentages including 0', () => {
  assert.equal(parseWholeDiscountPercent('0'), 0);
  assert.equal(parseWholeDiscountPercent('1'), 1);
  assert.equal(parseWholeDiscountPercent('10'), 10);
  assert.equal(parseWholeDiscountPercent('100'), 100);
});

test('11 decimal discount is rejected', () => {
  assert.equal(parseWholeDiscountPercent('1.5'), null);
  assert.equal(parseWholeDiscountPercent('2.75'), null);
  assert.equal(parseWholeDiscountPercent('10.25'), null);
  assert.equal(parseWholeDiscountPercent('10%'), null);
});

test('12 discount cannot exceed 100%', () => {
  assert.equal(parseWholeDiscountPercent('101'), null);
  assert.equal(parseWholeDiscountPercent('999'), null);
  assert.equal(discountBpsFromWholePercent(100), 10_000);
  assert.equal(wholeDiscountPercentFromBps(10_000), 100);
});

test('13 existing basket pricing unchanged for whole-number discount path', () => {
  const catalogGross = 100_000;
  const bps = discountBpsFromWholePercent(10);
  const discountPaise = discountPaiseFromBps(catalogGross, bps);
  assert.equal(discountPaise, 10_000);
  const basket: Basket = {
    customerId: 'c1',
    payments: [],
    flags: {},
    lines: [
      {
        lineId: 'l1',
        billableRef: { id: 's1', type: 'service' },
        snapshot: {
          name: 'Cut',
          code: null,
          unitSellingPricePaise: 100_000,
          gstBps: 1800,
          staffMode: 'SERVICE',
          category: null,
        },
        quantity: 1,
        overridePricePaise: catalogGross - discountPaise,
        staff: [{ staffId: 'st1', shareBps: 10_000 }],
      },
    ],
  };
  const priced = priceBasket(basket);
  assert.equal(priced.lines[0]!.discountBps, 1000);
  assert.equal(priced.lines[0]!.finalLinePaise, 90_000);
});

test('14 package redemption remains ₹0', () => {
  const basket: Basket = {
    customerId: 'c1',
    payments: [],
    flags: {},
    lines: [
      {
        lineId: 'r1',
        billableRef: { id: 'svc1', type: 'service' },
        snapshot: {
          name: 'Hair Wash',
          code: null,
          unitSellingPricePaise: 20_000,
          gstBps: 1800,
          staffMode: 'SERVICE',
          category: 'Package Redemption',
        },
        quantity: 1,
        overridePricePaise: 0,
        staff: [{ staffId: 'st1', shareBps: 10_000 }],
        prepaidRedemption: {
          kind: 'package_redemption',
          customerPackageId: 'cp1',
          creditId: 'cr1',
          serviceId: 'svc1',
          packageName: 'Wash Pack',
          effectiveUnitValuePaise: 10_000,
          retailUnitValuePaise: 20_000,
        },
      },
    ],
  };
  const priced = priceBasket(basket);
  assert.equal(priced.totals.grandTotalPaise, 0);
});

test('15–16 package performance uses effective value; normal service unchanged', () => {
  const redeem: Basket = {
    customerId: 'c1',
    payments: [],
    flags: {},
    lines: [
      {
        lineId: 'r1',
        billableRef: { id: 'svc1', type: 'service' },
        snapshot: {
          name: 'Hair Wash',
          code: null,
          unitSellingPricePaise: 55_000,
          gstBps: 1800,
          staffMode: 'SERVICE',
          category: 'Package Redemption',
        },
        quantity: 1,
        overridePricePaise: 0,
        staff: [{ staffId: 'st1', shareBps: 10_000 }],
        prepaidRedemption: {
          kind: 'package_redemption',
          customerPackageId: 'cp1',
          creditId: 'cr1',
          serviceId: 'svc1',
          packageName: 'Premium',
          effectiveUnitValuePaise: 27_500,
          retailUnitValuePaise: 55_000,
        },
      },
    ],
  };
  const redeemPriced = priceBasket(redeem);
  assert.equal(redeemPriced.attributions[0]!.attributedBasePaise, 27_500);

  const normal: Basket = {
    customerId: 'c1',
    payments: [],
    flags: {},
    lines: [
      {
        lineId: 's1',
        billableRef: { id: 'svc1', type: 'service' },
        snapshot: {
          name: 'Hair Wash',
          code: null,
          unitSellingPricePaise: 55_000,
          gstBps: 1800,
          staffMode: 'SERVICE',
          category: null,
        },
        quantity: 1,
        overridePricePaise: null,
        staff: [{ staffId: 'st1', shareBps: 10_000 }],
      },
    ],
  };
  const normalPriced = priceBasket(normal);
  assert.ok(normalPriced.attributions[0]!.attributedBasePaise > 0);
  assert.notEqual(normalPriced.attributions[0]!.attributedBasePaise, 27_500);
});

test('1–9 staff dropdown architecture: portal, close, keyboard, no left/right nav', () => {
  const staff = readSrc('src/hair/components/quick-sale/QuickSaleStaffFields.tsx');
  const css = readSrc('src/hair/styles/globals.css');
  assert.match(staff, /createPortal/);
  assert.match(staff, /document\.body/);
  assert.match(staff, /className="qs-staff-dropdown"/);
  assert.match(staff, /data-testid="qs-staff-dropdown"/);
  assert.match(staff, /Escape/);
  assert.match(staff, /mousedown/);
  assert.match(staff, /ArrowDown/);
  assert.match(staff, /ArrowUp/);
  assert.match(staff, /ArrowLeft/);
  assert.match(staff, /do not change highlighted staff/i);
  assert.match(staff, /closeDropdown/);
  assert.match(staff, /suppressOpenRef/);
  assert.match(staff, /\{dropdown\}\s*<\/>/);
});

test('staff dropdown portaled panel uses opaque theme backgrounds (dark + light)', () => {
  const css = readSrc('src/hair/styles/globals.css');
  assert.match(css, /\.qs-staff-dropdown\s*\{[\s\S]*position:\s*fixed/);
  assert.match(css, /\.qs-staff-dropdown\s*\{[\s\S]*z-index:\s*700/);
  assert.match(css, /\.qs-staff-dropdown\s*\{[\s\S]*background:\s*var\(--fyh-bg-elevated\)/);
  assert.match(css, /\.qs-staff-dropdown\s*\{[\s\S]*isolation:\s*isolate/);
  assert.match(css, /\.fyh-theme-light \.qs-staff-dropdown[\s\S]*background:\s*#ffffff/);
  assert.match(css, /\.qs-staff-dropdown-option-active/);
});

test('payment panel exposes POS allocation summary and due action', () => {
  const panel = readSrc('src/hair/components/quick-sale/QuickSalePaymentPanel.tsx');
  const shell = readSrc('src/hair/components/quick-sale/QuickSaleShell.tsx');
  const checkout = readSrc('src/hair/components/quick-sale/QuickSaleCheckoutBar.tsx');
  assert.match(panel, /summary\.isDueMarked \? 'Due' : 'Remaining'/);
  assert.match(panel, /summary\.remainingToAllocatePaise/);
  assert.match(panel, /Mark .* as Due/);
  assert.match(panel, /\+ Add Payment/);
  assert.match(checkout, /Complete Sale/);
  assert.match(shell, /canCompleteSale/);
});

test('compact POS uses search autocomplete and bottom checkout bar', () => {
  const shell = readSrc('src/hair/components/quick-sale/QuickSaleShell.tsx');
  const header = readSrc('src/hair/components/quick-sale/QuickSaleCustomerHeader.tsx');
  const search = readSrc('src/hair/components/quick-sale/QuickSaleItemSearch.tsx');
  const css = readSrc('src/hair/styles/globals.css');
  const basket = readSrc('src/hair/components/quick-sale/QuickSaleBasketTable.tsx');
  const checkout = readSrc('src/hair/components/quick-sale/QuickSaleCheckoutBar.tsx');
  const page = readSrc('app/(hair)/fyh/(app)/quick-sale/page.tsx');
  assert.match(page, /qs-page/);
  assert.match(shell, /qs-pos-shell/);
  assert.match(shell, /qs-compact-workspace/);
  assert.match(shell, /QuickSaleItemSearch/);
  assert.match(shell, /QuickSaleCheckoutBar/);
  assert.doesNotMatch(shell, /QuickSaleCatalogPanel/);
  assert.doesNotMatch(shell, /QuickSaleCheckoutColumn/);
  assert.match(search, /qs-compact-search-results/);
  assert.match(search, /ArrowDown/);
  assert.match(header, /qs-compact-customer-name/);
  assert.match(header, /customer\.fullName/);
  assert.match(header, /customer\.phone/);
  assert.match(header, /Services:/);
  assert.match(header, /Advance:/);
  assert.doesNotMatch(header, /Credits \{context/);
  assert.match(header, /qs-available-services-btn/);
  assert.match(checkout, /qs-customer-outstanding/);
  assert.match(checkout, /Not included in this invoice total/);
  assert.match(checkout, /View dues/);
  assert.match(header, /qs-cancel-sale/);
  assert.doesNotMatch(checkout, /qs-hold-bill/);
  assert.match(checkout, /TOTAL/);
  assert.match(css, /\.qs-compact-checkout/);
  assert.match(css, /\.qs-compact-basket-table/);
  assert.match(basket, /qs-basket-discount-amt/);
  assert.match(basket, /qs-compact-price-input/);
  assert.match(basket, /qs-line-final-display/);
  assert.doesNotMatch(basket, /qs-compact-final-input/);
  assert.match(basket, /No items yet/);
  assert.match(basket, /QuickSaleDiscountPercentInput/);
});
