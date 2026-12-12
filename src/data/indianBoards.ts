import type { AcademicStream, ClassLevel } from '../types';

export const STREAM_OPTIONS: Array<{
  id: AcademicStream;
  label: string;
  shortLabel: string;
  description: string;
  examTarget: string;
}> = [
  {
    id: 'MPC',
    label: 'MPC (Maths, Physics, Chemistry)',
    shortLabel: 'MPC',
    description: 'JEE Main/Advanced + Maths 1A/1B or 2A/2B & State/CBSE Boards',
    examTarget: 'JEE & MPC Boards',
  },
  {
    id: 'BiPC',
    label: 'BiPC (Biology, Physics, Chemistry)',
    shortLabel: 'BiPC',
    description: 'NEET UG + Botany, Zoology, Physics & Chemistry Blueprints',
    examTarget: 'NEET & BiPC Boards',
  },
  {
    id: 'Commerce',
    label: 'Commerce / Arts (MEC / CEC)',
    shortLabel: 'Commerce / Arts',
    description: 'Accountancy, Economics, Business Studies / Commerce & CUET Prep',
    examTarget: 'CUET & Commerce Boards',
  },
];

export const INDIAN_STATES = [
  'Telangana',
  'Andhra Pradesh',
  'Maharashtra',
  'Karnataka',
  'Tamil Nadu',
  'Kerala',
  'Uttar Pradesh',
  'Madhya Pradesh',
  'Rajasthan',
  'Gujarat',
  'West Bengal',
  'Bihar',
  'Odisha',
  'Punjab',
  'Haryana',
  'Delhi',
  'Assam',
  'Jharkhand',
  'Chhattisgarh',
] as const;

export type IndianStateName = (typeof INDIAN_STATES)[number];

export type CanonicalBoardType = 'STATE_BOARD' | 'CBSE' | 'ICSE';

export const BOARD_OPTIONS: Array<{
  id: CanonicalBoardType;
  label: string;
  shortLabel: string;
  description: string;
}> = [
  {
    id: 'STATE_BOARD',
    label: 'State Board (SCERT / SSC / SSLC / IPE)',
    shortLabel: 'State Board',
    description: 'SCERT, SSC, SSLC, Madhyamik, HSE & Intermediate blueprints',
  },
  {
    id: 'CBSE',
    label: 'CBSE (NCERT)',
    shortLabel: 'CBSE',
    description: 'NCERT curriculum, Case Study & Competency papers',
  },
  {
    id: 'ICSE',
    label: 'ICSE / ISC',
    shortLabel: 'ICSE / ISC',
    description: 'CISCE Section A/B papers & detailed analytical answers',
  },
];

export const CLASS_LEVELS: ClassLevel[] = [
  '1',
  '2',
  '3',
  '4',
  '5',
  '6',
  '7',
  '8',
  '9',
  '10',
  '11',
  '12',
];

export type AcademicMode = 'primary' | 'foundation' | 'senior';

export function getAcademicMode(classLevel?: string | null): AcademicMode {
  const num = Number(classLevel || '11');
  if (num >= 1 && num <= 5) return 'primary';
  if (num >= 6 && num <= 10) return 'foundation';
  return 'senior';
}

export function getStateBoardLabel(stateName: string): string {
  switch (stateName) {
    case 'Telangana':
      return 'TG SCERT / SSC / TSBIE IPE';
    case 'Andhra Pradesh':
      return 'AP SCERT / SSC / BIEAP IPE';
    case 'Maharashtra':
      return 'Maharashtra MSBSHSE (SSC / HSC)';
    case 'Karnataka':
      return 'Karnataka KSEAB (SSLC / PUC)';
    case 'Tamil Nadu':
      return 'Tamil Nadu TNSCERT / DGE';
    case 'Kerala':
      return 'Kerala SCERT / SSLC / DHSE';
    case 'Uttar Pradesh':
      return 'UPMSP (UP Board)';
    case 'Madhya Pradesh':
      return 'MPBSE (MP Board)';
    case 'Rajasthan':
      return 'RBSE (Rajasthan Board)';
    case 'Gujarat':
      return 'GSEB (Gujarat Board)';
    case 'West Bengal':
      return 'WBBSE / WBCHSE';
    case 'Bihar':
      return 'BSEB (Bihar Board)';
    case 'Odisha':
      return 'BSE / CHSE Odisha';
    case 'Punjab':
      return 'PSEB (Punjab Board)';
    case 'Haryana':
      return 'HBSE (Haryana Board)';
    case 'Delhi':
      return 'SCERT Delhi / DoE';
    case 'Assam':
      return 'SEBA / AHSEC Assam';
    case 'Jharkhand':
      return 'JAC (Jharkhand Board)';
    case 'Chhattisgarh':
      return 'CGBSE (Chhattisgarh Board)';
    default:
      return `${stateName} State Board`;
  }
}

export function normalizeCanonicalBoard(rawBoard?: string | null): CanonicalBoardType {
  if (!rawBoard) return 'STATE_BOARD';
  const upper = rawBoard.trim().toUpperCase();
  if (upper === 'CBSE' || upper === 'NCERT') return 'CBSE';
  if (upper === 'ICSE' || upper === 'ISC') return 'ICSE';
  return 'STATE_BOARD';
}

export function normalizeAcademicStream(rawStream?: string | null): AcademicStream {
  if (rawStream === 'BiPC' || rawStream === 'Commerce') return rawStream;
  return 'MPC';
}

export function getBoardDisplayLabel(board: string, stateName: string): string {
  const canonical = normalizeCanonicalBoard(board);
  if (canonical === 'CBSE') return 'CBSE (NCERT)';
  if (canonical === 'ICSE') return 'ICSE / ISC';
  return getStateBoardLabel(stateName);
}

export function getDefaultSubjectsForClass(
  classLevel: ClassLevel,
  board: string,
  stream: AcademicStream = 'MPC'
): string[] {
  const mode = getAcademicMode(classLevel);
  if (mode === 'primary') {
    return ['Mathematics', 'English', 'EVS', 'Hindi'];
  }
  if (mode === 'foundation') {
    return ['Mathematics', 'Physics', 'Chemistry', 'Biology', 'Social Studies', 'English'];
  }
  const canonical = normalizeCanonicalBoard(board);
  if (stream === 'BiPC') {
    return canonical === 'STATE_BOARD'
      ? ['Botany', 'Zoology', 'Physics', 'Chemistry', 'English', 'Sanskrit']
      : ['Botany', 'Zoology', 'Physics', 'Chemistry', 'English'];
  }
  if (stream === 'Commerce') {
    return ['Accountancy', 'Economics', 'Commerce', 'English'];
  }
  if (canonical === 'STATE_BOARD') {
    return classLevel === '12'
      ? ['Maths 2A', 'Maths 2B', 'Physics', 'Chemistry', 'English', 'Sanskrit']
      : ['Maths 1A', 'Maths 1B', 'Physics', 'Chemistry', 'English', 'Sanskrit'];
  }
  return ['Physics', 'Mathematics', 'Chemistry', 'English'];
}

export function getExamTargetForSelection(
  classLevel: ClassLevel,
  board: string,
  stateName: string,
  stream: AcademicStream = 'MPC'
): string {
  const mode = getAcademicMode(classLevel);
  const canonical = normalizeCanonicalBoard(board);
  const boardShort = canonical === 'STATE_BOARD' ? `${stateName} Board` : canonical;
  if (mode === 'primary') return `Class ${classLevel} · Brain Gym & ${boardShort}`;
  if (mode === 'foundation') return `Class ${classLevel} IIT Foundation & ${boardShort}`;
  if (stream === 'BiPC') return `Class ${classLevel} NEET & ${boardShort} BiPC`;
  if (stream === 'Commerce') return `Class ${classLevel} CUET & ${boardShort} Commerce`;
  return `Class ${classLevel} JEE & ${boardShort} MPC`;
}

export function getBottomNavLabels(
  classLevel?: string | null,
  stream?: AcademicStream | string | null
): {
  jeeTabLabel: string;
  jeeSubtitle: string;
  ipeTabLabel: string;
  ipeSubtitle: string;
} {
  const mode = getAcademicMode(classLevel);
  if (mode === 'primary') {
    return {
      jeeTabLabel: 'Brain Gym',
      jeeSubtitle: 'Mental Maths, Logic & Olympiad',
      ipeTabLabel: 'Subjects',
      ipeSubtitle: 'Maths, English, EVS & Hindi',
    };
  }
  if (mode === 'foundation') {
    return {
      jeeTabLabel: 'IIT Foundation',
      jeeSubtitle: 'Class 6–10 PCM & Olympiad',
      ipeTabLabel: 'State / Board',
      ipeSubtitle: 'SCERT, CBSE & ICSE Syllabus',
    };
  }
  const safeStream = normalizeAcademicStream(stream);
  if (safeStream === 'BiPC') {
    return {
      jeeTabLabel: 'NEET Prep',
      jeeSubtitle: 'Botany, Zoology, Physics & Chem',
      ipeTabLabel: 'IPE / Board',
      ipeSubtitle: '8M/4M/2M & Gunshot',
    };
  }
  if (safeStream === 'Commerce') {
    return {
      jeeTabLabel: 'CUET / CA',
      jeeSubtitle: 'Accountancy, Economics & Core',
      ipeTabLabel: 'IPE / Board',
      ipeSubtitle: '10M/5M/2M & Case Studies',
    };
  }
  return {
    jeeTabLabel: 'JEE',
    jeeSubtitle: 'Class 11 & 12 PCM',
    ipeTabLabel: 'IPE / Board',
    ipeSubtitle: '8M/7M/4M/2M & Gunshot',
  };
}

export function makeSyllabusKey(
  stateName: string,
  board: string,
  classLevel: ClassLevel,
  stream: AcademicStream = 'MPC'
): string {
  const canonical = normalizeCanonicalBoard(board);
  const safeState =
    canonical === 'CBSE' || canonical === 'ICSE'
      ? 'all-states'
      : stateName
          .trim()
          .toLowerCase()
          .replace(/[^a-z0-9]+/g, '-')
          .replace(/^-|-$/g, '') || 'telangana';
  const streamSuffix =
    classLevel === '11' || classLevel === '12' ? `_${stream.toLowerCase()}` : '';
  return `${safeState}_${canonical.toLowerCase()}_class-${classLevel}${streamSuffix}`.slice(0, 80);
}

