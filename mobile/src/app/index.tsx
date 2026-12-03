import { Redirect } from 'expo-router';
import { useAuthSession } from '../modules/auth/useAuthSession';

export default function Index() {
  const session = useAuthSession();
  if (session === 'checking') return null;
  return <Redirect href={session === 'in' ? '/home' : '/sign-in'} />;
}
