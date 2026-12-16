import { CheckEmailPage } from '@/features/auth/CheckEmailPage';

export const metadata = { title: 'เช็คอีเมลของคุณ · Gang Badminton' };

export default async function SignUpCheckEmailPage({
  searchParams,
}: {
  searchParams: Promise<{ email?: string; magic?: string }>;
}) {
  const { email, magic } = await searchParams;
  return <CheckEmailPage email={email ?? ''} isMagicLink={magic === '1'} />;
}
