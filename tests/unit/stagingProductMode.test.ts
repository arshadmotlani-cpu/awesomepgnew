import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  isAdminRouteAllowedInNewProduct,
  isCustomerRouteBlockedInNewProduct,
  isNewProductStagingHost,
} from '@/src/lib/product/stagingProductMode';

describe('staging product mode', () => {
  it('enables only staging.awesomepg.in and local flag', () => {
    assert.equal(isNewProductStagingHost('staging.awesomepg.in'), true);
    assert.equal(isNewProductStagingHost('www.awesomepg.in'), false);
    const prev = process.env.APG_NEW_PRODUCT_STAGING;
    process.env.APG_NEW_PRODUCT_STAGING = '1';
    try {
      assert.equal(isNewProductStagingHost('localhost'), true);
    } finally {
      if (prev === undefined) delete process.env.APG_NEW_PRODUCT_STAGING;
      else process.env.APG_NEW_PRODUCT_STAGING = prev;
    }
  });

  it('allowlists new owner routes and blocks legacy admin', () => {
    assert.equal(isAdminRouteAllowedInNewProduct('/admin'), true);
    assert.equal(isAdminRouteAllowedInNewProduct('/admin/website'), true);
    assert.equal(isAdminRouteAllowedInNewProduct('/admin/setup'), true);
    assert.equal(isAdminRouteAllowedInNewProduct('/admin/login'), true);
    assert.equal(isAdminRouteAllowedInNewProduct('/admin/overview'), false);
    assert.equal(isAdminRouteAllowedInNewProduct('/admin/billing'), false);
  });

  it('blocks legacy customer routes except marketing pages', () => {
    assert.equal(isCustomerRouteBlockedInNewProduct('/'), false);
    assert.equal(isCustomerRouteBlockedInNewProduct('/explore'), false);
    assert.equal(isCustomerRouteBlockedInNewProduct('/facilities'), false);
    assert.equal(isCustomerRouteBlockedInNewProduct('/login'), true);
    assert.equal(isCustomerRouteBlockedInNewProduct('/account'), true);
  });
});