import { MOVE_CLASSIFICATIONS, MOVE_META, type GameReviewResult } from '@/types/review';

export function exportReviewToMarkdown(review: GameReviewResult): string {
  const { problem, submission, accuracy, performance } = review;

  const badgeSummary = MOVE_CLASSIFICATIONS.filter((k) => review.moveCounts[k] > 0)
    .map((k) => `${MOVE_META[k].symbol} ${k}: **${review.moveCounts[k]}**`)
    .join(' · ');

  const lines: string[] = [
    `# ♟️ CF Game Review — ${problem.contestId}${problem.index}. ${problem.name}`,
    '',
    `- **Accuracy**: **${accuracy}%**`,
    `- **Estimated Performance**: **${performance.rating}** (${performance.rankTitle})`,
    `- **Problem Rating**: ${problem.rating ?? 'Unrated'} ${problem.tags.length ? `(${problem.tags.join(', ')})` : ''}`,
    `- **Submission**: #${submission.submissionId} · ${submission.language} · ${submission.timeConsumedMillis}ms · ${(submission.memoryConsumedBytes / (1024 * 1024)).toFixed(2)}MB`,
    `- **Complexity**: Yours \`${review.yourTimeComplexity}\` / \`${review.yourSpaceComplexity}\` vs Optimal \`${review.optimalTimeComplexity}\` / \`${review.optimalSpaceComplexity}\``,
    `- **Move Breakdown**: ${badgeSummary}`,
    `- **Local Engine**: \`${review.providerUsed} / ${review.modelUsed}\``,
    '',
    `## ${review.headline}`,
    '',
    review.overallSummary,
    '',
    '## Move-by-Move Review',
    '',
  ];

  for (const [idx, move] of review.moves.entries()) {
    const meta = MOVE_META[move.classification];
    lines.push(
      `### ${idx + 1}. [${meta.symbol} ${move.classification.toUpperCase()}] ${move.title} (L${move.startLine}–L${move.endLine})`,
    );
    lines.push('');
    lines.push(move.coachComment);
    if (move.bestLineCode) {
      lines.push('');
      lines.push(`**Best Line${move.bestLineTitle ? `: ${move.bestLineTitle}` : ''}**`);
      lines.push('```cpp');
      lines.push(move.bestLineCode);
      lines.push('```');
      if (move.bestLineExplanation) {
        lines.push(move.bestLineExplanation);
      }
    }
    lines.push('');
  }

  if (review.antiHackFindings.length > 0) {
    lines.push('## Anti-Hack Radar');
    lines.push('');
    for (const ah of review.antiHackFindings) {
      lines.push(
        `- **[${ah.riskLevel.toUpperCase()}] ${ah.title}** (L${ah.startLine}–L${ah.endLine}): ${ah.explanation} — *Fix*: ${ah.fixSuggestion}`,
      );
    }
    lines.push('');
  }

  if (review.journey.length > 1) {
    lines.push('## Submission Journey');
    lines.push('');
    if (review.journeySummary) {
      lines.push(review.journeySummary);
      lines.push('');
    }
    for (const step of review.journey) {
      lines.push(
        `- **Attempt #${step.attemptNumber}** (#${step.submissionId}) — \`${step.verdict}\` (${step.passedTestCount} tests, ${step.timeConsumedMillis}ms, eval ${step.evalScore >= 0 ? '+' : ''}${step.evalScore})${step.coachNote ? `: ${step.coachNote}` : ''}`,
      );
    }
    lines.push('');
  }

  return lines.join('\n');
}
