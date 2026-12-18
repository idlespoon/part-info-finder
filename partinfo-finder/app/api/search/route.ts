import { NextResponse } from 'next/server';
import { browseCatalog } from '@/lib/catalog/repository';

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const query = searchParams.get('q') || '';
  const manufacturer = searchParams.get('manufacturer') || '';
  const category = searchParams.get('category') || '';
  const results = browseCatalog({ q: query, manufacturer, category });
  return NextResponse.json({
    query,
    manufacturer,
    category,
    count: results.length,
    demoCatalog: true,
    results,
  });
}
