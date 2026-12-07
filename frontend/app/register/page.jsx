import { AuthBanner } from '../../components/auth/auth-banner';
import { RegisterForm } from '../../components/auth/register-form';

export const metadata = { title: 'Register | SpotNet' };

export default function RegisterPage() {
  return (
    <main className="auth-page">
      <AuthBanner />
      <section className="auth-card">
        <h1>Register</h1>
        <RegisterForm />
      </section>
    </main>
  );
}
