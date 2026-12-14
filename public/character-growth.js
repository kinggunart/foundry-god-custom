// Recorded activity is game experience, not a benchmark of model capability.
export const SKILL_NAMES = { code: '코딩', research: '조사·설계', art: '비주얼·3D', ops: '자동화·도구' };

export function skillFor(agent) {
  const text = `${agent.activity?.action || ''} ${agent.activity?.label || ''} ${agent.activity?.detail || ''}`;
  if (/blender|c4d|render|이미지|영상|모델링|렌더|3d|higgsfield/i.test(text)) return 'art';
  if (/search|research|thinking|검색|조사|분석|설계|검토/i.test(text)) return 'research';
  if (/coding|edit|write|코드|수정|작성|구현|테스트/i.test(text)) return 'code';
  if (/terminal|tool|도구|실행|배포|자동화/i.test(text)) return 'ops';
  return null;
}

export function levelFor(xp) {
  const level = 1 + Math.floor(Math.sqrt(xp / 20));
  const start = 20 * (level - 1) ** 2;
  const end = 20 * level ** 2;
  return { level, percent: Math.floor(100 * (xp - start) / (end - start)), remaining: end - xp };
}

export function recordActivity(records, agents) {
  let changed = false;
  for (const a of agents) {
    const skill = skillFor(a);
    const complete = a.runStatus === 'completed';
    if ((!a.isBusy && !complete) || !a.liveStepId) continue;
    const key = `${a.id}:${a.liveStepId}:${complete ? 'done' : 'step'}`;
    const entry = records[a.id] ||= { xp: 0, skills: {}, seen: [], steps: 0, completed: 0 };
    if (entry.seen.includes(key)) continue;
    entry.seen.push(key);
    // Bound local history. A character's live step does not change during an SSE refresh.
    entry.seen = entry.seen.slice(-1000);
    const points = complete ? 20 : 2;
    entry.xp += points;
    entry.steps += complete ? 0 : 1;
    entry.completed += complete ? 1 : 0;
    if (skill) entry.skills[skill] = (entry.skills[skill] || 0) + points;
    changed = true;
  }
  return changed;
}

export function growthFor(records, id) {
  const entry = records[id] || { xp: 0, skills: {}, steps: 0, completed: 0 };
  return { ...entry, ...levelFor(entry.xp), skills: Object.entries(entry.skills).sort((a,b) => b[1]-a[1]).map(([key,xp]) => ({ name: SKILL_NAMES[key], xp, ...levelFor(xp) })) };
}
