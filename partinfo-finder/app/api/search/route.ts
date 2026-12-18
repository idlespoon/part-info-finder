import { NextResponse } from 'next/server';
import { searchCatalog } from '@/lib/catalog/repository';

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const query = searchParams.get('q') || '';
  return NextResponse.json({
    query,
    demoCatalog: true,
    results: searchCatalog(query),
  });
}
