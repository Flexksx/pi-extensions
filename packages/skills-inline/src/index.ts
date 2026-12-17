import { readFileSync } from "node:fs";

import { CustomEditor, type ExtensionAPI } from "@earendil-works/pi-coding-agent";
import { Text } from "@earendil-works/pi-tui";

import { pickSkill } from "./picker.ts";
import { bindSkillPicker } from "./skill-picker-interaction.ts";
import { registerSkillTool } from "./skill-tool.ts";
import { type LoadedSkill, matchSkill, type Skill, SkillMatchKind } from "./skill.ts";

const CUSTOM_TYPE = "user-invoked-skills";
const SKILL_GLYPH = "\uF02D";
const SKILL_PREFIX = "skill:";
const TOKEN_PATTERN = /[$/]([a-z0-9][a-z0-9-]*)/gi;
const MIN_TOKEN_LENGTH = 2;

const availableSkills = (pi: ExtensionAPI): Skill[] => {
  return pi
    .getCommands()
    .filter((command) => {
      return command.source === "skill";
    })
    .map((command) => {
      return {
        name: command.name.slice(SKILL_PREFIX.length),
        path: command.sourceInfo.path,
        description: command.description,
      };
    });
};

export default (pi: ExtensionAPI) => {
  registerSkillTool(pi);

  pi.on("session_start", (_event, ctx) => {
    if (ctx.mode !== "tui") {
      return;
    }
    const previous = ctx.ui.getEditorComponent();
    ctx.ui.setEditorComponent((tui, theme, keybindings) => {
      const editor =
        previous?.(tui, theme, keybindings) ?? new CustomEditor(tui, theme, keybindings);
      bindSkillPicker({
        editor,
        readAvailableSkills: () => {
          return availableSkills(pi);
        },
        openPicker: (skills) => {
          return pickSkill(skills, ctx);
        },
        requestRender: () => {
          return tui.requestRender();
        },
        reportFailure: (error) => {
          return ctx.ui.notify(`Skill picker failed: ${String(error)}`, "error");
        },
      });
      return editor;
    });
  });

  pi.registerMessageRenderer<{ skills: string[] }>(CUSTOM_TYPE, (message, { expanded }, theme) => {
    const names = message.details?.skills.join(", ") ?? "";
    const header = `${theme.fg("accent", SKILL_GLYPH)} ${theme.fg("dim", names)}`;
    if (!expanded) {
      return new Text(header, 0, 0);
    }
    const body = typeof message.content === "string" ? message.content : "";
    return new Text(`${header}\n${theme.fg("dim", body)}`, 0, 0);
  });

  pi.on("before_agent_start", async (event, ctx) => {
    if (event.messageType !== "user" || !/[/$]/.test(event.prompt)) {
      return undefined;
    }

    const skills = availableSkills(pi);

    const matched = new Map<string, Skill>();
    const ambiguous: string[] = [];

    for (const match of event.prompt.matchAll(TOKEN_PATTERN)) {
      const token = match[0].slice(1);
      if (token.length < MIN_TOKEN_LENGTH) {
        continue;
      }
      const result = matchSkill(token.toLowerCase(), skills);
      switch (result.kind) {
        case SkillMatchKind.MATCHED:
          matched.set(result.skill.name, result.skill);
          break;
        case SkillMatchKind.AMBIGUOUS: {
          const names = result.skills
            .map((candidate) => {
              return candidate.name;
            })
            .join(", ");
          ambiguous.push(`${match[0]} matches ${names}`);
          break;
        }
        case SkillMatchKind.UNMATCHED:
          break;
      }
    }

    if (ambiguous.length > 0) {
      ctx.ui.notify(ambiguous.join("\n"), "warning");
    }
    const loaded: LoadedSkill[] = [];
    for (const skill of matched.values()) {
      try {
        loaded.push({ skill, body: readFileSync(skill.path, "utf8").trim() });
      } catch (error) {
        ctx.ui.notify(`Cannot read ${skill.path}: ${String(error)}`, "error");
      }
    }
    if (loaded.length === 0) {
      return undefined;
    }

    return {
      message: {
        customType: CUSTOM_TYPE,
        content: `<user_invoked_skills>\n${loaded
          .map(({ skill, body }) => {
            return `<skill name="${skill.name}" location="${skill.path}">\n${body}\n</skill>`;
          })
          .join("\n\n")}\n</user_invoked_skills>`,
        display: true,
        details: {
          skills: loaded.map(({ skill }) => {
            return skill.name;
          }),
        },
      },
    };
  });
};
