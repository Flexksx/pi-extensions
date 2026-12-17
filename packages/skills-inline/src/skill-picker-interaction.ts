import { decodeKittyPrintable, type EditorComponent, isKeyRelease } from "@earendil-works/pi-tui";

import { type PickerResult, PickerResultKind } from "./picker.ts";

import type { Skill } from "./skill.ts";

type SkillPickerInteraction =
  | { readonly kind: "idle" }
  | { readonly kind: "selecting"; readonly skills: readonly Skill[] };

interface SkillPickerBinding {
  editor: Pick<EditorComponent, "handleInput" | "insertTextAtCursor">;
  readAvailableSkills: () => readonly Skill[];
  openPicker: (skills: readonly Skill[]) => Promise<PickerResult>;
  requestRender: () => void;
  reportFailure: (error: unknown) => void;
}

export const bindSkillPicker = ({
  editor,
  readAvailableSkills,
  openPicker,
  requestRender,
  reportFailure,
}: SkillPickerBinding): void => {
  const handleInput = editor.handleInput.bind(editor);
  let interaction: SkillPickerInteraction = { kind: "idle" };

  const insertSkillReference = async (): Promise<void> => {
    if (interaction.kind !== "idle") {
      return;
    }
    try {
      interaction = { kind: "selecting", skills: readAvailableSkills() };
      const result = await openPicker(interaction.skills);
      if (result.kind === PickerResultKind.CANCELLED) {
        return;
      }
      const reference = `$${result.name} `;
      if (editor.insertTextAtCursor) {
        editor.insertTextAtCursor(reference);
      } else {
        handleInput(reference);
      }
      return requestRender();
    } catch (error) {
      return reportFailure(error);
    } finally {
      interaction = { kind: "idle" };
    }
  };

  editor.handleInput = (data) => {
    if (isKeyRelease(data)) {
      return handleInput(data);
    }
    const opensPicker = data === "$" || decodeKittyPrintable(data) === "$";
    if (!opensPicker) {
      return handleInput(data);
    }
    return void insertSkillReference();
  };
};
