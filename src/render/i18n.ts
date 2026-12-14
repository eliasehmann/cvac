import type { Lang, SectionType } from '../spec/index.ts';

/** The words a page needs in each language. A new language goes in `langs` in src/spec/cv.ts and here. */
interface Words {
  present: string;
  native: string;
  /** The short word after a number of years or months, such as "2 yr". */
  year: string | ((n: number) => string);
  month: string | ((n: number) => string);
  titles: Record<SectionType, string>;
}
const words: Record<Lang, Words> = {
  en: {
    present: 'present',
    native: 'Native',
    year: 'yr',
    month: 'mo',
    titles: {
      experience: 'Experience',
      education: 'Education',
      projects: 'Projects',
      timeline: 'Timeline',
      skills: 'Skills',
      languages: 'Languages',
      certificates: 'Certificates',
      list: 'More',
      interests: 'Interests',
      repositories: 'Open source',
      stats: 'In numbers',
      shares: 'My time',
      sliders: 'How I work',
      profile: 'Profile',
      quote: 'Quote',
    },
  },
  de: {
    present: 'heute',
    native: 'Muttersprache',
    year: 'J.',
    month: 'M.',
    titles: {
      experience: 'Berufliche Laufbahn',
      education: 'Ausbildung',
      projects: 'Projekte',
      timeline: 'Zeitachse',
      skills: 'Kenntnisse',
      languages: 'Sprachen',
      certificates: 'Zertifikate',
      list: 'Weiteres',
      interests: 'Interessen',
      repositories: 'Open Source',
      stats: 'In Zahlen',
      shares: 'Meine Zeit',
      sliders: 'Arbeitsweise',
      profile: 'Profil',
      quote: 'Zitat',
    },
  },
  fr: {
    present: "aujourd'hui",
    native: 'Langue maternelle',
    year: n => (n > 1 ? 'ans' : 'an'),
    month: 'mois',
    titles: {
      experience: 'Expérience professionnelle',
      education: 'Formation',
      projects: 'Projets',
      timeline: 'Parcours',
      skills: 'Compétences',
      languages: 'Langues',
      certificates: 'Certifications',
      list: 'Divers',
      interests: "Centres d'intérêt",
      repositories: 'Open source',
      stats: 'En chiffres',
      shares: 'Mon temps',
      sliders: 'Ma façon de travailler',
      profile: 'Profil',
      quote: 'Citation',
    },
  },
  es: {
    present: 'actualidad',
    native: 'Nativo',
    year: n => (n > 1 ? 'años' : 'año'),
    month: n => (n > 1 ? 'meses' : 'mes'),
    titles: {
      experience: 'Experiencia profesional',
      education: 'Formación',
      projects: 'Proyectos',
      timeline: 'Trayectoria',
      skills: 'Habilidades',
      languages: 'Idiomas',
      certificates: 'Certificados',
      list: 'Otros',
      interests: 'Intereses',
      repositories: 'Código abierto',
      stats: 'En cifras',
      shares: 'Mi tiempo',
      sliders: 'Cómo trabajo',
      profile: 'Perfil',
      quote: 'Cita',
    },
  },
};
export const t = (lang: Lang) => words[lang];
/** A number of years or months with its word, such as "2 yr" or "2 ans". */
export const count = (n: number, word: Words['year']) => `${n} ${typeof word === 'string' ? word : word(n)}`;

export const defaultIcons: Record<SectionType, string> = {
  experience: 'briefcase',
  education: 'graduation-cap',
  projects: 'folder',
  timeline: 'history',
  skills: 'cpu',
  languages: 'languages',
  certificates: 'award',
  list: 'list',
  interests: 'heart',
  repositories: 'git-branch',
  stats: 'chart-no-axes-column',
  shares: 'clock',
  sliders: 'sliders-horizontal',
  profile: 'user',
  quote: 'quote',
};
