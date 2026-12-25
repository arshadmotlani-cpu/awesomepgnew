import type { ReactNode } from 'react';
import { ProductCustomerShell } from '@/src/components/product-customer/ProductCustomerShell';
import { loadProductCustomerContext } from '@/src/services/productCustomerContext';

export async function ProductCustomerChrome({ children }: { children: ReactNode }) {
  const ctx = await loadProductCustomerContext();
  return (
    <ProductCustomerShell branding={ctx.branding}>{children}</ProductCustomerShell>
  );
}