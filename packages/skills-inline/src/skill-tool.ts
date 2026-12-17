import { readFile } from "node:fs/promises";

import { defineTool, stripFrontmatter } from "@earendil-works/pi-coding-agent";
import { Container, Text } from "@earendil-works/pi-tui";
import { Type } from "typebox";

import type { ExtensionAPI, Skill } from "@earendil-works/pi-coding-agent";

const SKILL_TOOL = "skill";
const BRAIN_GLYPH = "\u{F09D1}";

export const registerSkillTool = (pi: ExtensionAPI): void => {
  let modelSkills: readonly Skill[] = [];

  pi.on("before_agent_start", ({ systemPromptOptions: options }) => {
    modelSkills = options.skills.filter((skill) => {
      return !skill.disableModelInvocation;
    });
    if (!options.selectedTools.includes(SKILL_TOOL) || options.hiddenTools.includes(SKILL_TOOL)) {
      return;
    }
    if (modelSkills.length === 0) {
      return;
    }
    const catalog = modelSkills.map(({ name, description }) => {
      return `- ${name}: ${description}`;
    });
    options.sections.skills = [
      "Call the skill tool with the exact skill name when the task matches its description. Do not read SKILL.md directly to load a skill.",
      ...catalog,
    ].join("\n");
  });

  pi.registerTool(
    defineTool({
      name: SKILL_TOOL,
      label: "Load skill",
      description: "Load the instructions for an installed skill by its exact name, not its path.",
      promptSnippet: "Load an installed skill by name",
      parameters: Type.Object(
        { skill: Type.String({ description: "Exact skill name from the skill catalog." }) },
        { additionalProperties: false },
      ),
      async execute(_callId, { skill: name }, signal) {
        const skill = modelSkills.find((candidate) => {
          return candidate.name === name;
        });
        if (!skill) {
          throw new Error(`Skill "${name}" is not available to the model.`);
        }
        const body = stripFrontmatter(
          await readFile(skill.filePath, { encoding: "utf8", signal }),
        ).trim();
        const text = `<skill name="${skill.name}" location="${skill.filePath}">\nReferences are relative to ${skill.baseDir}.\n\n${body}\n</skill>`;
        return { content: [{ type: "text", text }], details: undefined };
      },
      renderCall({ skill }: Partial<{ skill: string }>, theme) {
        const title = theme.fg("toolTitle", theme.bold(`${BRAIN_GLYPH} Skill`));
        return new Text(`${title} ${theme.fg("muted", skill ?? "")}`, 0, 0);
      },
      renderResult({ content }, { expanded }, theme, { isError }) {
        if (!expanded && !isError) {
          return new Container();
        }
        const text = content
          .flatMap((part) => {
            return part.type === "text" ? [part.text] : [];
          })
          .join("\n");
        return new Text(theme.fg(isError ? "error" : "dim", text), 0, 0);
      },
    }),
  );
};
