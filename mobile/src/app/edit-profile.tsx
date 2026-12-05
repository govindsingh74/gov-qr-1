import { useRouter } from 'expo-router';
import { EditProfileScreen } from '../modules/profile';

export default function EditProfilePage() {
  const router = useRouter();
  return <EditProfileScreen onBack={() => router.back()} />;
}
