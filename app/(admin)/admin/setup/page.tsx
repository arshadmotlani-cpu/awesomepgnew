import { redirect } from 'next/navigation';
import { isNewProductStagingForRequest } from '@/src/lib/product/stagingProductMode.server';
import { notFound } from 'next/navigation';

export default async function SetupPage() {
  if (await isNewProductStagingForRequest()) {
    redirect('/admin/pgs/new');
  }
  notFound();
}