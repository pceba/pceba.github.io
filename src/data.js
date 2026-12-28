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
      'Free career guide in Spanish for university students in Spain targeting consulting, investment banking, Big Law, private equity, data science, AI, and entrepreneurship. Features verified industry guides (300+ cited claims), official job APIs, and an on-device Rust/WebAssembly CV matcher.',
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
      'Real-time streaming NBA voice agent on a $0 stack combining live ESPN ETL, DuckDB SQL analytics (Four Factors, 5-game rolling form, clutch runs), Hybrid RAG, Whisper roster biasing, barge-in, a numeric grounding verifier, and 37×4 reproducible evals.',
    highlights: ['$0 full stack', '37x4 evals', 'Live ESPN + DuckDB'],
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
      'Personal OS for Android and Web unifying habits, live workout tracking with progressive overload suggestions, nutrition label scanning, calendar, and Notion-style projects, backed by Push-to-Talk voice AI and a remote Claude MCP connector.',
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

/**
 * Story section content, one entry per tab:
 * Timeline, Experience, Education, Off the Court.
 */
export const STORY_DATA = {
  /** Shape: [{ year, title, subtitle, category, city, note }] */
  timeline: [
    {
      year: '2022',
      title: 'CUNEF, Madrid',
      subtitle: 'Double degree, 2022',
      category: 'study',
      city: 'madrid',
      note: 'Started the Double Degree in Computer Science and Business Administration at CUNEF in Madrid (Sep 2022).',
    },
    {
      year: '2024',
      title: 'Cologne',
      subtitle: 'CBS exchange, 2024',
      category: 'study',
      city: 'cologne',
      note: 'Exchange semester at CBS International Business School in Cologne (Fall 2024), finishing with a 91/100 academic score.',
    },
    {
      year: '2025',
      title: 'Kearney',
      subtitle: 'BA intern, 2025',
      category: 'work',
      city: 'madrid',
      note: 'Business Analyst Intern at Kearney (Summer 2025): B2B logistics software commercialisation, 5+ C-suite interviews, and 150+ carriers segmented.',
    },
    {
      year: '2025',
      title: 'Consulting Club',
      subtitle: 'Founded, 2025',
      category: 'club',
      city: 'madrid',
      note: 'Founded the CUNEF Consulting Club (Sep 2025), growing the community past 400+ members with firm events, alumni panels, and case prep.',
    },
    {
      year: '2026',
      title: 'Oliver Wyman',
      subtitle: 'D&A intern, 2026',
      category: 'work',
      city: 'madrid',
      note: 'Data & Analytics Intern at Oliver Wyman (Summer 2026): built an internal credit risk Streamlit app solo in 6 weeks with Codex, plus Tier-1 German bank CCF data checks.',
    },
    {
      year: '2026',
      title: 'Singapore',
      subtitle: 'SMU exchange, now',
      category: 'now',
      city: 'singapore',
      note: 'Exchange semester at Singapore Management University (Fall 2026): Financial Analytics in Python, Data Analytics with R, and Digital Business.',
    },
    {
      year: '2027',
      title: 'Graduation',
      subtitle: 'May 2027',
      category: 'study',
      city: 'madrid',
      note: 'Graduating from CUNEF in May 2027 with a Computer Science thesis focused on machine learning, AI, and neural networks.',
    },
  ],

  /** Shape: [{ company, role, period, location, logo, highlights }] */
  experience: [
    {
      company: 'Oliver Wyman',
      role: 'Data & Analytics Intern',
      period: 'Jun – Jul 2026',
      location: 'Madrid',
      logo: 'assets/logos/oliver-wyman.svg',
      highlights: [
        'Built an internal Streamlit credit risk app solo in 6 weeks with Codex',
        'Demoed the tool to principals and partners, iterating directly on their feedback',
        'Delivered CCF data quality checks for a Tier-1 German bank',
      ],
    },
    {
      company: 'Kearney',
      role: 'Business Analyst Intern',
      period: 'Jun – Jul 2025',
      location: 'Madrid',
      logo: 'assets/logos/kearney.svg',
      highlights: [
        'Contributed to the commercialisation of B2B road-freight logistics software',
        'Conducted 5+ C-suite interviews',
        'Segmented 150+ carriers',
      ],
    },
  ],

  /** Shape: [{ school, location, period, program, grade, logo, photo, courses }] */
  education: [
    {
      school: 'CUNEF',
      location: 'Madrid',
      period: '2022 – 2027',
      program: 'Double Degree in Computer Science & Business',
      grade: '7.84/10 GPA',
      logo: 'assets/logos/cunef.png',
      photo: 'assets/img/campus-cunef.jpg',
      courses: [],
    },
    {
      school: 'CBS',
      location: 'Cologne',
      period: 'Fall 2024',
      program: 'Exchange semester',
      grade: '91/100',
      logo: 'assets/logos/cbs.png',
      photo: 'assets/img/campus-cologne.jpg',
      courses: [],
    },
    {
      school: 'SMU',
      location: 'Singapore',
      period: 'Fall 2026',
      program: 'Exchange semester',
      grade: null,
      logo: 'assets/logos/smu.png',
      photo: 'assets/img/campus-smu.jpg',
      courses: ['Financial Analytics in Python', 'Data Analytics with R', 'Digital Business'],
    },
  ],

  /** Personal narrative, core stack, and languages. */
  offCourt: {
    paragraphs: [
      'Outside of work and classes, **basketball is a huge part of who I am**. I have played competitive federated basketball for years and served as **team captain for 4 seasons**, which taught me more about staying calm under pressure and bringing people together than any textbook. I also follow the NBA obsessively, from playoff adjustments to roster construction, which is what pushed me to build Daimiel in the first place.',
      'Away from the court, I am genuinely curious about **how the world works and how things are built**. I spend a lot of time following global economics and personal investing, getting outdoors whenever I can, and catching up with friends in Madrid, Cologne, or wherever the semester takes me.',
      'I also care a lot about giving back when I have the time. Over three years I **tutored high-school students one-on-one for Spain\'s EVAU exams**, and every single one passed and raised their grades. I have also spent time volunteering at nursing homes, which is always a good reminder to slow down and listen.',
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
