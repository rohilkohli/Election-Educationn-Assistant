/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

// ─── Model Constants (single source of truth — fix model name bugs) ───────────
export const GEMINI_MODEL = 'gemini-2.5-flash-preview-04-17';
export const GEMINI_TTS_MODEL = 'gemini-2.5-flash-preview-tts';

// ─── Storage Keys ─────────────────────────────────────────────────────────────
export const STORAGE_KEYS = {
  messages: 'cg-messages',
  stage: 'cg-stage',
  level: 'cg-level',
  type: 'cg-type',
  theme: 'cg-theme',
  terms: 'cg-terms',
  xp: 'cg-xp',
  quizStreak: 'cg-streak',
} as const;

// ─── Core Types ───────────────────────────────────────────────────────────────
export type UserLevel = 'beginner' | 'advanced';
export type ElectionType = 'presidential' | 'local' | 'primary' | 'general';
export type AppTheme = 'light' | 'dark';

export interface ElectionStage {
  id: string;
  title: string;
  shortDescription: string;
  timelineLabel: string;
  order: number;
  emoji: string;
  xpReward: number;
}

export const ELECTION_STAGES: ElectionStage[] = [
  { id: 'intro',        title: 'Orientation',       shortDescription: 'Starting your civic journey',  timelineLabel: 'Preparation Phase',              order: 0, emoji: '🧭', xpReward: 10  },
  { id: 'registration', title: 'Voter Registration', shortDescription: 'Getting on the list',          timelineLabel: 'Ending 30–60 days before',        order: 1, emoji: '📋', xpReward: 20  },
  { id: 'methods',      title: 'Ways to Vote',       shortDescription: 'Mail, Early, or In-person',    timelineLabel: 'Early voting: 15–30 days before', order: 2, emoji: '📬', xpReward: 20  },
  { id: 'candidacy',    title: 'Candidacy',          shortDescription: 'Who is running?',              timelineLabel: 'Nomination period',               order: 3, emoji: '🎙️', xpReward: 25 },
  { id: 'campaign',     title: 'The Campaign',       shortDescription: 'Hearing the promises',         timelineLabel: 'Final 2–3 months',               order: 4, emoji: '📣', xpReward: 25  },
  { id: 'voting',       title: 'Election Day',       shortDescription: 'Casting your vote',            timelineLabel: 'The Big Day',                    order: 5, emoji: '🗳️', xpReward: 30 },
  { id: 'counting',     title: 'The Count',          shortDescription: 'Verification & counting',      timelineLabel: 'Election night & beyond',         order: 6, emoji: '🔢', xpReward: 30  },
  { id: 'results',      title: 'The Results',        shortDescription: 'Democracy in action',          timelineLabel: 'Final certification',             order: 7, emoji: '🏆', xpReward: 40  },
];

export interface Message {
  id: string;
  role: 'assistant' | 'user';
  text: string;
  timestamp: number;
  type?: 'text' | 'quiz' | 'stage-complete';
  metadata?: QuizQuestion;
  feedback?: 'helpful' | 'not-helpful';
  quizResult?: 'correct' | 'incorrect';
}

export interface QuizQuestion {
  question: string;
  options: string[];
  correctIndex: number;
  explanation: string;
}

export interface TermDefinition {
  term: string;
  definition: string;
}

// ─── Civic Dictionary ─────────────────────────────────────────────────────────
export const CIVIC_DICTIONARY: Record<string, string> = {
  'voter registration':   'The process of verifying you are eligible to vote and getting your name on the electoral roll.',
  'primary election':     'An election where political parties choose their candidates for the general election.',
  'general election':     'The main election where all registered voters can vote for the final candidates.',
  'local election':       'An election for local officials like mayors, city council members, or school board members.',
  'presidential election':'An election to choose the president of the country.',
  'absentee ballot':      'A vote cast by someone who is unable to attend the official polling station.',
  'mail-in voting':       'Voting by mail rather than going to a polling place.',
  'early voting':         'A process by which voters in a public election can vote prior to the scheduled election day.',
  'electoral college':    'A body of electors chosen by the voters to elect the president and vice president.',
  'incumbent':            'The current holder of a political office.',
  'constituency':         'A body of voters in a specified area who elect a representative.',
  'ballot':               'A device or sheet used to cast votes in an election.',
  'polling place':        'A designated location where voters cast their ballots.',
  'turnout':              'The percentage of eligible voters who cast a ballot.',
  'gerrymandering':       'Manipulating the boundaries of an electoral constituency to favor one party or group.',
  'debate':               'A formal discussion on policy topics where candidates put forward arguments.',
  'bipartisan':           'Involving the agreement or cooperation of two opposing political parties.',
  'caucus':               'A meeting of party members to select candidates or decide policy.',
  'certification':        'The official signing-off on the election results by government officials.',
  'nomination':           'The process of selecting a candidate for either election to a public office.',
  'campaign finance':     'The funds raised and spent to promote candidates, political parties, or policies in an election.',
  'swing state':          'A state where no single candidate has overwhelming support and could go to either major party.',
  'redistricting':        'Redrawing the boundaries of legislative districts, usually after each census.',
  'provisional ballot':   'A ballot used when there is a question about a voter\'s eligibility at the polling place.',
  'ranked-choice voting': 'A voting system where voters rank candidates in order of preference.',
  'recall election':      'A special election to remove an elected official from office before their term ends.',
  'referendum':           'A direct vote by the electorate on a specific question or policy.',
  'plurality':            'When a candidate wins more votes than any other candidate, but not necessarily a majority.',
  'runoff election':      'A second election held when no candidate wins a required majority in the first election.',
  'exit poll':            'A survey of voters taken immediately after they have left the polling station.',
};