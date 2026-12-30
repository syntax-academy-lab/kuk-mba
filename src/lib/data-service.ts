import { ObjectId } from "mongodb";
import { getDb, getGridFsBucket, isDatabaseReachable } from "@/lib/db/mongodb";
import { ensureSeededOnce } from "@/lib/db/seed";
import {
  CATALOG_DOCUMENTS,
  CATALOG_QUESTIONS,
  CATALOG_SUBJECTS,
  CATALOG_UNITS,
} from "@/data/source-grounded-catalog";
import type {
  AttemptAnswerState,
  AttemptResultDTO,
  AttemptReviewItem,
  DifficultyLevel,
  DocumentKind,
  QuestionDTO,
  QuestionOption,
  QuestionType,
  ReviewStatus,
  SourceDocumentDTO,
  StudentDashboardDTO,
  StudentQuestionItem,
  SubjectDTO,
  SyllabusTopic,
  SyllabusUnitDTO,
  TestAttemptDTO,
  TestConfigDTO,
  TestMode,
  TopicBreakdownItem,
} from "@/types/domain";

function toId(val: unknown): string {
  if (!val) return "";
  if (typeof val === "string") return val;
  if (val instanceof ObjectId) return val.toString();
  return String(val);
}

function toObjectIdOrNull(id: string | undefined): ObjectId | null {
  if (!id || !ObjectId.isValid(id)) return null;
  return new ObjectId(id);
}

function shuffleArray<T>(items: T[]): T[] {
  const copy = [...items];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

function fallbackCatalogCurriculum(): {
  subjects: SubjectDTO[];
  units: SyllabusUnitDTO[];
  hasSampleContent: boolean;
  usingFallback: boolean;
} {
  const subjects: SubjectDTO[] = CATALOG_SUBJECTS.map((s) => {
    const unitCount = CATALOG_UNITS.filter((u) => u.subjectKey === s.key).length;
    const questionCount = CATALOG_QUESTIONS.filter(
      (q) => q.subjectKey === s.key && q.reviewStatus === "approved"
    ).length;
    return {
      id: s.key,
      code: s.code,
      name: s.name,
      slug: s.slug,
      semester: s.semester,
      description: s.description,
      authorNote: s.authorNote,
      isSample: s.isSample,
      isPublished: s.isPublished,
      unitCount,
      questionCount,
    };
  });

  const units: SyllabusUnitDTO[] = CATALOG_UNITS.map((u) => ({
    id: u.key,
    subjectId: u.subjectKey,
    unitNumber: u.unitNumber,
    title: u.title,
    description: u.description,
    topics: u.topics,
    isSample: u.isSample,
    isVerified: u.isVerified,
    questionCount: CATALOG_QUESTIONS.filter(
      (q) => q.unitKey === u.key && q.reviewStatus === "approved"
    ).length,
  }));

  return {
    subjects,
    units,
    hasSampleContent: true,
    usingFallback: true,
  };
}

export async function getPublishedSubjectsWithUnits(): Promise<{
  subjects: SubjectDTO[];
  units: SyllabusUnitDTO[];
  hasSampleContent: boolean;
  usingFallback: boolean;
}> {
  const reachable = await isDatabaseReachable();
  if (!reachable) {
    return fallbackCatalogCurriculum();
  }

  await ensureSeededOnce();
  const db = await getDb();

  const [subjectDocs, unitDocs, approvedCounts] = await Promise.all([
    db
      .collection("subjects")
      .find({ isPublished: true })
      .sort({ isSample: 1, code: 1 })
      .toArray(),
    db
      .collection("syllabus_units")
      .find({})
      .sort({ unitNumber: 1 })
      .toArray(),
    db
      .collection("questions")
      .aggregate<{
        _id: { subjectId: ObjectId; unitId: ObjectId };
        count: number;
      }>([
        { $match: { reviewStatus: "approved" } },
        {
          $group: {
            _id: { subjectId: "$subjectId", unitId: "$unitId" },
            count: { $sum: 1 },
          },
        },
      ])
      .toArray(),
  ]);

  const subjectCountMap = new Map<string, number>();
  const unitCountMap = new Map<string, number>();

  for (const row of approvedCounts) {
    const sId = toId(row._id.subjectId);
    const uId = toId(row._id.unitId);
    subjectCountMap.set(sId, (subjectCountMap.get(sId) || 0) + row.count);
    unitCountMap.set(uId, (unitCountMap.get(uId) || 0) + row.count);
  }

  const publishedSubjectIds = new Set(subjectDocs.map((s) => toId(s._id)));

  const units: SyllabusUnitDTO[] = unitDocs
    .filter((u) => publishedSubjectIds.has(toId(u.subjectId)))
    .map((u) => ({
      id: toId(u._id),
      subjectId: toId(u.subjectId),
      unitNumber: Number(u.unitNumber) || 1,
      title: String(u.title || ""),
      description: String(u.description || ""),
      topics: Array.isArray(u.topics) ? (u.topics as SyllabusTopic[]) : [],
      isSample: Boolean(u.isSample),
      isVerified: Boolean(u.isVerified),
      questionCount: unitCountMap.get(toId(u._id)) || 0,
    }));

  const subjects: SubjectDTO[] = subjectDocs.map((s) => {
    const id = toId(s._id);
    return {
      id,
      code: String(s.code || ""),
      name: String(s.name || ""),
      slug: String(s.slug || ""),
      semester: String(s.semester || ""),
      description: String(s.description || ""),
      authorNote: s.authorNote ? String(s.authorNote) : undefined,
      isSample: Boolean(s.isSample),
      isPublished: Boolean(s.isPublished),
      unitCount: units.filter((u) => u.subjectId === id).length,
      questionCount: subjectCountMap.get(id) || 0,
    };
  });

  return {
    subjects,
    units,
    hasSampleContent: subjects.some((s) => s.isSample),
    usingFallback: false,
  };
}

function mapFallbackQuestion(qKey: (typeof CATALOG_QUESTIONS)[number]): QuestionDTO {
  const subj = CATALOG_SUBJECTS.find((s) => s.key === qKey.subjectKey);
  const unit = CATALOG_UNITS.find((u) => u.key === qKey.unitKey);
  return {
    id: qKey.key,
    subjectId: qKey.subjectKey,
    subjectCode: subj?.code,
    subjectName: subj?.name,
    unitId: qKey.unitKey,
    unitTitle: unit?.title,
    topicId: qKey.topicId,
    topicName: qKey.topicName,
    type: qKey.type,
    difficulty: qKey.difficulty,
    stem: qKey.stem,
    options: qKey.options,
    correctOptionId: qKey.correctOptionId,
    explanation: qKey.explanation,
    sourceRef: {
      documentId: qKey.sourceRef.documentKey,
      documentName: qKey.sourceRef.documentName,
      pageNumber: qKey.sourceRef.pageNumber,
      pageLabel: qKey.sourceRef.pageLabel,
      excerpt: qKey.sourceRef.excerpt,
    },
    reviewStatus: qKey.reviewStatus,
    reviewReason: qKey.reviewReason,
    isSample: qKey.isSample,
  };
}

export async function getStudentIncorrectQuestionIds(
  studentId: string
): Promise<string[]> {
  const reachable = await isDatabaseReachable();
  if (!reachable) return [];
  const db = await getDb();
  const attempts = await db
    .collection("test_attempts")
    .find({ studentId, status: "submitted" })
    .sort({ submittedAt: -1 })
    .limit(30)
    .toArray();

  const incorrectSet = new Set<string>();
  const masteredSet = new Set<string>();

  for (const att of attempts) {
    const answers = (att.answers || {}) as Record<string, AttemptAnswerState>;
    const snaps = (att.questionSnapshots || []) as Array<{
      id: string;
      correctOptionId: string;
    }>;
    for (const q of snaps) {
      const ans = answers[q.id];
      if (!ans?.selectedOptionId) continue;
      if (ans.selectedOptionId === q.correctOptionId) {
        if (!incorrectSet.has(q.id)) masteredSet.add(q.id);
      } else if (!masteredSet.has(q.id)) {
        incorrectSet.add(q.id);
      }
    }
  }

  return Array.from(incorrectSet);
}

export async function getStudentBookmarkedQuestionIds(
  studentId: string
): Promise<string[]> {
  const reachable = await isDatabaseReachable();
  if (!reachable) return [];
  const db = await getDb();
  const bookmarks = await db
    .collection("student_bookmarks")
    .find({ studentId })
    .sort({ createdAt: -1 })
    .toArray();
  return bookmarks.map((b) => toId(b.questionId));
}

export async function queryApprovedQuestions(
  config: Partial<TestConfigDTO>,
  studentId?: string
): Promise<QuestionDTO[]> {
  const reachable = await isDatabaseReachable();
  if (!reachable) {
    const filtered = CATALOG_QUESTIONS.filter((q) => {
      if (q.reviewStatus !== "approved") return false;
      if (config.subjectId && q.subjectKey !== config.subjectId) return false;
      if (config.unitId && q.unitKey !== config.unitId) return false;
      if (config.topicId && q.topicId !== config.topicId) return false;
      if (
        config.difficulty &&
        config.difficulty !== "all" &&
        q.difficulty !== config.difficulty
      )
        return false;
      if (
        config.questionTypes &&
        config.questionTypes.length > 0 &&
        !config.questionTypes.includes(q.type)
      )
        return false;
      return true;
    }).map(mapFallbackQuestion);
    return filtered;
  }

  await ensureSeededOnce();
  const db = await getDb();

  const publishedSubjects = await db
    .collection("subjects")
    .find({ isPublished: true })
    .toArray();
  const subjectMap = new Map(
    publishedSubjects.map((s) => [
      toId(s._id),
      { code: String(s.code || ""), name: String(s.name || "") },
    ])
  );
  const unitDocs = await db.collection("syllabus_units").find({}).toArray();
  const unitMap = new Map(
    unitDocs.map((u) => [toId(u._id), String(u.title || "")])
  );

  const query: Record<string, unknown> = {
    reviewStatus: "approved",
    subjectId: {
      $in: publishedSubjects.map((s) => s._id),
    },
  };

  if (config.subjectId) {
    const sObjId = toObjectIdOrNull(config.subjectId);
    if (!sObjId) return [];
    query.subjectId = sObjId;
  }
  if (config.unitId) {
    const uObjId = toObjectIdOrNull(config.unitId);
    if (!uObjId) return [];
    query.unitId = uObjId;
  }
  if (config.topicId) {
    query.topicId = config.topicId;
  }
  if (config.difficulty && config.difficulty !== "all") {
    query.difficulty = config.difficulty;
  }
  if (config.questionTypes && config.questionTypes.length > 0) {
    query.type = { $in: config.questionTypes };
  }

  if (studentId && config.sourceFilter === "bookmarked") {
    const ids = await getStudentBookmarkedQuestionIds(studentId);
    const objIds = ids
      .map((id) => toObjectIdOrNull(id))
      .filter((x): x is ObjectId => Boolean(x));
    if (objIds.length === 0) return [];
    query._id = { $in: objIds };
  } else if (studentId && config.sourceFilter === "incorrect") {
    const ids = await getStudentIncorrectQuestionIds(studentId);
    const objIds = ids
      .map((id) => toObjectIdOrNull(id))
      .filter((x): x is ObjectId => Boolean(x));
    if (objIds.length === 0) return [];
    query._id = { $in: objIds };
  } else if (studentId && config.sourceFilter === "weak_topics") {
    const dash = await getStudentDashboard(studentId);
    const weakTopicIds = dash.suggestedTopics.map((t) => t.topicId);
    if (weakTopicIds.length > 0) {
      query.topicId = { $in: weakTopicIds };
    }
  }

  const docs = await db.collection("questions").find(query).toArray();

  return docs.map((d) => {
    const sId = toId(d.subjectId);
    const uId = toId(d.unitId);
    const subj = subjectMap.get(sId);
    return {
      id: toId(d._id),
      subjectId: sId,
      subjectCode: subj?.code,
      subjectName: subj?.name,
      unitId: uId,
      unitTitle: unitMap.get(uId),
      topicId: String(d.topicId || ""),
      topicName: String(d.topicName || ""),
      type: d.type as QuestionType,
      difficulty: d.difficulty as DifficultyLevel,
      stem: String(d.stem || ""),
      options: (d.options || []) as QuestionOption[],
      correctOptionId: String(d.correctOptionId || ""),
      explanation: String(d.explanation || ""),
      sourceRef: {
        documentId: String(d.sourceRef?.documentId || ""),
        documentName: String(d.sourceRef?.documentName || ""),
        pageNumber:
          typeof d.sourceRef?.pageNumber === "number"
            ? d.sourceRef.pageNumber
            : undefined,
        pageLabel: String(d.sourceRef?.pageLabel || ""),
        excerpt: String(d.sourceRef?.excerpt || ""),
      },
      reviewStatus: d.reviewStatus as ReviewStatus,
      reviewReason: d.reviewReason ? String(d.reviewReason) : undefined,
      isSample: Boolean(d.isSample),
      metadata: d.metadata,
      createdAt: d.createdAt ? new Date(d.createdAt).toISOString() : undefined,
      updatedAt: d.updatedAt ? new Date(d.updatedAt).toISOString() : undefined,
    };
  });
}

function toStudentQuestionItem(q: QuestionDTO): StudentQuestionItem {
  return {
    id: q.id,
    subjectId: q.subjectId,
    subjectCode: q.subjectCode,
    subjectName: q.subjectName,
    unitId: q.unitId,
    unitTitle: q.unitTitle,
    topicId: q.topicId,
    topicName: q.topicName,
    type: q.type,
    difficulty: q.difficulty,
    stem: q.stem,
    options: q.options,
    isSample: q.isSample,
    sourceDocumentName: q.sourceRef.documentName,
    sourcePageLabel: q.sourceRef.pageLabel,
  };
}

export async function buildSampleDemoAttempt(
  config: TestConfigDTO,
  mode: TestMode
): Promise<{ attempt: TestAttemptDTO; answerKeyQuestions: QuestionDTO[] }> {
  const pool = await queryApprovedQuestions(config);
  const selected = shuffleArray(pool).slice(
    0,
    Math.max(1, Math.min(config.questionCount || 10, pool.length))
  );

  const now = new Date();
  const durationSeconds =
    mode === "exam" || config.timed
      ? config.durationSeconds || Math.max(300, selected.length * 90)
      : undefined;

  const { subjects } = await getPublishedSubjectsWithUnits();
  const subjectName = config.subjectId
    ? subjects.find((s) => s.id === config.subjectId)?.name || "MBA Mock"
    : "Multi-Subject MBA";

  const attempt: TestAttemptDTO = {
    id: "sample",
    studentId: "guest-demo",
    mode,
    title: `${subjectName} (${mode === "exam" ? "Sample Exam" : "Sample Practice"})`,
    config: {
      ...config,
      questionCount: selected.length,
      timed: Boolean(durationSeconds),
      durationSeconds,
    },
    status: "in_progress",
    isSampleRun: true,
    questions: selected.map(toStudentQuestionItem),
    answers: {},
    startedAt: now.toISOString(),
    expiresAt: durationSeconds
      ? new Date(now.getTime() + durationSeconds * 1000).toISOString()
      : undefined,
  };

  return { attempt, answerKeyQuestions: selected };
}

export async function createPersistedStudentAttempt(params: {
  studentId: string;
  mode: TestMode;
  config: TestConfigDTO;
}): Promise<TestAttemptDTO> {
  const pool = await queryApprovedQuestions(params.config, params.studentId);
  if (pool.length === 0) {
    throw new Error(
      "No approved questions match the selected filters. Try broadening your unit, difficulty, or source selection."
    );
  }

  const count = Math.min(Math.max(1, params.config.questionCount), pool.length);
  const selected = shuffleArray(pool).slice(0, count);

  const db = await getDb();
  const { subjects } = await getPublishedSubjectsWithUnits();
  const subjectLabel = params.config.subjectId
    ? subjects.find((s) => s.id === params.config.subjectId)?.code || "Subject"
    : "Mixed KUK MBA";

  const modeLabel =
    params.config.sourceFilter === "bookmarked"
      ? "Bookmarked Drill"
      : params.config.sourceFilter === "incorrect"
      ? "Mistake Recovery Drill"
      : params.mode === "exam"
      ? "Mock Exam"
      : "Practice Session";

  const timed = params.mode === "exam" ? true : Boolean(params.config.timed);
  const durationSeconds = timed
    ? params.config.durationSeconds || Math.max(300, selected.length * 90)
    : undefined;

  const startedAt = new Date();
  const expiresAt = durationSeconds
    ? new Date(startedAt.getTime() + durationSeconds * 1000)
    : undefined;

  const attemptId = new ObjectId();
  await db.collection("test_attempts").insertOne({
    _id: attemptId,
    studentId: params.studentId,
    mode: params.mode,
    title: `${subjectLabel} · ${modeLabel}`,
    config: {
      ...params.config,
      questionCount: selected.length,
      timed,
      durationSeconds,
    },
    status: "in_progress",
    isSampleRun: selected.some((q) => q.isSample),
    questionIds: selected.map((q) => q.id),
    questionSnapshots: selected,
    answers: {},
    startedAt,
    expiresAt,
  });

  return {
    id: attemptId.toString(),
    studentId: params.studentId,
    mode: params.mode,
    title: `${subjectLabel} · ${modeLabel}`,
    config: {
      ...params.config,
      questionCount: selected.length,
      timed,
      durationSeconds,
    },
    status: "in_progress",
    isSampleRun: selected.some((q) => q.isSample),
    questions: selected.map(toStudentQuestionItem),
    answers: {},
    startedAt: startedAt.toISOString(),
    expiresAt: expiresAt?.toISOString(),
  };
}

export async function getStudentAttemptForRunner(params: {
  attemptId: string;
  studentId: string;
}): Promise<{
  attempt: TestAttemptDTO;
  revealedPracticeKeys: Record<
    string,
    {
      isCorrect: boolean;
      correctOptionId: string;
      explanation: string;
      sourceRef: QuestionDTO["sourceRef"];
    }
  >;
  bookmarkedIds: string[];
} | null> {
  const objId = toObjectIdOrNull(params.attemptId);
  if (!objId) return null;

  const db = await getDb();
  const doc = await db.collection("test_attempts").findOne({
    _id: objId,
    studentId: params.studentId,
  });
  if (!doc) return null;

  const snapshots = (doc.questionSnapshots || []) as QuestionDTO[];
  const answers = (doc.answers || {}) as Record<string, AttemptAnswerState>;

  const revealedPracticeKeys: Record<
    string,
    {
      isCorrect: boolean;
      correctOptionId: string;
      explanation: string;
      sourceRef: QuestionDTO["sourceRef"];
    }
  > = {};

  if (doc.mode === "practice") {
    for (const q of snapshots) {
      const ans = answers[q.id];
      if (ans?.checked && ans.selectedOptionId) {
        revealedPracticeKeys[q.id] = {
          isCorrect: ans.selectedOptionId === q.correctOptionId,
          correctOptionId: q.correctOptionId,
          explanation: q.explanation,
          sourceRef: q.sourceRef,
        };
      }
    }
  }

  const bookmarkedIds = await getStudentBookmarkedQuestionIds(params.studentId);

  return {
    attempt: {
      id: toId(doc._id),
      studentId: String(doc.studentId),
      mode: doc.mode as TestMode,
      title: String(doc.title || ""),
      config: doc.config as TestConfigDTO,
      status: doc.status as "in_progress" | "submitted",
      isSampleRun: Boolean(doc.isSampleRun),
      questions: snapshots.map(toStudentQuestionItem),
      answers,
      score: doc.score,
      topicBreakdown: doc.topicBreakdown,
      startedAt: new Date(doc.startedAt).toISOString(),
      expiresAt: doc.expiresAt ? new Date(doc.expiresAt).toISOString() : undefined,
      submittedAt: doc.submittedAt
        ? new Date(doc.submittedAt).toISOString()
        : undefined,
      timeTakenSeconds:
        typeof doc.timeTakenSeconds === "number"
          ? doc.timeTakenSeconds
          : undefined,
    },
    revealedPracticeKeys,
    bookmarkedIds,
  };
}

export async function recordStudentAnswer(params: {
  attemptId: string;
  studentId: string;
  questionId: string;
  selectedOptionId?: string;
  flaggedForReview?: boolean;
  checkNow?: boolean;
}) {
  const objId = toObjectIdOrNull(params.attemptId);
  if (!objId) throw new Error("Invalid attempt identifier.");

  const db = await getDb();
  const attempt = await db.collection("test_attempts").findOne({
    _id: objId,
    studentId: params.studentId,
  });
  if (!attempt) throw new Error("Attempt not found.");
  if (attempt.status === "submitted") {
    throw new Error("Attempt has already been submitted.");
  }

  const existingAnswers = (attempt.answers || {}) as Record<
    string,
    AttemptAnswerState
  >;
  const prev = existingAnswers[params.questionId] || {};

  const nextState: AttemptAnswerState = {
    selectedOptionId:
      params.selectedOptionId !== undefined
        ? params.selectedOptionId
        : prev.selectedOptionId,
    flaggedForReview:
      params.flaggedForReview !== undefined
        ? params.flaggedForReview
        : prev.flaggedForReview,
    checked:
      attempt.mode === "practice" && params.checkNow
        ? true
        : prev.checked,
    answeredAt: new Date().toISOString(),
  };

  await db.collection("test_attempts").updateOne(
    { _id: objId, studentId: params.studentId },
    {
      $set: {
        [`answers.${params.questionId}`]: nextState,
      },
    }
  );

  let practiceReveal:
    | {
        isCorrect: boolean;
        correctOptionId: string;
        explanation: string;
        sourceRef: QuestionDTO["sourceRef"];
      }
    | undefined;

  if (attempt.mode === "practice" && params.checkNow && nextState.selectedOptionId) {
    const snapshots = (attempt.questionSnapshots || []) as QuestionDTO[];
    const question = snapshots.find((q) => q.id === params.questionId);
    if (question) {
      practiceReveal = {
        isCorrect: nextState.selectedOptionId === question.correctOptionId,
        correctOptionId: question.correctOptionId,
        explanation: question.explanation,
        sourceRef: question.sourceRef,
      };
    }
  }

  return { answerState: nextState, practiceReveal };
}

export function computeTopicBreakdown(
  snapshots: QuestionDTO[],
  answers: Record<string, AttemptAnswerState>
): {
  correct: number;
  total: number;
  percentage: number;
  topicBreakdown: TopicBreakdownItem[];
} {
  let correct = 0;
  const total = snapshots.length;
  const topicMap = new Map<string, TopicBreakdownItem>();

  for (const q of snapshots) {
    const ans = answers[q.id];
    const isRight = Boolean(
      ans?.selectedOptionId && ans.selectedOptionId === q.correctOptionId
    );
    if (isRight) correct++;

    const key = `${q.unitId}::${q.topicId}`;
    const existing = topicMap.get(key) || {
      unitId: q.unitId,
      unitTitle: q.unitTitle || "Unit",
      topicId: q.topicId,
      topicName: q.topicName || "Topic",
      correct: 0,
      total: 0,
      accuracy: 0,
    };
    existing.total += 1;
    if (isRight) existing.correct += 1;
    existing.accuracy = Math.round((existing.correct / existing.total) * 100);
    topicMap.set(key, existing);
  }

  const percentage = total > 0 ? Math.round((correct / total) * 1000) / 10 : 0;
  const topicBreakdown = Array.from(topicMap.values()).sort(
    (a, b) => a.accuracy - b.accuracy
  );

  return { correct, total, percentage, topicBreakdown };
}

export async function submitStudentAttempt(params: {
  attemptId: string;
  studentId: string;
  clientElapsedSeconds?: number;
}): Promise<{ attemptId: string }> {
  const objId = toObjectIdOrNull(params.attemptId);
  if (!objId) throw new Error("Invalid attempt identifier.");

  const db = await getDb();
  const attempt = await db.collection("test_attempts").findOne({
    _id: objId,
    studentId: params.studentId,
  });
  if (!attempt) throw new Error("Attempt not found.");

  if (attempt.status === "submitted") {
    return { attemptId: objId.toString() };
  }

  const snapshots = (attempt.questionSnapshots || []) as QuestionDTO[];
  const answers = (attempt.answers || {}) as Record<string, AttemptAnswerState>;
  const { correct, total, percentage, topicBreakdown } = computeTopicBreakdown(
    snapshots,
    answers
  );

  const submittedAt = new Date();
  const serverElapsed = Math.max(
    1,
    Math.round(
      (submittedAt.getTime() - new Date(attempt.startedAt).getTime()) / 1000
    )
  );
  const maxAllowed =
    typeof attempt.config?.durationSeconds === "number"
      ? attempt.config.durationSeconds
      : serverElapsed;

  const timeTakenSeconds = Math.min(
    params.clientElapsedSeconds && params.clientElapsedSeconds > 0
      ? Math.min(params.clientElapsedSeconds, serverElapsed + 5)
      : serverElapsed,
    attempt.mode === "exam" ? maxAllowed : serverElapsed
  );

  await db.collection("test_attempts").updateOne(
    { _id: objId, studentId: params.studentId },
    {
      $set: {
        status: "submitted",
        submittedAt,
        timeTakenSeconds,
        score: { correct, total, percentage },
        topicBreakdown,
      },
    }
  );

  return { attemptId: objId.toString() };
}

export async function getStudentAttemptResult(params: {
  attemptId: string;
  studentId: string;
}): Promise<AttemptResultDTO | null> {
  const objId = toObjectIdOrNull(params.attemptId);
  if (!objId) return null;

  const db = await getDb();
  const doc = await db.collection("test_attempts").findOne({
    _id: objId,
    studentId: params.studentId,
  });
  if (!doc || doc.status !== "submitted") return null;

  const snapshots = (doc.questionSnapshots || []) as QuestionDTO[];
  const answers = (doc.answers || {}) as Record<string, AttemptAnswerState>;
  const bookmarkedIds = new Set(
    await getStudentBookmarkedQuestionIds(params.studentId)
  );

  const reviewItems: AttemptReviewItem[] = snapshots.map((q) => {
    const ans = answers[q.id];
    const selectedOptionId = ans?.selectedOptionId;
    return {
      question: q,
      selectedOptionId,
      isCorrect: Boolean(selectedOptionId && selectedOptionId === q.correctOptionId),
      flaggedForReview: Boolean(ans?.flaggedForReview),
      isBookmarked: bookmarkedIds.has(q.id),
    };
  });

  const topicBreakdown = (doc.topicBreakdown || []) as TopicBreakdownItem[];
  const weakTopics = topicBreakdown.filter((t) => t.accuracy < 75);

  return {
    attempt: {
      id: toId(doc._id),
      studentId: String(doc.studentId),
      mode: doc.mode as TestMode,
      title: String(doc.title || ""),
      config: doc.config as TestConfigDTO,
      status: "submitted",
      isSampleRun: Boolean(doc.isSampleRun),
      questions: snapshots.map(toStudentQuestionItem),
      answers,
      score: doc.score,
      topicBreakdown,
      startedAt: new Date(doc.startedAt).toISOString(),
      expiresAt: doc.expiresAt ? new Date(doc.expiresAt).toISOString() : undefined,
      submittedAt: doc.submittedAt
        ? new Date(doc.submittedAt).toISOString()
        : undefined,
      timeTakenSeconds: doc.timeTakenSeconds,
    },
    reviewItems,
    weakTopics,
  };
}

export async function toggleBookmarkForStudent(params: {
  studentId: string;
  questionId: string;
  subjectId?: string;
}): Promise<{ bookmarked: boolean }> {
  const db = await getDb();
  const col = db.collection("student_bookmarks");
  const existing = await col.findOne({
    studentId: params.studentId,
    questionId: params.questionId,
  });

  if (existing) {
    await col.deleteOne({ _id: existing._id });
    return { bookmarked: false };
  }

  await col.insertOne({
    studentId: params.studentId,
    questionId: params.questionId,
    subjectId: params.subjectId || "",
    createdAt: new Date(),
  });
  return { bookmarked: true };
}

export async function getStudentDashboard(
  studentId: string
): Promise<StudentDashboardDTO> {
  const reachable = await isDatabaseReachable();
  if (!reachable) {
    return {
      stats: {
        attemptsCount: 0,
        examAttemptsCount: 0,
        practiceAttemptsCount: 0,
        averageScore: 0,
        totalQuestionsAnswered: 0,
        bookmarkedCount: 0,
        incorrectPoolCount: 0,
      },
      recentAttempts: [],
      suggestedTopics: [],
      hasSampleOnly: true,
    };
  }

  const db = await getDb();
  const [attempts, bookmarkedCount, incorrectIds, { subjects }] =
    await Promise.all([
      db
        .collection("test_attempts")
        .find({ studentId })
        .sort({ startedAt: -1 })
        .limit(25)
        .toArray(),
      db.collection("student_bookmarks").countDocuments({ studentId }),
      getStudentIncorrectQuestionIds(studentId),
      getPublishedSubjectsWithUnits(),
    ]);

  const submitted = attempts.filter((a) => a.status === "submitted");
  const totalPct = submitted.reduce(
    (sum, a) => sum + (Number(a.score?.percentage) || 0),
    0
  );
  const averageScore =
    submitted.length > 0 ? Math.round((totalPct / submitted.length) * 10) / 10 : 0;

  let totalQuestionsAnswered = 0;
  const topicPerfMap = new Map<
    string,
    {
      subjectId: string;
      unitId: string;
      topicId: string;
      topicName: string;
      correct: number;
      total: number;
    }
  >();

  for (const att of submitted) {
    const snapshots = (att.questionSnapshots || []) as QuestionDTO[];
    const answers = (att.answers || {}) as Record<string, AttemptAnswerState>;
    for (const q of snapshots) {
      const ans = answers[q.id];
      if (ans?.selectedOptionId) totalQuestionsAnswered++;
      const key = q.topicId;
      const prev = topicPerfMap.get(key) || {
        subjectId: q.subjectId,
        unitId: q.unitId,
        topicId: q.topicId,
        topicName: q.topicName,
        correct: 0,
        total: 0,
      };
      prev.total += 1;
      if (ans?.selectedOptionId && ans.selectedOptionId === q.correctOptionId) {
        prev.correct += 1;
      }
      topicPerfMap.set(key, prev);
    }
  }

  const subjectById = new Map(subjects.map((s) => [s.id, s]));
  const suggestedTopics = Array.from(topicPerfMap.values())
    .map((t) => {
      const accuracy = Math.round((t.correct / t.total) * 100);
      const subj = subjectById.get(t.subjectId);
      return {
        subjectId: t.subjectId,
        subjectCode: subj?.code || "MBA",
        subjectName: subj?.name || "MBA Course",
        unitId: t.unitId,
        topicId: t.topicId,
        topicName: t.topicName,
        accuracy,
        attempts: t.total,
        reason:
          accuracy < 60
            ? "Needs immediate revision (< 60% accuracy)"
            : "Good candidate to consolidate above 80%",
      };
    })
    .filter((t) => t.accuracy < 80)
    .sort((a, b) => a.accuracy - b.accuracy)
    .slice(0, 5);

  const recentAttempts = attempts.slice(0, 8).map((a) => ({
    id: toId(a._id),
    title: String(a.title || ""),
    mode: a.mode as TestMode,
    status: a.status as "in_progress" | "submitted",
    scorePercentage: Number(a.score?.percentage) || 0,
    correctCount: Number(a.score?.correct) || 0,
    totalCount: Number(a.score?.total || a.questionIds?.length) || 0,
    timeTakenSeconds: Number(a.timeTakenSeconds) || 0,
    startedAt: new Date(a.startedAt).toISOString(),
    submittedAt: a.submittedAt
      ? new Date(a.submittedAt).toISOString()
      : undefined,
    isSampleRun: Boolean(a.isSampleRun),
  }));

  return {
    stats: {
      attemptsCount: submitted.length,
      examAttemptsCount: submitted.filter((a) => a.mode === "exam").length,
      practiceAttemptsCount: submitted.filter((a) => a.mode === "practice").length,
      averageScore,
      totalQuestionsAnswered,
      bookmarkedCount,
      incorrectPoolCount: incorrectIds.length,
    },
    recentAttempts,
    suggestedTopics,
    hasSampleOnly: subjects.every((s) => s.isSample),
  };
}

export async function getStudentStudyDeck(studentId: string): Promise<{
  bookmarkedQuestions: QuestionDTO[];
  incorrectQuestions: QuestionDTO[];
}> {
  const reachable = await isDatabaseReachable();
  if (!reachable) {
    return { bookmarkedQuestions: [], incorrectQuestions: [] };
  }

  const [bookmarkedIds, incorrectIds] = await Promise.all([
    getStudentBookmarkedQuestionIds(studentId),
    getStudentIncorrectQuestionIds(studentId),
  ]);

  const allApproved = await queryApprovedQuestions({});
  const byId = new Map(allApproved.map((q) => [q.id, q]));

  return {
    bookmarkedQuestions: bookmarkedIds
      .map((id) => byId.get(id))
      .filter((x): x is QuestionDTO => Boolean(x)),
    incorrectQuestions: incorrectIds
      .map((id) => byId.get(id))
      .filter((x): x is QuestionDTO => Boolean(x)),
  };
}

// ======================= ADMIN DATA OPERATIONS =======================

export async function getAdminOverviewStats() {
  await ensureSeededOnce();
  const db = await getDb();

  const [
    totalSubjects,
    sampleSubjects,
    totalDocs,
    needsReviewDocs,
    approvedQ,
    draftQ,
    needsReviewQ,
    sampleQ,
  ] = await Promise.all([
    db.collection("subjects").countDocuments({}),
    db.collection("subjects").countDocuments({ isSample: true }),
    db.collection("source_documents").countDocuments({}),
    db
      .collection("source_documents")
      .countDocuments({ processingStatus: "needs_review" }),
    db.collection("questions").countDocuments({ reviewStatus: "approved" }),
    db.collection("questions").countDocuments({ reviewStatus: "draft" }),
    db.collection("questions").countDocuments({ reviewStatus: "needs_review" }),
    db.collection("questions").countDocuments({ isSample: true }),
  ]);

  return {
    totalSubjects,
    sampleSubjects,
    totalDocs,
    needsReviewDocs,
    approvedQ,
    draftQ,
    needsReviewQ,
    sampleQ,
  };
}

export async function getAdminSourceDocuments(): Promise<SourceDocumentDTO[]> {
  const reachable = await isDatabaseReachable();
  if (!reachable) {
    return CATALOG_DOCUMENTS.map((d) => ({
      id: d.key,
      subjectId: d.subjectKey,
      subjectName: CATALOG_SUBJECTS.find((s) => s.key === d.subjectKey)?.name,
      subjectCode: CATALOG_SUBJECTS.find((s) => s.key === d.subjectKey)?.code,
      title: d.title,
      originalFilename: d.originalFilename,
      mimeType: d.mimeType,
      fileSize: 0,
      hasBinaryInGridFs: false,
      documentType: d.documentType,
      processingStatus: d.processingStatus,
      processingNotes: d.processingNotes,
      pageCount: d.pageCount,
      extractablePages: d.extractablePages,
      pages: [],
      extractedUnits: [],
      generatedQuestionsCount: 0,
      isSample: d.isSample,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    }));
  }

  await ensureSeededOnce();
  const db = await getDb();
  const [docs, subjects] = await Promise.all([
    db.collection("source_documents").find({}).sort({ createdAt: -1 }).toArray(),
    db.collection("subjects").find({}).toArray(),
  ]);

  const subjectMap = new Map(
    subjects.map((s) => [
      toId(s._id),
      { name: String(s.name || ""), code: String(s.code || "") },
    ])
  );

  return docs.map((d) => {
    const subj = subjectMap.get(toId(d.subjectId));
    return {
      id: toId(d._id),
      subjectId: toId(d.subjectId),
      subjectName: subj?.name,
      subjectCode: subj?.code,
      title: String(d.title || ""),
      originalFilename: String(d.originalFilename || ""),
      mimeType: String(d.mimeType || "application/pdf"),
      fileSize: Number(d.fileSize) || 0,
      hasBinaryInGridFs: Boolean(d.gridFsFileId),
      documentType: d.documentType as DocumentKind,
      processingStatus: d.processingStatus,
      processingNotes: Array.isArray(d.processingNotes)
        ? d.processingNotes.map(String)
        : [],
      pageCount: Number(d.pageCount) || 0,
      extractablePages: Number(d.extractablePages) || 0,
      pages: Array.isArray(d.pages) ? d.pages : [],
      extractedUnits: Array.isArray(d.extractedUnits) ? d.extractedUnits : [],
      generatedQuestionsCount: Number(d.generatedQuestionsCount) || 0,
      isSample: Boolean(d.isSample),
      createdAt: new Date(d.createdAt).toISOString(),
      updatedAt: new Date(d.updatedAt).toISOString(),
    };
  });
}

export async function getAdminDocumentGridFsStream(documentId: string) {
  const objId = toObjectIdOrNull(documentId);
  if (!objId) return null;
  const db = await getDb();
  const doc = await db.collection("source_documents").findOne({ _id: objId });
  if (!doc || !doc.gridFsFileId) return null;

  const bucket = await getGridFsBucket();
  const fileId =
    doc.gridFsFileId instanceof ObjectId
      ? doc.gridFsFileId
      : new ObjectId(String(doc.gridFsFileId));
  const stream = bucket.openDownloadStream(fileId);
  return {
    filename: String(doc.originalFilename || "document.pdf"),
    mimeType: String(doc.mimeType || "application/pdf"),
    stream,
  };
}

export async function getAdminSubjectsAndUnits(): Promise<{
  subjects: SubjectDTO[];
  units: SyllabusUnitDTO[];
}> {
  await ensureSeededOnce();
  const db = await getDb();
  const [subjectDocs, unitDocs, qCounts] = await Promise.all([
    db.collection("subjects").find({}).sort({ isSample: 1, code: 1 }).toArray(),
    db.collection("syllabus_units").find({}).sort({ unitNumber: 1 }).toArray(),
    db
      .collection("questions")
      .aggregate<{ _id: { subjectId: ObjectId; unitId: ObjectId }; count: number }>([
        {
          $group: {
            _id: { subjectId: "$subjectId", unitId: "$unitId" },
            count: { $sum: 1 },
          },
        },
      ])
      .toArray(),
  ]);

  const subjCount = new Map<string, number>();
  const unitCount = new Map<string, number>();
  for (const row of qCounts) {
    const sId = toId(row._id.subjectId);
    const uId = toId(row._id.unitId);
    subjCount.set(sId, (subjCount.get(sId) || 0) + row.count);
    unitCount.set(uId, (unitCount.get(uId) || 0) + row.count);
  }

  const units: SyllabusUnitDTO[] = unitDocs.map((u) => ({
    id: toId(u._id),
    subjectId: toId(u.subjectId),
    unitNumber: Number(u.unitNumber) || 1,
    title: String(u.title || ""),
    description: String(u.description || ""),
    topics: Array.isArray(u.topics) ? (u.topics as SyllabusTopic[]) : [],
    isSample: Boolean(u.isSample),
    isVerified: Boolean(u.isVerified),
    questionCount: unitCount.get(toId(u._id)) || 0,
  }));

  const subjects: SubjectDTO[] = subjectDocs.map((s) => {
    const id = toId(s._id);
    return {
      id,
      code: String(s.code || ""),
      name: String(s.name || ""),
      slug: String(s.slug || ""),
      semester: String(s.semester || ""),
      description: String(s.description || ""),
      authorNote: s.authorNote ? String(s.authorNote) : undefined,
      isSample: Boolean(s.isSample),
      isPublished: Boolean(s.isPublished),
      unitCount: units.filter((u) => u.subjectId === id).length,
      questionCount: subjCount.get(id) || 0,
    };
  });

  return { subjects, units };
}

export async function getAdminQuestions(filters?: {
  reviewStatus?: ReviewStatus | "all";
  subjectId?: string;
  type?: string;
  isSample?: "all" | "sample" | "uploaded";
}): Promise<QuestionDTO[]> {
  await ensureSeededOnce();
  const db = await getDb();

  const [subjects, units] = await Promise.all([
    db.collection("subjects").find({}).toArray(),
    db.collection("syllabus_units").find({}).toArray(),
  ]);
  const subjectMap = new Map(
    subjects.map((s) => [
      toId(s._id),
      { code: String(s.code || ""), name: String(s.name || "") },
    ])
  );
  const unitMap = new Map(units.map((u) => [toId(u._id), String(u.title || "")]));

  const query: Record<string, unknown> = {};
  if (filters?.reviewStatus && filters.reviewStatus !== "all") {
    query.reviewStatus = filters.reviewStatus;
  }
  if (filters?.subjectId && filters.subjectId !== "all") {
    const sObjId = toObjectIdOrNull(filters.subjectId);
    if (sObjId) query.subjectId = sObjId;
  }
  if (filters?.type && filters.type !== "all") {
    query.type = filters.type;
  }
  if (filters?.isSample === "sample") {
    query.isSample = true;
  } else if (filters?.isSample === "uploaded") {
    query.isSample = false;
  }

  const docs = await db
    .collection("questions")
    .find(query)
    .sort({ reviewStatus: 1, updatedAt: -1 })
    .limit(250)
    .toArray();

  return docs.map((d) => {
    const sId = toId(d.subjectId);
    const uId = toId(d.unitId);
    const subj = subjectMap.get(sId);
    return {
      id: toId(d._id),
      subjectId: sId,
      subjectCode: subj?.code,
      subjectName: subj?.name,
      unitId: uId,
      unitTitle: unitMap.get(uId),
      topicId: String(d.topicId || ""),
      topicName: String(d.topicName || ""),
      type: d.type as QuestionType,
      difficulty: d.difficulty as DifficultyLevel,
      stem: String(d.stem || ""),
      options: (d.options || []) as QuestionOption[],
      correctOptionId: String(d.correctOptionId || ""),
      explanation: String(d.explanation || ""),
      sourceRef: {
        documentId: String(d.sourceRef?.documentId || ""),
        documentName: String(d.sourceRef?.documentName || ""),
        pageNumber:
          typeof d.sourceRef?.pageNumber === "number"
            ? d.sourceRef.pageNumber
            : undefined,
        pageLabel: String(d.sourceRef?.pageLabel || ""),
        excerpt: String(d.sourceRef?.excerpt || ""),
      },
      reviewStatus: d.reviewStatus as ReviewStatus,
      reviewReason: d.reviewReason ? String(d.reviewReason) : undefined,
      isSample: Boolean(d.isSample),
      metadata: d.metadata,
      createdAt: d.createdAt ? new Date(d.createdAt).toISOString() : undefined,
      updatedAt: d.updatedAt ? new Date(d.updatedAt).toISOString() : undefined,
    };
  });
}
