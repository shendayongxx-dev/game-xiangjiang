"use strict";
function evaluatePersonality(answers, questions, tieBreakChoice = null) {
  const scores = {H: 0, L: 0, C: 0};
  const expectedIds = ['Q01', 'Q02', 'Q03', 'Q04', 'Q05', 'Q06'];
  if (!Array.isArray(questions) || questions.length !== 6 ||
      expectedIds.some(id => questions.filter(q => q.id === id).length !== 1)) {
    return {status: 'invalid_config'};
  }

  const missing = [];
  const invalid = [];
  for (const q of questions) {
    const selectedId = answers?.[q.id];
    if (selectedId == null) {
      missing.push(q.id);
      continue;
    }
    const option = q.options.find(o => o.id === selectedId);
    if (!option || !Object.hasOwn(scores, option.axis)) {
      invalid.push(q.id);
      continue;
    }
    scores[option.axis] += 1;
  }
  if (invalid.length) return {status: 'invalid_answers', invalid};
  if (missing.length) return {status: 'incomplete', missing};

  const pairScores = {
    HL: scores.H + scores.L,
    HC: scores.H + scores.C,
    LC: scores.L + scores.C
  };
  const maximum = Math.max(...Object.values(pairScores));
  const candidates = Object.keys(pairScores).filter(id => pairScores[id] === maximum);
  if (candidates.length === 1) {
    return {status: 'complete', scores, pairScores, personaId: candidates[0],
            tieBreakChoice: null};
  }
  if (!candidates.includes(tieBreakChoice)) {
    return {status: 'needs_tiebreak', scores, pairScores, candidates};
  }
  return {status: 'complete', scores, pairScores, personaId: tieBreakChoice,
          tieBreakChoice};
}
