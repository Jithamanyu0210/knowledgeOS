import { NextFunction, Request, Response } from 'express';
import { repositories } from '../repositories/index.js';

export async function getAnalyticsOverview(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const userId = req.user!.id;
    const [
      documents,
      notes,
      conversations,
      concepts,
      quizzes,
      attempts,
      flashcards,
      flashcardReviews,
      revisions,
      activities,
    ] = await Promise.all([
      repositories.documents.findByUser(userId),
      repositories.notes.findByUser(userId),
      repositories.conversations.findByUser(userId),
      repositories.graph.getNodes(userId),
      repositories.quizzes.findQuizzesByUser(userId),
      repositories.quizzes.findAttemptsByUser(userId),
      repositories.flashcards.findByUser(userId),
      repositories.flashcards.findReviewsByUser(userId),
      repositories.revisions.findByUser(userId),
      repositories.activities.findByUser(userId, 200),
    ]);

    // Topic mastery & Knowledge Gap Detection computed purely from real attempts + flashcards
    const topicStats = new Map<
      string,
      {
        topic: string;
        correct: number;
        total: number;
        difficultCards: number;
        easyCards: number;
        incorrectCount: number;
      }
    >();

    for (const attempt of attempts) {
      for (const [topicName, breakdown] of Object.entries(attempt.topicBreakdown)) {
        const entry = topicStats.get(topicName) ?? {
          topic: topicName,
          correct: 0,
          total: 0,
          difficultCards: 0,
          easyCards: 0,
          incorrectCount: 0,
        };
        entry.correct += breakdown.correct;
        entry.total += breakdown.total;
        entry.incorrectCount += breakdown.total - breakdown.correct;
        topicStats.set(topicName, entry);
      }
    }

    for (const card of flashcards) {
      if (!card.lastDifficulty) continue;
      const entry = topicStats.get(card.topic) ?? {
        topic: card.topic,
        correct: 0,
        total: 0,
        difficultCards: 0,
        easyCards: 0,
        incorrectCount: 0,
      };
      if (card.lastDifficulty === 'difficult') entry.difficultCards += 1;
      if (card.lastDifficulty === 'easy') entry.easyCards += 1;
      topicStats.set(card.topic, entry);
    }

    const topicMastery = Array.from(topicStats.values()).map((t) => {
      const quizAccuracy = t.total > 0 ? (t.correct / t.total) * 100 : null;
      const cardTotal = t.easyCards + t.difficultCards;
      const cardScore = cardTotal > 0 ? (t.easyCards / cardTotal) * 100 : null;

      let masteryScore = 0;
      if (quizAccuracy !== null && cardScore !== null) {
        masteryScore = Math.round(quizAccuracy * 0.7 + cardScore * 0.3);
      } else if (quizAccuracy !== null) {
        masteryScore = Math.round(quizAccuracy);
      } else if (cardScore !== null) {
        masteryScore = Math.round(cardScore);
      }

      return {
        topic: t.topic,
        masteryScore,
        quizAccuracy: quizAccuracy !== null ? Math.round(quizAccuracy) : null,
        questionsAnswered: t.total,
        incorrectCount: t.incorrectCount,
        difficultFlashcards: t.difficultCards,
        status: masteryScore >= 75 ? 'strong' : masteryScore >= 50 ? 'developing' : 'weak',
      };
    });

    const weakTopics = topicMastery
      .filter((t) => t.status === 'weak' || t.status === 'developing')
      .sort((a, b) => a.masteryScore - b.masteryScore);
    const strongTopics = topicMastery
      .filter((t) => t.status === 'strong')
      .sort((a, b) => b.masteryScore - a.masteryScore);

    // Weekly activity (last 7 days)
    const weeklyActivity = buildDailySeries(7, activities, attempts, flashcardReviews, revisions);
    // Monthly activity (last 30 days grouped into 4 weeks or daily)
    const monthlyActivity = buildDailySeries(30, activities, attempts, flashcardReviews, revisions);

    const quizScoreTrend = attempts
      .slice(0, 15)
      .reverse()
      .map((a) => ({
        date: a.completedAt.slice(0, 10),
        title: a.quizTitle,
        score: a.percentage,
      }));

    const pendingRevisions = revisions.filter((r) => r.status === 'pending');
    const completedRevisions = revisions.filter((r) => r.status === 'completed');
    const averageQuizScore =
      attempts.length > 0
        ? Math.round(attempts.reduce((acc, a) => acc + a.percentage, 0) / attempts.length)
        : 0;

    // ─── Automatic Long-Term Reassessment (Gap Detector) ─────────────────────
    const lastAssessedByTopic = new Map<string, number>();
    for (const attempt of attempts) {
      const ts = new Date(attempt.completedAt).getTime();
      for (const topicName of Object.keys(attempt.topicBreakdown)) {
        const prev = lastAssessedByTopic.get(topicName) ?? 0;
        if (ts > prev) lastAssessedByTopic.set(topicName, ts);
      }
    }
    for (const card of flashcards) {
      if (card.reviewCount > 0) {
        const ts = new Date(card.updatedAt).getTime();
        const prev = lastAssessedByTopic.get(card.topic) ?? 0;
        if (ts > prev) lastAssessedByTopic.set(card.topic, ts);
      }
    }

    const nowMs = Date.now();
    const dueReassessments = topicMastery
      .map((t) => {
        const lastTs = lastAssessedByTopic.get(t.topic) ?? 0;
        const daysSince = lastTs > 0 ? Math.floor((nowMs - lastTs) / 86_400_000) : 999;
        let intervalLabel = '';
        let priority: 'high' | 'medium' | 'low' = 'low';
        let due = false;

        if (daysSince >= 365) {
          intervalLabel = '1-Year Overdue';
          priority = 'high';
          due = true;
        } else if (daysSince >= 180) {
          intervalLabel = '180-Day Review';
          priority = 'high';
          due = true;
        } else if (daysSince >= 90) {
          intervalLabel = '90-Day Review';
          priority = 'high';
          due = true;
        } else if (daysSince >= 30) {
          intervalLabel = '30-Day Review';
          priority = 'medium';
          due = true;
        } else if (t.masteryScore < 65 && daysSince >= 3) {
          intervalLabel = 'Weak Mastery';
          priority = 'high';
          due = true;
        }

        if (!due) return null;
        return {
          topic: t.topic,
          masteryScore: t.masteryScore,
          daysSinceLastAssessment: daysSince === 999 ? null : daysSince,
          intervalLabel,
          priority,
          recommendedAction: t.difficultFlashcards > 0 ? 'flashcards' : 'quiz',
        };
      })
      .filter((item): item is NonNullable<typeof item> => item !== null)
      .sort((a, b) => {
        const pOrder = { high: 0, medium: 1, low: 2 };
        return pOrder[a.priority] - pOrder[b.priority] || a.masteryScore - b.masteryScore;
      });

    // ─── Real Gamification (Streaks, XP, Levels, Milestone Badges) ───────────
    const activeDateSet = new Set<string>();
    const addDate = (iso?: string) => {
      if (iso && iso.length >= 10) activeDateSet.add(iso.slice(0, 10));
    };
    for (const a of attempts) addDate(a.completedAt);
    for (const r of flashcardReviews) addDate(r.reviewedAt);
    for (const rev of completedRevisions) addDate(rev.completedAt);
    for (const doc of documents) addDate(doc.createdAt);
    for (const n of notes) addDate(n.createdAt);

    const sortedDates = Array.from(activeDateSet).sort();
    let longestStreak = 0;
    let running = 0;
    let prevDateMs: number | null = null;
    for (const dateStr of sortedDates) {
      const ms = new Date(`${dateStr}T00:00:00Z`).getTime();
      if (prevDateMs !== null && ms - prevDateMs === 86_400_000) {
        running += 1;
      } else {
        running = 1;
      }
      if (running > longestStreak) longestStreak = running;
      prevDateMs = ms;
    }

    const todayStr = new Date().toISOString().slice(0, 10);
    const yesterdayStr = new Date(nowMs - 86_400_000).toISOString().slice(0, 10);
    let currentStreak = 0;
    if (activeDateSet.has(todayStr) || activeDateSet.has(yesterdayStr)) {
      let checkMs = activeDateSet.has(todayStr)
        ? new Date(`${todayStr}T00:00:00Z`).getTime()
        : new Date(`${yesterdayStr}T00:00:00Z`).getTime();
      while (activeDateSet.has(new Date(checkMs).toISOString().slice(0, 10))) {
        currentStreak += 1;
        checkMs -= 86_400_000;
      }
    }

    const totalXp =
      attempts.length * 40 +
      flashcardReviews.length * 10 +
      completedRevisions.length * 30 +
      documents.length * 25 +
      notes.length * 15 +
      currentStreak * 15;
    const xpPerLevel = 250;
    const level = Math.floor(totalXp / xpPerLevel) + 1;
    const xpInCurrentLevel = totalXp % xpPerLevel;
    const hasPerfectQuiz = attempts.some((a) => a.percentage === 100);
    const perfectQuizDate = attempts.find((a) => a.percentage === 100)?.completedAt ?? null;
    const firstActivityDate = sortedDates[0] ?? null;
    const firstQuizDate = attempts.length > 0 ? attempts[attempts.length - 1].completedAt : null;
    const firstReviewDate =
      flashcardReviews.length > 0 ? flashcardReviews[flashcardReviews.length - 1].reviewedAt : null;

    const badges = [
      { id: 'first_step', name: 'First Step', category: 'Learning Consistency', description: 'Complete your first meaningful learning activity.', unlockCondition: '1 active learning day', dateEarned: firstActivityDate, progress: Math.min(1, sortedDates.length), target: 1, unlocked: sortedDates.length >= 1 },
      { id: 'streak_3', name: '3-Day Streak', category: 'Learning Consistency', description: 'Learn for 3 consecutive days.', unlockCondition: 'Reach a 3-day streak', dateEarned: longestStreak >= 3 ? sortedDates[sortedDates.length - 1] ?? null : null, progress: Math.min(3, longestStreak), target: 3, unlocked: longestStreak >= 3 },
      { id: 'streak_7', name: '7-Day Streak', category: 'Learning Consistency', description: 'Maintain a full week of daily learning.', unlockCondition: 'Reach a 7-day streak', dateEarned: longestStreak >= 7 ? sortedDates[sortedDates.length - 1] ?? null : null, progress: Math.min(7, longestStreak), target: 7, unlocked: longestStreak >= 7 },
      { id: 'streak_30', name: '30-Day Streak', category: 'Learning Consistency', description: 'Build a strong 30-day learning habit.', unlockCondition: 'Reach a 30-day streak', dateEarned: longestStreak >= 30 ? sortedDates[sortedDates.length - 1] ?? null : null, progress: Math.min(30, longestStreak), target: 30, unlocked: longestStreak >= 30 },
      { id: 'doc_collector', name: 'Knowledge Collector', category: 'Knowledge Building', description: 'Build your personal library with uploaded files.', unlockCondition: 'Upload 10 documents', dateEarned: documents.length >= 10 ? documents[9].createdAt : null, progress: Math.min(10, documents.length), target: 10, unlocked: documents.length >= 10 },
      { id: 'concept_explorer', name: 'Knowledge Explorer', category: 'Knowledge Building', description: 'Extract important concepts into your Knowledge Graph.', unlockCondition: 'Extract 25 concepts', dateEarned: concepts.length >= 25 ? concepts[0]?.createdAt ?? null : null, progress: Math.min(25, concepts.length), target: 25, unlocked: concepts.length >= 25 },
      { id: 'note_master', name: 'Note Master', category: 'Knowledge Building', description: 'Capture structured knowledge in Markdown notes.', unlockCondition: 'Create 20 notes', dateEarned: notes.length >= 20 ? notes[0]?.createdAt ?? null : null, progress: Math.min(20, notes.length), target: 20, unlocked: notes.length >= 20 },
      { id: 'quiz_beginner', name: 'Quiz Beginner', category: 'Quiz Achievements', description: 'Test your understanding with your first quiz.', unlockCondition: 'Complete 1 quiz', dateEarned: firstQuizDate, progress: Math.min(1, attempts.length), target: 1, unlocked: attempts.length >= 1 },
      { id: 'perfect_score', name: 'Perfect Score', category: 'Quiz Achievements', description: 'Achieve 100% accuracy on any quiz.', unlockCondition: 'Score 100% in a quiz', dateEarned: perfectQuizDate, progress: hasPerfectQuiz ? 1 : 0, target: 1, unlocked: hasPerfectQuiz },
      { id: 'quiz_champion', name: 'Quiz Champion', category: 'Quiz Achievements', description: 'Demonstrate mastery through consistent quizzing.', unlockCondition: 'Complete 25 quizzes', dateEarned: attempts.length >= 25 ? attempts[0]?.completedAt ?? null : null, progress: Math.min(25, attempts.length), target: 25, unlocked: attempts.length >= 25 },
      { id: 'flashcard_starter', name: 'Flashcard Starter', category: 'Flashcard Achievements', description: 'Begin active recall by reviewing a flashcard.', unlockCondition: 'Review 1 flashcard', dateEarned: firstReviewDate, progress: Math.min(1, flashcardReviews.length), target: 1, unlocked: flashcardReviews.length >= 1 },
      { id: 'memory_builder', name: 'Memory Builder', category: 'Flashcard Achievements', description: 'Strengthen long-term retention with 100 reviews.', unlockCondition: 'Review 100 flashcards', dateEarned: flashcardReviews.length >= 100 ? flashcardReviews[0]?.reviewedAt ?? null : null, progress: Math.min(100, flashcardReviews.length), target: 100, unlocked: flashcardReviews.length >= 100 },
      { id: 'revision_master', name: 'Revision Master', category: 'Revision Achievements', description: 'Complete 50 scheduled spaced-repetition tasks.', unlockCondition: 'Complete 50 revisions', dateEarned: completedRevisions.length >= 50 ? completedRevisions[0]?.completedAt ?? null : null, progress: Math.min(50, completedRevisions.length), target: 50, unlocked: completedRevisions.length >= 50 },
    ];

    const levelNames = [
      'Curious Mind',
      'Active Learner',
      'Knowledge Builder',
      'Dedicated Scholar',
      'Deep Thinker',
      'Mastery Seeker',
      'Grand Scholar',
      'KnowledgeOS Master',
    ];
    const levelMilestones = levelNames.map((title, idx) => ({
      level: idx + 1,
      title,
      minXp: idx * xpPerLevel,
      maxXp: (idx + 1) * xpPerLevel,
      reached: totalXp >= idx * xpPerLevel,
    }));

    const xpBreakdown = [
      { key: 'quizzes', label: 'Quizzes Completed', count: attempts.length, xpPerUnit: 40, xp: attempts.length * 40 },
      { key: 'revisions', label: 'Revisions Completed', count: completedRevisions.length, xpPerUnit: 30, xp: completedRevisions.length * 30 },
      { key: 'documents', label: 'Documents Uploaded', count: documents.length, xpPerUnit: 25, xp: documents.length * 25 },
      { key: 'notes', label: 'Notes Created', count: notes.length, xpPerUnit: 15, xp: notes.length * 15 },
      { key: 'flashcards', label: 'Flashcards Reviewed', count: flashcardReviews.length, xpPerUnit: 10, xp: flashcardReviews.length * 10 },
      { key: 'streak', label: 'Current Streak Bonus', count: currentStreak, xpPerUnit: 15, xp: currentStreak * 15 },
    ];

    const xpHistory = [
      ...attempts.map((a) => ({ id: `quiz-${a.id}`, type: 'Quiz', title: `Completed quiz "${a.quizTitle}"`, xp: 40, createdAt: a.completedAt })),
      ...completedRevisions.map((r) => ({ id: `rev-${r.id}`, type: 'Revision', title: `Completed revision "${r.title}"`, xp: 30, createdAt: r.completedAt || r.updatedAt })),
      ...documents.map((d) => ({ id: `doc-${d.id}`, type: 'Document', title: `Uploaded "${d.title}"`, xp: 25, createdAt: d.createdAt })),
      ...notes.map((n) => ({ id: `note-${n.id}`, type: 'Note', title: `Created note "${n.title}"`, xp: 15, createdAt: n.createdAt })),
      ...flashcardReviews.map((f) => ({ id: `fc-${f.id}`, type: 'Flashcard', title: `Reviewed flashcard (${f.rating})`, xp: 10, createdAt: f.reviewedAt })),
    ]
      .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())
      .slice(0, 30);

    res.status(200).json({
      success: true,
      data: {
        totals: {
          documents: documents.length,
          completedDocuments: documents.filter((d) => d.status === 'Completed').length,
          notes: notes.length,
          concepts: concepts.length,
          quizzes: quizzes.length,
          quizAttempts: attempts.length,
          averageQuizScore,
          flashcards: flashcards.length,
          flashcardReviews: flashcardReviews.length,
          pendingRevisions: pendingRevisions.length,
          completedRevisions: completedRevisions.length,
          conversations: conversations.length,
        },
        recentDocuments: documents.slice(0, 5),
        recentConversations: conversations.slice(0, 5),
        recentActivity: activities.slice(0, 10),
        upcomingRevisions: pendingRevisions.slice(0, 5),
        topicMastery,
        dueReassessments,
        gamification: {
          currentStreak,
          longestStreak,
          totalActiveDays: sortedDates.length,
          lastActivityDate: sortedDates[sortedDates.length - 1] ?? null,
          totalXp,
          level,
          levelTitle: levelNames[Math.min(level - 1, levelNames.length - 1)],
          xpInCurrentLevel,
          xpForNextLevel: xpPerLevel,
          badges,
          levelMilestones,
          xpBreakdown,
          xpHistory,
        },
        knowledgeGaps: {
          weakTopics,
          strongTopics,
          frequentlyIncorrectConcepts: weakTopics
            .filter((t) => t.incorrectCount > 0)
            .map((t) => ({ topic: t.topic, incorrectCount: t.incorrectCount })),
          recommendedTopics: weakTopics.slice(0, 4).map((t) => t.topic),
          areasRequiringRevision: pendingRevisions.slice(0, 5),
        },
        weeklyActivity,
        monthlyActivity,
        quizScoreTrend,
      },
    });
  } catch (err) {
    next(err);
  }
}

function buildDailySeries(
  days: number,
  activities: Array<{ createdAt: string }>,
  attempts: Array<{ completedAt: string }>,
  reviews: Array<{ reviewedAt: string }>,
  revisions: Array<{ completedAt?: string }>
) {
  const result: Array<{
    date: string;
    label: string;
    activities: number;
    quizzes: number;
    reviews: number;
    revisions: number;
  }> = [];

  const today = new Date();
  for (let i = days - 1; i >= 0; i--) {
    const d = new Date(today);
    d.setDate(today.getDate() - i);
    const isoDate = d.toISOString().slice(0, 10);
    const label = d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });

    result.push({
      date: isoDate,
      label,
      activities: activities.filter((a) => a.createdAt.startsWith(isoDate)).length,
      quizzes: attempts.filter((a) => a.completedAt.startsWith(isoDate)).length,
      reviews: reviews.filter((r) => r.reviewedAt.startsWith(isoDate)).length,
      revisions: revisions.filter((r) => r.completedAt?.startsWith(isoDate)).length,
    });
  }
  return result;
}
