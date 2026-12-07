import Link from 'next/link';
import { redirect } from 'next/navigation';
import { AdminClient } from '../../components/admin-client';
import { getAdminContext, getAdminDashboard } from '../../lib/admin';

export const metadata = { title: 'Admin Dashboard | SpotNet' };

export default async function AdminPage() {
  let context;
  try { context = await getAdminContext(); } catch { context = null; }
  if (!context || context.status === 401) redirect('/login');
  if (context.status === 403) redirect('/dashboard');
  let data = null;
  try { data = await getAdminDashboard(context.db); } catch {}

  return (
    <main className="mx-auto flex min-h-screen w-full max-w-6xl flex-col gap-8 px-4 py-10 text-foreground">
      <header className="flex flex-col gap-3"><Link href="/dashboard" className="self-start text-sm text-muted-foreground underline underline-offset-4">Back to dashboard</Link><p className="m-0 text-sm uppercase tracking-widest text-muted-foreground">Platform operations</p><h1 className="m-0 text-left text-4xl font-semibold">Admin dashboard</h1><p className="m-0 max-w-2xl leading-relaxed text-muted-foreground">Manage accounts, catalog metadata, plans, categories, carousel assets, and the current live movie.</p></header>
      {data ? <AdminClient initialData={data} /> : <p className="rounded-lg border border-border bg-card p-5" role="status">Admin data is unavailable. Check the MongoDB connection and try again.</p>}
    </main>
  );
}
