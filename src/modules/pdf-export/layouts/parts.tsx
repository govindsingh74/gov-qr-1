import type { ReactNode } from 'react';

import { Text, View, StyleSheet, Link, type ViewProps, type TextProps } from '@react-pdf/renderer';
import type { TemplateSocialLink } from '@/core/types/template';
import { PDF_FOOTER_TEXT, dateLabel } from './shared';

type PdfStyles = Record<string, ViewProps['style'] | TextProps['style']>;

export interface PdfTheme {
  accent: string;
  headerBg: string;
  headerText: string;
  bodyText: string;
  mutedText: string;
  divider: string;
  sectionTitleSize: number;
  nameSize: number;
}

export interface PdfProfileData {
  full_name?: string | null;
  headline?: string | null;
  about?: string | null;
  business_name?: string | null;
  website?: string | null;
  city?: string | null;
  country?: string | null;
  phone?: string | null;
  email?: string | null;
  photoUrl?: string | null;
}

export interface PdfLayoutProps {
  profile: PdfProfileData;
  socialLinks: TemplateSocialLink[];
  education: {
    level: string;
    institution: string;
    field_of_study?: string | null;
    year_of_passing?: number | null;
    grade_or_percentage?: string | null;
  }[];
  experience: {
    company: string;
    role: string;
    location?: string | null;
    start_date?: string | null;
    end_date?: string | null;
    is_current: boolean;
    description?: string | null;
  }[];
  theme: PdfTheme;
}

export function socialHref(platform: string, handle: string): string | null {
  const value = handle.trim().replace(/^@/, '');
  if (!value) return null;
  const map: Record<string, string> = {
    Instagram: `https://instagram.com/${value}`,
    Facebook: `https://facebook.com/${value}`,
    'X/Twitter': `https://x.com/${value}`,
    LinkedIn: `https://linkedin.com/in/${value}`,
    YouTube: `https://youtube.com/@${value}`,
    WhatsApp: `https://wa.me/${value.replace(/\D/g, '')}`,
    Telegram: `https://t.me/${value}`,
    GitHub: `https://github.com/${value}`,
    Snapchat: `https://snapchat.com/add/${value}`,
    Website: value.startsWith('http') ? value : `https://${value}`,
    Other: value.startsWith('http') ? value : `https://${value}`,
  };
  return map[platform] ?? null;
}

export function buildSharedStyles(theme: PdfTheme) {
  return StyleSheet.create({
    page: {
      fontFamily: 'Inter',
      fontSize: 9.5,
      color: theme.bodyText,
      paddingBottom: 40,
    },
    section: { marginTop: 14, paddingHorizontal: 32 },
    sectionTitle: {
      fontFamily: 'Inter',
      fontWeight: 700,
      fontSize: theme.sectionTitleSize,
      letterSpacing: 1.4,
      textTransform: 'uppercase',
      color: theme.bodyText,
      marginBottom: 6,
    },
    itemRow: { marginBottom: 8 },
    itemTitle: { fontFamily: 'Inter', fontWeight: 700, fontSize: 10 },
    itemSub: { color: theme.mutedText, marginTop: 1 },
    itemMeta: { color: theme.mutedText, fontSize: 8.5, marginTop: 1 },
    itemDescription: { marginTop: 2, lineHeight: 1.4 },
    link: { color: theme.accent, textDecoration: 'none' },
    contactRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 10, marginTop: 4 },
    contactItem: { color: theme.bodyText, textDecoration: 'none', fontSize: 9 },
    footer: {
      position: 'absolute',
      bottom: 18,
      left: 0,
      right: 0,
      textAlign: 'center',
      fontSize: 8,
      color: theme.mutedText,
      letterSpacing: 0.5,
    },
  });
}

export function PdfSection({ title, styles, children }: { title: string; styles: PdfStyles; children: ReactNode }) {
  return (
    <View style={styles.section} wrap>
      <Text style={styles.sectionTitle}>{title}</Text>
      {children}
    </View>
  );
}

export function PdfFooter({ styles, page }: { styles: PdfStyles; page: number; maxPages?: number }) {
  return (
    <Text style={styles.footer} fixed>
      {PDF_FOOTER_TEXT}{' '}
      <Text render={() => `· ${page}`} />
    </Text>
  );
}

export function ExperienceList({ experience, styles }: { experience: PdfLayoutProps['experience']; styles: PdfStyles }) {
  return (
    <>
      {experience.map((item, index) => (
        <View key={`${item.company}-${item.role}-${index}`} style={styles.itemRow} wrap={false}>
          <Text style={styles.itemTitle}>{item.role}</Text>
          <Text style={styles.itemSub}>
            {item.company}
            {item.location ? ` · ${item.location}` : ''}
          </Text>
          <Text style={styles.itemMeta}>
            {dateRange(item.start_date, item.end_date, item.is_current)}
          </Text>
          {item.description ? <Text style={styles.itemDescription}>{item.description}</Text> : null}
        </View>
      ))}
    </>
  );
}

export function EducationList({ education, styles }: { education: PdfLayoutProps['education']; styles: PdfStyles }) {
  return (
    <>
      {education.map((item, index) => (
        <View key={`${item.institution}-${item.level}-${index}`} style={styles.itemRow} wrap={false}>
          <Text style={styles.itemTitle}>
            {item.level}
            {item.field_of_study ? ` · ${item.field_of_study}` : ''}
          </Text>
          <Text style={styles.itemSub}>{item.institution}</Text>
          {item.year_of_passing || item.grade_or_percentage ? (
            <Text style={styles.itemMeta}>
              {[item.year_of_passing, item.grade_or_percentage].filter(Boolean).join(' · ')}
            </Text>
          ) : null}
        </View>
      ))}
    </>
  );
}

export function SocialLinksRow({ socialLinks, styles }: { socialLinks: TemplateSocialLink[]; styles: PdfStyles }) {
  return (
    <View style={styles.contactRow}>
      {socialLinks.map((link) => {
        const href = socialHref(link.platform, link.handle);
        if (!href) return null;
        return (
          <Link key={`${link.platform}-${link.handle}`} style={styles.contactItem} src={href}>
            {link.platform}: {link.handle}
          </Link>
        );
      })}
    </View>
  );
}

export function ContactRow({ profile, styles }: { profile: PdfProfileData; styles: PdfStyles }) {
  return (
    <View style={styles.contactRow}>
      {profile.phone ? (
        <Link style={styles.contactItem} src={`tel:${profile.phone}`}>
          {profile.phone}
        </Link>
      ) : null}
      {profile.email ? (
        <Link style={styles.contactItem} src={`mailto:${profile.email}`}>
          {profile.email}
        </Link>
      ) : null}
      {profile.website ? (
        <Link style={styles.contactItem} src={profile.website.startsWith('http') ? profile.website : `https://${profile.website}`}>
          {profile.website.replace(/^https?:\/\//, '')}
        </Link>
      ) : null}
      {profile.city || profile.country ? (
        <Text style={styles.contactItem}>{[profile.city, profile.country].filter(Boolean).join(', ')}</Text>
      ) : null}
    </View>
  );
}

function dateRange(start: string | null | undefined, end: string | null | undefined, isCurrent: boolean): string {
  const from = dateLabel(start);
  const to = isCurrent ? 'Present' : dateLabel(end);
  return [from, to].filter(Boolean).join(' – ');
}
