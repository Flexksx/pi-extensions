import type { SessionEntry, UsageRecord } from "@earendil-works/pi-coding-agent";

type ModelAttribution = Pick<UsageRecord, "provider" | "model">;

export const getChildUsage = (
  entries: readonly SessionEntry[],
  initialModel: ModelAttribution,
): UsageRecord[] => {
  const records: UsageRecord[] = [];
  let model = initialModel;
  for (const entry of entries) {
    if (entry.type === "model_change") {
      model = { provider: entry.provider, model: entry.modelId };
    } else if (entry.type === "usage") {
      records.push(entry);
    } else if (entry.type === "message" && entry.message.role === "assistant") {
      const { message } = entry;
      model = { provider: message.provider, model: message.model };
      records.push({ ...model, kind: "subagent", usage: message.usage });
    } else if ("usage" in entry && entry.usage) {
      records.push({ ...model, kind: "subagent", usage: entry.usage });
    }
  }
  return records;
};
