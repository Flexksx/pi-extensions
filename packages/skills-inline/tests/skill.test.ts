import assert from "node:assert/strict";
import test from "node:test";

import { matchSkill, SkillMatchKind, type Skill } from "../src/skill.ts";

const skills: Skill[] = [
  { name: "code-quality", path: "/skills/code-quality" },
  { name: "code-investigation", path: "/skills/code-investigation" },
  { name: "nix-ops", path: "/skills/nix-ops" },
];

void test("matchSkill_exact name_returns that skill", () => {
  const result = matchSkill("nix-ops", skills);

  assert.deepEqual(result, { kind: SkillMatchKind.MATCHED, skill: skills[2] });
});

void test("matchSkill_unique prefix_returns that skill", () => {
  const result = matchSkill("nix", skills);

  assert.deepEqual(result, { kind: SkillMatchKind.MATCHED, skill: skills[2] });
});

void test("matchSkill_shared prefix_returns every candidate", () => {
  const result = matchSkill("code", skills);

  assert.deepEqual(result, {
    kind: SkillMatchKind.AMBIGUOUS,
    skills: [skills[0], skills[1]],
  });
});

void test("matchSkill_missing prefix_returns unmatched", () => {
  const result = matchSkill("python", skills);

  assert.deepEqual(result, { kind: SkillMatchKind.UNMATCHED });
});
