import { useCallback, useEffect, useRef, useState } from 'react';
import * as Contacts from 'expo-contacts';
import * as Print from 'expo-print';
import * as Sharing from 'expo-sharing';
import * as FileSystem from 'expo-file-system';
import { Alert, Linking } from 'react-native';
import type { SharedProfile } from './profileData';
import { buildProfileHtml, pdfFileName } from './pdfHtml';

async function writeContact(profile: SharedProfile): Promise<void> {
  await Contacts.addContactAsync({
    contactType: Contacts.ContactTypes.Person,
    name: profile.full_name ?? '',
    firstName: (profile.full_name ?? '').split(/\s+/)[0] || '',
    lastName: (profile.full_name ?? '').split(/\s+/).slice(1).join(' ') || undefined,
    phoneNumbers: [{ number: profile.phone!, label: 'mobile' }],
    emails: profile.email ? [{ email: profile.email, label: 'home' }] : [],
    company: profile.business_name ?? undefined,
    jobTitle: profile.headline ?? undefined,
    urlAddresses: profile.website ? [{ url: profile.website, label: 'home' }] : [],
    note: 'Saved from BioQR',
  });
}

export async function saveContact(profile: SharedProfile, force = false): Promise<'saved' | 'no-phone' | 'duplicate' | 'error'> {
  const { status } = await Contacts.requestPermissionsAsync();
  if (status !== 'granted') return 'error';
  if (!profile.phone) return 'no-phone';

  if (!force) {
    try {
      const existing = await Contacts.getContactsAsync({
        fields: [Contacts.Fields.PhoneNumbers],
      });
      const duplicate = existing.data.some((contact) =>
        (contact.phoneNumbers ?? []).some((entry) => entry.number?.replace(/\D/g, '') === profile.phone!.replace(/\D/g, '')),
      );
      if (duplicate) return 'duplicate';
    } catch {
      // Duplicate lookup is best-effort; proceed to save.
    }
  }

  try {
    await writeContact(profile);
    return 'saved';
  } catch {
    return 'error';
  }
}

export function confirmSaveAnyway(onConfirm: () => void): void {
  Alert.alert('Contact may already exist', 'A contact with this phone number already exists. Save anyway?', [
    { text: 'Cancel', style: 'cancel' },
    { text: 'Save anyway', onPress: onConfirm },
  ]);
}

export async function shareProfilePdf(profile: SharedProfile): Promise<number | null> {
  const html = buildProfileHtml(profile);
  const { uri } = await Print.printToFileAsync({ html });
  const info = await FileSystem.getInfoAsync(uri, { size: true });
  const sizeKb = info.exists && 'size' in info ? Math.round(info.size / 1024) : null;
  const sharingAvailable = await Sharing.isAvailableAsync();
  if (!sharingAvailable) {
    await Linking.openURL(uri).catch(() => {});
    return sizeKb;
  }
  await Sharing.shareAsync(uri, { mimeType: 'application/pdf', dialogTitle: pdfFileName(profile.full_name) });
  return sizeKb;
}
