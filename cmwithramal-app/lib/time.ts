import { connection } from 'next/server';
import { cacheLife } from 'next/cache';

// 1. Fresh timestamp on every incoming request (must be used inside <Suspense>)
export async function getRequestNow(): Promise<number> {
  await connection();
  return Date.now();
}

// 2. Cached timestamp (safe outside <Suspense>, updates based on cacheLife)
export async function getCachedNow(): Promise<number> {
  'use cache';
  cacheLife('hours');
  return Date.now();
}