import { redirect } from 'next/navigation';
import { AuthBanner } from '../../components/auth/auth-banner';
import { EditProfileForm } from '../../components/auth/edit-profile-form';
import { getSession } from '../../lib/auth';
import { findUserById } from '../../lib/users';

export const metadata = { title: 'Edit Profile | SpotNet' };

function toDateInputValue(date) {
  return date instanceof Date ? date.toISOString().slice(0, 10) : '';
}

export default async function EditProfilePage() {
  const session = await getSession();
  if (!session) redirect('/login');

  const user = await findUserById(session.user_id);
  if (!user) redirect('/login');

  return (
    <main className="auth-page">
      <AuthBanner />
      <section className="auth-card">
        <h1>Edit Profile</h1>
        <EditProfileForm
          initialName={user.name}
          initialEmail={user.email}
          initialDob={toDateInputValue(user.dob)}
        />
      </section>
    </main>
  );
}
