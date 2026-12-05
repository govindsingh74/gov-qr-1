import { Document, Page, Text, View, Image, StyleSheet } from '@react-pdf/renderer';
import type { PdfLayoutProps } from './parts';
import { ContactRow, EducationList, ExperienceList, PdfFooter, PdfSection, SocialLinksRow, buildSharedStyles } from './parts';
import { truncate } from './shared';

// Creative: bold lime block on a dark band with rounded, playful sections.
const theme: PdfLayoutProps['theme'] = {
  accent: '#65a30d',
  headerBg: '#0d0d0d',
  headerText: '#ffffff',
  bodyText: '#111111',
  mutedText: '#4b5563',
  divider: '#e5e7eb',
  sectionTitleSize: 11,
  nameSize: 24,
};

const styles = StyleSheet.create({
  ...buildSharedStyles(theme),
  header: {
    backgroundColor: theme.headerBg,
    padding: 30,
    paddingBottom: 40,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 20,
  },
  photo: {
    width: 84,
    height: 84,
    borderRadius: 42,
    borderWidth: 4,
    borderColor: '#c9f03d',
  },
  initials: {
    width: 84,
    height: 84,
    borderRadius: 42,
    backgroundColor: '#c9f03d',
    color: '#0d0d0d',
    fontFamily: 'Inter',
    fontWeight: 700,
    fontSize: 32,
    textAlign: 'center',
    paddingTop: 21,
  },
  name: { fontFamily: 'Inter', fontWeight: 700, fontSize: theme.nameSize, color: theme.headerText },
  headline: { fontSize: 10.5, color: '#c9f03d', marginTop: 4, fontWeight: 700 },
  band: {
    marginHorizontal: 32,
    marginTop: -24,
    marginBottom: 4,
    borderRadius: 10,
    backgroundColor: '#ecfccb',
    padding: 14,
  },
  chip: {
    backgroundColor: '#f7fee7',
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#d9f99d',
    paddingHorizontal: 10,
    paddingVertical: 6,
    marginRight: 6,
    marginTop: 4,
    fontSize: 9,
    color: '#365314',
  },
  chipRow: { flexDirection: 'row', flexWrap: 'wrap' },
  sectionTitle: {
    fontFamily: 'Inter',
    fontWeight: 700,
    fontSize: theme.sectionTitleSize,
    letterSpacing: 1.2,
    textTransform: 'uppercase',
    color: theme.accent,
    marginBottom: 6,
  },
  itemTitle: { fontFamily: 'Inter', fontWeight: 700, fontSize: 10, color: '#1f2937' },
});

export default function CreativePdfLayout({ profile, socialLinks, education, experience }: PdfLayoutProps) {
  const initial = profile.full_name?.charAt(0).toUpperCase() || 'B';

  return (
    <Document>
      <Page size="A4" style={styles.page}>
        <View style={styles.header} fixed>
          {profile.photoUrl ? (
            <Image style={styles.photo} src={profile.photoUrl} />
          ) : (
            <Text style={styles.initials}>{initial}</Text>
          )}
          <View>
            <Text style={styles.name}>{profile.full_name || 'Your name'}</Text>
            {profile.headline ? <Text style={styles.headline}>{profile.headline}</Text> : null}
          </View>
        </View>

        <View style={styles.band}>
          <ContactRow profile={profile} styles={styles} />
          {socialLinks.length > 0 ? <SocialLinksRow socialLinks={socialLinks} styles={styles} /> : null}
        </View>

        {profile.about ? (
          <PdfSection title="About me" styles={styles}>
            <Text style={styles.itemDescription}>{truncate(profile.about)}</Text>
          </PdfSection>
        ) : null}

        {experience.length > 0 ? (
          <PdfSection title="What I've done" styles={styles}>
            <ExperienceList experience={experience} styles={styles} />
          </PdfSection>
        ) : null}

        {education.length > 0 ? (
          <PdfSection title="Where I studied" styles={styles}>
            <EducationList education={education} styles={styles} />
          </PdfSection>
        ) : null}

        <PdfFooter styles={styles} page={1} />
      </Page>
    </Document>
  );
}
