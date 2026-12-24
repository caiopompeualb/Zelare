import { needUser } from '@/lib/server';
export const metadata = { robots: { index: false } };
export default async function Layout({ children }: { children: React.ReactNode }) { await needUser(); return children; }
