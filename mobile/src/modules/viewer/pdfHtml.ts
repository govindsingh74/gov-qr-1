import type { SharedProfile } from './profileData';
import { socialUrl } from './profileData';

function escapeHtml(value: string | null | undefined): string {
  if (!value) return '';
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function section(title: string, bodyHtml: string): string {
  if (!bodyHtml) return '';
  return `<h2>${escapeHtml(title)}</h2>${bodyHtml}`;
}

function experienceRows(profile: SharedProfile): string {
  return profile.work_experience
    .map(
      (item) =>
        `<div class="entry"><b>${escapeHtml(item.role)}</b> · ${escapeHtml(item.company)}` +
        `${item.location ? ` — ${escapeHtml(item.location)}` : ''}` +
        `<div class="muted">${escapeHtml(item.start_date ?? '')}${item.is_current ? ' – present' : item.end_date ? ` – ${escapeHtml(item.end_date)}` : ''}</div>` +
        `${item.description ? `<div>${escapeHtml(item.description)}</div>` : ''}</div>`,
    )
    .join('');
}

function educationRows(profile: SharedProfile): string {
  return profile.education
    .map(
      (item) =>
        `<div class="entry"><b>${escapeHtml(item.level)}</b> · ${escapeHtml(item.institution)}` +
        `${item.field_of_study ? ` — ${escapeHtml(item.field_of_study)}` : ''}` +
        `${item.year_of_passing ? `<div class="muted">${escapeHtml(String(item.year_of_passing))}</div>` : ''}` +
        `${item.grade_or_percentage ? `<div class="muted">${escapeHtml(item.grade_or_percentage)}</div>` : ''}</div>`,
    )
    .join('');
}

function socialRows(profile: SharedProfile): string {
  return profile.social_links
    .map((link) => {
      const url = socialUrl(link);
      if (!url) return '';
      return `<li><a href="${escapeHtml(url)}">${escapeHtml(link.platform)}: ${escapeHtml(link.handle)}</a></li>`;
    })
    .join('');
}

// System fonts only and a single column keep the generated PDF small (aim < 300 KB).
export function buildProfileHtml(profile: SharedProfile): string {
  const name = escapeHtml(profile.full_name) || 'BioQR profile';
  const showEmail = profile.level !== 'contact' && profile.email;
  const showAddress = profile.level === 'full_resume' && profile.address;

  return `<!DOCTYPE html><html><head><meta charset="utf-8"><style>
    body { font-family: sans-serif; color: #111; margin: 28px; font-size: 12px; line-height: 1.5; }
    .photo { width: 90px; height: 90px; border-radius: 45px; object-fit: cover; float: right; }
    h1 { font-size: 22px; margin: 0 0 4px; }
    h2 { font-size: 14px; margin: 18px 0 6px; border-bottom: 1px solid #ddd; padding-bottom: 3px; }
    .muted { color: #666; font-size: 11px; }
    .entry { margin-bottom: 8px; }
    a { color: #111; text-decoration: none; font-weight: 600; }
    .footer { margin-top: 24px; color: #999; font-size: 10px; text-align: center; }
    ul { margin: 4px 0; padding-left: 18px; }
  </style></head><body>
    ${profile.photo_url ? `<img class="photo" src="${escapeHtml(profile.photo_url)}" />` : ''}
    <h1>${name}</h1>
    ${profile.headline ? `<div class="muted">${escapeHtml(profile.headline)}</div>` : ''}
    <div style="margin-top:8px">
      ${profile.phone ? `<div><a href="tel:${escapeHtml(profile.phone)}">${escapeHtml(profile.phone)}</a></div>` : ''}
      ${showEmail ? `<div><a href="mailto:${escapeHtml(profile.email ?? '')}">${escapeHtml(profile.email ?? '')}</a></div>` : ''}
      ${profile.city ? `<div class="muted">${escapeHtml(profile.city)}${profile.country ? `, ${escapeHtml(profile.country)}` : ''}</div>` : ''}
      ${showAddress ? `<div class="muted">${escapeHtml(profile.address ?? '')}</div>` : ''}
    </div>
    ${section('About', profile.about && profile.level !== 'contact' ? `<div>${escapeHtml(profile.about)}</div>` : '')}
    ${section('Links', `<ul>${socialRows(profile)}</ul>`)}
    ${section('Work experience', experienceRows(profile))}
    ${section('Education', educationRows(profile))}
    <div class="footer">Shared via BioQR</div>
  </body></html>`;
}

export function pdfFileName(fullName: string | null): string {
  const base = (fullName?.trim() || 'Profile').replace(/[^A-Za-z0-9]+/g, '_');
  return `${base}_Resume.pdf`;
}
