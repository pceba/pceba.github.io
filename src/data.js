/**
 * Portfolio content for Pablo Ceballos Arenas.
 *
 * Plain ES module: no imports, no dependencies, all copy in English.
 * Image and logo paths are relative to the site root.
 */

/** Global contact details and identity. */
export const SITE_CONFIG = {
  name: 'Pablo Ceballos',
  githubUrl: 'https://github.com/pceba',
  linkedinUrl: 'https://www.linkedin.com/in/pablo-ceballos-arenas/',
  email: 'pablo.ceballos.a@gmail.com',
};

/**
 * Polaroids hanging on the upper garland.
 * `fallbackKind` selects a generated placeholder if `src` is missing.
 */
export const HANGING_PHOTOS = [
  { src: 'assets/img/campus-cunef.jpg', fallbackKind: 'madrid', caption: "Madrid '22" },
  { src: 'assets/img/club-intro-session.jpg', fallbackKind: 'court', caption: 'Consulting Club' },
  { src: 'assets/img/campus-cologne.jpg', fallbackKind: 'koln', caption: "Köln '24" },
  { src: 'assets/img/club-executive-panel.jpg', fallbackKind: 'arena', caption: 'Alumni Panel' },
  { src: 'assets/img/campus-smu.jpg', fallbackKind: 'singapore', caption: "Singapore '26" },
  { src: 'assets/img/club-kearney-visit.jpg', fallbackKind: 'team', caption: 'Kearney Visit' },
];

/** Framed photos on the right wall. */
export const FRAMED_PHOTOS = [
  { src: 'assets/img/club-bcg.jpg', fallbackKind: 'arena', caption: 'BCG Session' },
];

/**
 * Featured projects.
 * Shape: [{ id, name, subtitle, description, highlights, stack, logo, url, urlLabel, ctaLabel, photos }]
 */
export const PROJECTS_DATA = [
  {
    id: 'path',
    name: 'Path',
    subtitle: 'Free career guide in Spanish for university students',
    description:
      'Covers consulting, investment banking, Big Law, private equity, data science, AI, and entrepreneurship in Spain, with verified industry guides, official job APIs, and a CV matcher that runs on-device in Rust/WebAssembly.',
    highlights: ['300+ cited claims', 'Rust & WASM matcher', 'Spanish uni guide'],
    stack: ['Next.js 16', 'TypeScript', 'Rust / WASM', 'Supabase'],
    logo: 'assets/logos/path-logo.svg',
    url: 'https://pathcareers.app',
    urlLabel: 'pathcareers.app ↗',
    ctaLabel: 'Open pathcareers.app',
    photos: [],
  },
  {
    id: 'daimiel',
    name: 'Daimiel',
    subtitle: 'Real-time NBA morning voice agent & analytics studio',
    description:
      'Combines live ESPN ETL, DuckDB SQL analytics (Four Factors, 5-game rolling form, clutch runs), Hybrid RAG, Whisper roster biasing, barge-in, a numeric grounding verifier, and reproducible evals.',
    highlights: ['$0 full stack', '37×4 evals', 'Live ESPN + DuckDB'],
    stack: ['Python', 'FastAPI', 'DuckDB', 'Hybrid RAG', 'WebSockets'],
    logo: 'assets/logos/daimiel-logo.png',
    url: 'https://github.com/pceba/nba-agent',
    urlLabel: 'GitHub ↗',
    ctaLabel: 'Explore on GitHub',
    photos: [],
  },
  {
    id: 'beacon',
    name: 'Beacon',
    subtitle: 'Personal OS for Android & Web with voice AI',
    description:
      'Brings together habits, live workout tracking with progressive overload suggestions, nutrition label scanning, calendar, and Notion-style projects, with Push-to-Talk voice AI and a remote Claude MCP connector.',
    highlights: ['Android & Web', 'Push-to-Talk AI', 'Remote Claude MCP'],
    stack: ['React Native', 'Expo', 'TypeScript', 'Supabase', 'MCP'],
    logo: 'assets/logos/beacon-logo.png',
    url: 'https://github.com/pceba/Beacon',
    urlLabel: 'GitHub ↗',
    ctaLabel: 'Explore on GitHub',
    photos: [],
  },
  {
    id: 'club',
    name: 'CUNEF Consulting Club',
    subtitle: 'Student-led strategy consulting community at CUNEF',
    description:
      'Founded in September 2025 so students at CUNEF could discover strategy consulting early enough to prepare properly. Today the community has grown past 400+ members with firm office visits, alumni round-tables, a case-framework library, and interview practice groups.',
    highlights: ['Founder & President', '400+ members', 'Founded 2025'],
    stack: ['Strategy Consulting', 'Firm Visits', 'Alumni Panels', 'Case Prep'],
    logo: 'assets/logos/cunef.png',
    url: null,
    urlLabel: null,
    ctaLabel: null,
    photos: [
      { src: 'assets/img/club-executive-panel.jpg', caption: 'Alumni consultants round-table' },
      { src: 'assets/img/club-intro-session.jpg', caption: 'Introductory session at CUNEF' },
    ],
  },
];

/** My Story content: the journey milestones, then the personal side. */
export const STORY_DATA = {
  /**
   * Milestones in chronological order.
   * Shape: { year, period, title, role, category, city, logo?, figure?, note?, points?, photos? }
   *   category: 'work' | 'study' | 'club' (drives the filter)
   *   city:     'madrid' | 'cologne' | 'singapore' (where the globe flies)
   */
  journey: [
    {
      year: '2022',
      period: '2022 – 2027',
      title: 'CUNEF',
      role: 'Double Degree in Computer Science & Business',
      category: 'study',
      city: 'madrid',
      logo: 'assets/logos/cunef.png',
      figure: { value: '7.84', label: '/ 10 GPA' },
      photos: [{ src: 'assets/img/campus-cunef.jpg', caption: 'CUNEF campus, Madrid' }],
    },
    {
      year: '2024',
      period: 'Fall 2024',
      title: 'CBS International Business School',
      role: 'Exchange semester',
      category: 'study',
      city: 'cologne',
      logo: 'assets/logos/cbs.png',
      figure: { value: '91', label: '/ 100 grade' },
      photos: [{ src: 'assets/img/campus-cologne.jpg', caption: 'Cologne, Germany' }],
    },
    {
      year: '2025',
      period: 'Jun – Jul 2025',
      title: 'Kearney',
      role: 'Business Analyst Intern',
      category: 'work',
      city: 'madrid',
      logo: 'assets/logos/kearney.svg',
      figure: { value: '150+', label: 'carriers segmented' },
      points: [
        'Contributed to the commercialisation of B2B road-freight logistics software',
        'Conducted 5+ C-suite interviews',
      ],
    },
    {
      year: '2025',
      period: 'Since Sep 2025',
      title: 'CUNEF Consulting Club',
      role: 'Founder & President',
      category: 'club',
      city: 'madrid',
      logo: 'assets/logos/cunef.png',
      figure: { value: '400+', label: 'members' },
      note: 'Firm office visits, alumni panels, and case prep, so students discover consulting early enough to prepare properly.',
      photos: [
        { src: 'assets/img/club-executive-panel.jpg', caption: 'Alumni consultants round-table' },
        { src: 'assets/img/club-kearney-visit.jpg', caption: 'Kearney office visit' },
        { src: 'assets/img/club-bcg.jpg', caption: 'BCG session' },
      ],
    },
    {
      year: '2026',
      period: 'Jun – Jul 2026',
      title: 'Oliver Wyman',
      role: 'Data & Analytics Intern',
      category: 'work',
      city: 'madrid',
      logo: 'assets/logos/oliver-wyman.svg',
      figure: { value: '6 weeks', label: 'solo build' },
      points: [
        'Built an internal Streamlit credit risk app solo with Codex',
        'Demoed the tool to principals and partners, iterating directly on their feedback',
        'Delivered CCF data quality checks for a Tier-1 German bank',
      ],
    },
    {
      year: '2026',
      period: 'Fall 2026',
      title: 'Singapore Management University',
      role: 'Exchange semester',
      category: 'study',
      city: 'singapore',
      logo: 'assets/logos/smu.png',
      note: 'Financial Analytics in Python, Data Analytics with R, and Digital Business.',
      photos: [{ src: 'assets/img/campus-smu.jpg', caption: 'SMU campus, Singapore' }],
    },
    {
      year: '2027',
      period: 'May 2027',
      title: 'Graduation',
      role: 'Back at CUNEF',
      category: 'study',
      city: 'madrid',
      logo: 'assets/logos/cunef.png',
      note: 'Computer Science thesis focused on machine learning, AI, and neural networks.',
    },
  ],

  /** Personal notes, core stack, and languages. */
  offCourt: {
    notes: [
      {
        title: 'Four seasons as captain',
        text: 'I have played competitive federated basketball for years and was **team captain for 4 seasons**, which taught me more about staying calm under pressure and bringing people together than any textbook. I also follow the NBA obsessively, from playoff adjustments to roster construction, which is what pushed me to build Daimiel in the first place.',
      },
      {
        title: 'How things are built',
        text: 'Away from the court, I am curious about **how the world works and how things are built**. I follow global economics and personal investing, get outdoors whenever I can, and catch up with friends in Madrid, Cologne, or wherever the semester takes me.',
      },
      {
        title: 'Giving back',
        text: 'Over three years I **tutored high-school students one-on-one for Spain\'s EVAU exams**, and every single one passed and raised their grades. I have also volunteered at nursing homes, which is always a good reminder to slow down and listen.',
      },
    ],
    coreStack: [
      'Python',
      'PyTorch',
      'Scikit-learn',
      'Pandas',
      'NumPy',
      'Streamlit',
      'OpenAI API',
      'SQL',
      'R',
      'C++',
      'TypeScript',
      'Git',
    ],
    languages: ['Spanish (native)', 'English (IELTS Academic 8.0, C2)'],
  },
};
