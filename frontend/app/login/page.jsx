import { AuthBanner } from '../../components/auth/auth-banner';
import { LoginForm } from '../../components/auth/login-form';

export const metadata = { title: 'Login | SpotNet' };

export default function LoginPage() {
  return (
    <main className="auth-page">
      <AuthBanner />
      <section className="auth-card">
        <h1>Login</h1>
        <LoginForm />
      </section>
    </main>
  );
}
