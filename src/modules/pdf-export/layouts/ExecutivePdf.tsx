import { Document, Page, Text, View, Image, StyleSheet } from '@react-pdf/renderer';
import type { PdfLayoutProps } from './parts';
import { ContactRow, EducationList, ExperienceList, PdfFooter, PdfSection, SocialLinksRow, buildSharedStyles } from './parts';
import { truncate } from './shared';

// Executive: deep charcoal header with a gold accent and confident spacing.
const theme: PdfLayoutProps['theme'] = {
  accent: '#a16207',
  headerBg: '#1c1917',
  headerText: '#fafaf9',
  bodyText: '#1c1917',
  mutedText: '#57534e',
  divider: '#e7e5e4',
  sectionTitleSize: 10,
  nameSize: 23,
};

const styles = StyleSheet.create({
  ...buildSharedStyles(theme),
  header: {
    backgroundColor: theme.headerBg,
    color: theme.headerText,
    padding: 30,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 20,
    borderBottomWidth: 3,
    borderBottomColor: theme.accent,
  },
  photo: { width: 72, height: 72, borderRadius: 6 },
  initials: {
    width: 72,
    height: 72,
    borderRadius: 6,
    backgroundColor: theme.accent,
    color: '#ffffff',
    fontFamily: 'Inter',
    fontWeight: 700,
    fontSize: 28,
    textAlign: 'center',
    paddingTop: 17,
  },
  name: { fontFamily: 'Inter', fontWeight: 700, fontSize: theme.nameSize, color: theme.headerText },
  headline: { fontSize: 10.5, color: '#d6d3d1', marginTop: 4 },
  role: { fontFamily: 'Inter', fontWeight: 700, color: theme.accent },
  divider: { borderBottomWidth: 1, borderBottomColor: theme.divider, marginHorizontal: 32, marginTop: 2 },
});

export default function ExecutivePdfLayout({ profile, socialLinks, education, experience }: PdfLayoutProps) {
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

        <PdfSection title="Contact" styles={styles}>
          <ContactRow profile={profile} styles={styles} />
          <SocialLinksRow socialLinks={socialLinks} styles={styles} />
        </PdfSection>
        <View style={styles.divider} />

        {profile.about ? (
          <>
            <PdfSection title="Executive summary" styles={styles}>
              <Text style={styles.itemDescription}>{truncate(profile.about)}</Text>
            </PdfSection>
            <View style={styles.divider} />
          </>
        ) : null}

        {experience.length > 0 ? (
          <>
            <PdfSection title="Career history" styles={styles}>
              <ExperienceList experience={experience} styles={styles} />
            </PdfSection>
            <View style={styles.divider} />
          </>
        ) : null}

        {education.length > 0 ? (
          <PdfSection title="Education" styles={styles}>
            <EducationList education={education} styles={styles} />
          </PdfSection>
        ) : null}

        <PdfFooter styles={styles} page={1} />
      </Page>
    </Document>
  );
}
