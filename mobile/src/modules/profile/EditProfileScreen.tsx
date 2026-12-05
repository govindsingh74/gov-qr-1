import { useEffect, useState } from 'react';
import { Pressable, Text, TextInput, View } from 'react-native';
import { useTheme } from '../../core/theme';
import { supabase } from '../../core/supabase';
import { Body, Button, Card, Screen, Title, Toast, Loader } from '../../core/ui';

export interface EditableProfile {
  full_name: string;
  headline: string;
  about: string;
  phone: string;
  email: string;
  city: string;
  country: string;
  business_name: string;
  website: string;
  address: string;
}

const EMPTY: EditableProfile = {
  full_name: '',
  headline: '',
  about: '',
  phone: '',
  email: '',
  city: '',
  country: '',
  business_name: '',
  website: '',
  address: '',
};

const FIELDS: { key: keyof EditableProfile; label: string; placeholder: string; multiline?: boolean }[] = [
  { key: 'full_name', label: 'Full name', placeholder: 'Your name' },
  { key: 'headline', label: 'Headline', placeholder: 'e.g. Graphic designer' },
  { key: 'phone', label: 'Phone', placeholder: '+91 …', multiline: false },
  { key: 'email', label: 'Email', placeholder: 'you@example.com' },
  { key: 'city', label: 'City', placeholder: 'City' },
  { key: 'country', label: 'Country', placeholder: 'Country' },
  { key: 'business_name', label: 'Business name', placeholder: 'Company or shop (optional)' },
  { key: 'website', label: 'Website', placeholder: 'yourwebsite.com (optional)' },
  { key: 'about', label: 'About', placeholder: 'A short introduction', multiline: true },
  { key: 'address', label: 'Address', placeholder: 'Street address (optional)', multiline: true },
];

export function EditProfileScreen({ onBack }: { onBack: () => void }) {
  const t = useTheme();
  const [values, setValues] = useState<EditableProfile>(EMPTY);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [toast, setToast] = useState('');

  useEffect(() => {
    let cancelled = false;
    (async () => {
      const { data: auth } = await supabase.auth.getUser();
      const uid = auth.user?.id;
      if (!uid) {
        if (!cancelled) setLoading(false);
        return;
      }
      const { data } = await supabase
        .from('profiles')
        .select('full_name,headline,about,phone,email,city,country,business_name,website,address')
        .eq('user_id', uid)
        .maybeSingle();
      if (!cancelled && data) {
        setValues({ ...EMPTY, ...data } as EditableProfile);
      }
      if (!cancelled) setLoading(false);
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  function setValue(key: keyof EditableProfile, value: string) {
    setValues((current) => ({ ...current, [key]: value }));
  }

  async function handleSave() {
    if (saving) return;
    setSaving(true);
    setToast('');
    try {
      const { data: auth } = await supabase.auth.getUser();
      const uid = auth.user?.id;
      if (!uid) {
        setToast('You are not signed in. Please log in again.');
        return;
      }
      const { error } = await supabase
        .from('profiles')
        .update({
          full_name: values.full_name.trim() || null,
          headline: values.headline.trim() || null,
          about: values.about.trim() || null,
          phone: values.phone.trim() || null,
          email: values.email.trim() || null,
          city: values.city.trim() || null,
          country: values.country.trim() || null,
          business_name: values.business_name.trim() || null,
          website: values.website.trim() || null,
          address: values.address.trim() || null,
        })
        .eq('user_id', uid);
      if (error) throw error;
      setToast('Profile saved');
      onBack();
    } catch {
      setToast('Could not save your profile. Please try again.');
    } finally {
      setSaving(false);
    }
  }

  if (loading) return <Loader />;

  return (
    <Screen>
      {toast ? <Toast message={toast} tone="error" /> : null}

      <Title>Your profile</Title>
      <Body>These details appear on your biodata and in shared QR codes.</Body>

      <Card>
        <View style={{ gap: 16 }}>
          {FIELDS.map((field) => (
            <View key={field.key} style={{ gap: 6 }}>
              <Text style={{ color: t.colors.text, fontWeight: '700', fontSize: 13 }}>{field.label}</Text>
              <TextInput
                value={values[field.key]}
                onChangeText={(text) => setValue(field.key, text)}
                placeholder={field.placeholder}
                placeholderTextColor={t.colors.textMuted}
                multiline={field.multiline}
                numberOfLines={field.multiline ? 3 : 1}
                textAlignVertical={field.multiline ? 'top' : 'center'}
                accessibilityLabel={field.label}
                style={{
                  color: t.colors.text,
                  backgroundColor: t.isDark ? '#1a1a1a' : '#f4f4f0',
                  borderRadius: 14,
                  borderWidth: 1,
                  borderColor: t.colors.border,
                  paddingHorizontal: 14,
                  minHeight: field.multiline ? 84 : 48,
                  paddingVertical: 12,
                  fontSize: 15,
                }}
              />
            </View>
          ))}
        </View>
      </Card>

      <View style={{ flexDirection: 'row', gap: 10 }}>
        <View style={{ flex: 1 }}>
          <Button label="Cancel" variant="ghost" onPress={onBack} disabled={saving} />
        </View>
        <View style={{ flex: 1 }}>
          <Button label="Save profile" onPress={handleSave} loading={saving} />
        </View>
      </View>
    </Screen>
  );
}

export function ProfileFieldRow({ label, value, onPress }: { label: string; value: string; onPress: () => void }) {
  const t = useTheme();
  return (
    <Pressable
      accessibilityRole="button"
      onPress={onPress}
      style={({ pressed }) => ({
        borderRadius: 14,
        borderWidth: 1,
        borderColor: t.colors.border,
        padding: 14,
        opacity: pressed ? 0.8 : 1,
      })}
    >
      <Text style={{ color: t.colors.textMuted, fontSize: 12, fontWeight: '700' }}>{label}</Text>
      <Text style={{ color: t.colors.text, fontSize: 15, marginTop: 2 }}>{value || 'Not set'}</Text>
    </Pressable>
  );
}
