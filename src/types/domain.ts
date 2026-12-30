export type UserRole = "student" | "admin";

export type QuestionType = "mcq" | "true_false" | "short_answer";
export type DifficultyLevel = "easy" | "medium" | "hard";
export type ReviewStatus = "draft" | "needs_review" | "approved";
export type TestMode = "practice" | "exam";
export type DocumentProcessingStatus =
  | "uploading"
  | "processing"
  | "ready"
  | "needs_review"
  | "failed";

export type DocumentKind =
  | "textbook"
  | "syllabus"
  | "study_guide"
  | "presentation";

export interface QuestionOption {
  id: string;
  label: string; // e.g. "A", "B", "C", "D" or "T", "F"
  text: string;
}

export interface SourceReference {
  documentId: string;
  documentName: string;
  pageNumber?: number;
  pageLabel: string; // e.g. "Page 6" or "Slide 16"
  excerpt: string;
}

export interface SyllabusTopic {
  id: string;
  name: string;
  sourceDocumentId?: string;
  pageNumbers?: number[];
  summary?: string;
}

export interface SyllabusUnitDTO {
  id: string;
  subjectId: string;
  unitNumber: number;
  title: string;
  description: string;
  topics: SyllabusTopic[];
  isSample: boolean;
  isVerified: boolean;
  questionCount?: number;
}

export interface SubjectDTO {
  id: string;
  code: string;
  name: string;
  slug: string;
  semester: string;
  description: string;
  authorNote?: string;
  isSample: boolean;
  isPublished: boolean;
  unitCount?: number;
  questionCount?: number;
}

export interface QuestionDTO {
  id: string;
  subjectId: string;
  subjectCode?: string;
  subjectName?: string;
  unitId: string;
  unitTitle?: string;
  topicId: string;
  topicName: string;
  type: QuestionType;
  difficulty: DifficultyLevel;
  stem: string;
  options: QuestionOption[];
  correctOptionId: string;
  explanation: string;
  sourceRef: SourceReference;
  reviewStatus: ReviewStatus;
  reviewReason?: string;
  isSample: boolean;
  metadata?: {
    schemaVersion: number;
    tags?: string[];
    supportsFutureTypes?: boolean;
  };
  createdAt?: string;
  updatedAt?: string;
}

/** Public-safe student question payload during active exam (hides answer key until check/submit) */
export interface StudentQuestionItem {
  id: string;
  subjectId: string;
  subjectCode?: string;
  subjectName?: string;
  unitId: string;
  unitTitle?: string;
  topicId: string;
  topicName: string;
  type: QuestionType;
  difficulty: DifficultyLevel;
  stem: string;
  options: QuestionOption[];
  isSample: boolean;
  sourceDocumentName?: string;
  sourcePageLabel?: string;
}

export interface AttemptAnswerState {
  selectedOptionId?: string;
  checked?: boolean;
  flaggedForReview?: boolean;
  answeredAt?: string;
}

export interface TestConfigDTO {
  subjectId?: string;
  unitId?: string;
  topicId?: string;
  sourceFilter: "all" | "bookmarked" | "incorrect" | "weak_topics";
  difficulty: "all" | DifficultyLevel;
  questionTypes: Array<"mcq" | "true_false">;
  questionCount: number;
  timed: boolean;
  durationSeconds?: number;
}

export interface TopicBreakdownItem {
  unitId: string;
  unitTitle: string;
  topicId: string;
  topicName: string;
  correct: number;
  total: number;
  accuracy: number;
}

export interface AttemptReviewItem {
  question: QuestionDTO;
  selectedOptionId?: string;
  isCorrect: boolean;
  flaggedForReview: boolean;
  isBookmarked: boolean;
}

export interface TestAttemptDTO {
  id: string;
  studentId: string;
  mode: TestMode;
  title: string;
  config: TestConfigDTO;
  status: "in_progress" | "submitted";
  isSampleRun: boolean;
  questions: StudentQuestionItem[];
  answers: Record<string, AttemptAnswerState>;
  score?: {
    correct: number;
    total: number;
    percentage: number;
  };
  topicBreakdown?: TopicBreakdownItem[];
  startedAt: string;
  expiresAt?: string;
  submittedAt?: string;
  timeTakenSeconds?: number;
}

export interface AttemptResultDTO {
  attempt: TestAttemptDTO;
  reviewItems: AttemptReviewItem[];
  weakTopics: TopicBreakdownItem[];
}

export interface ExtractedPageSummary {
  pageNumber: number;
  charCount: number;
  needsReview: boolean;
  headings: string[];
  preview: string;
  text: string;
}

export interface SourceDocumentDTO {
  id: string;
  subjectId: string;
  subjectName?: string;
  subjectCode?: string;
  title: string;
  originalFilename: string;
  mimeType: string;
  fileSize: number;
  hasBinaryInGridFs: boolean;
  documentType: DocumentKind;
  processingStatus: DocumentProcessingStatus;
  processingNotes: string[];
  pageCount: number;
  extractablePages: number;
  pages: ExtractedPageSummary[];
  extractedUnits: Array<{
    unitNumber: number;
    title: string;
    topics: string[];
    pageNumbers: number[];
  }>;
  generatedQuestionsCount: number;
  isSample: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface StudentDashboardDTO {
  stats: {
    attemptsCount: number;
    examAttemptsCount: number;
    practiceAttemptsCount: number;
    averageScore: number;
    totalQuestionsAnswered: number;
    bookmarkedCount: number;
    incorrectPoolCount: number;
  };
  recentAttempts: Array<{
    id: string;
    title: string;
    mode: TestMode;
    status: "in_progress" | "submitted";
    scorePercentage: number;
    correctCount: number;
    totalCount: number;
    timeTakenSeconds: number;
    startedAt: string;
    submittedAt?: string;
    isSampleRun: boolean;
  }>;
  suggestedTopics: Array<{
    subjectId: string;
    subjectCode: string;
    subjectName: string;
    unitId: string;
    topicId: string;
    topicName: string;
    accuracy: number;
    attempts: number;
    reason: string;
  }>;
  hasSampleOnly: boolean;
}
