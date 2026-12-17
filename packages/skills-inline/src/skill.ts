export interface Skill {
  name: string;
  path: string;
  description?: string;
}

export interface LoadedSkill {
  skill: Skill;
  body: string;
}

export enum SkillMatchKind {
  MATCHED,
  AMBIGUOUS,
  UNMATCHED,
}

export type SkillMatch =
  | { kind: SkillMatchKind.MATCHED; skill: Skill }
  | { kind: SkillMatchKind.AMBIGUOUS; skills: [Skill, Skill, ...Skill[]] }
  | { kind: SkillMatchKind.UNMATCHED };

export const matchSkill = (token: string, skills: Skill[]): SkillMatch => {
  const exact = skills.find((skill) => {
    return skill.name === token;
  });
  if (exact) {
    return { kind: SkillMatchKind.MATCHED, skill: exact };
  }
  const matches = skills.filter((skill) => {
    return skill.name.startsWith(token);
  });
  const first = matches.at(0);
  if (!first) {
    return { kind: SkillMatchKind.UNMATCHED };
  }
  const second = matches.at(1);
  if (!second) {
    return { kind: SkillMatchKind.MATCHED, skill: first };
  }
  return { kind: SkillMatchKind.AMBIGUOUS, skills: [first, second, ...matches.slice(2)] };
};
