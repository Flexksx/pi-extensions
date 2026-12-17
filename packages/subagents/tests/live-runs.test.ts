import assert from "node:assert/strict";
import { test } from "node:test";

import { createLiveRuns } from "../src/runtime/live-runs.ts";

import type { RunOutcome } from "../src/core/run/application/use-case.ts";
import type { ChildRun } from "../src/runtime/live-runs.ts";

const task = { title: "trace-parser", task: "Trace how the parser handles input" };

test("a child transcript is visible during the run and survives cancellation", async () => {
  const runs = createLiveRuns();
  const started = Promise.withResolvers<void>();
  const result = Promise.withResolvers<RunOutcome>();
  const activity = {
    messages: [{ role: "user" as const, content: task.task, timestamp: 0 }],
    cost: 0.02,
    cacheRead: 1024,
  };
  const ticket = runs.launch(task, async () => {
    return {
      run(_task, _progress, publishActivity) {
        publishActivity(activity);
        started.resolve();
        return result.promise;
      },
      abort: async () => {
        return undefined;
      },
      dispose: () => {
        return undefined;
      },
    };
  });
  await Promise.race([started.promise, ticket.finished]);
  const duringRun = runs.find(ticket.id)?.activity;
  result.resolve({ kind: "canceled" });
  assert.deepEqual([duringRun, (await ticket.finished).activity], [activity, activity]);
});

test("shutdown waits for a running child to finish after it acknowledges the abort", async () => {
  const runs = createLiveRuns();
  const started = Promise.withResolvers<void>();
  const abortRequested = Promise.withResolvers<void>();
  const result = Promise.withResolvers<RunOutcome>();
  let disposed = false;
  runs.launch(task, async () => {
    return {
      run() {
        started.resolve();
        return result.promise;
      },
      async abort() {
        abortRequested.resolve();
      },
      dispose() {
        disposed = true;
      },
    };
  });
  await started.promise;

  const closed = runs.close().then(() => {
    return disposed;
  });
  await abortRequested.promise;
  result.resolve({ kind: "canceled" });

  assert.equal(await closed, true);
});

test("listActive_keeps unfinished runs and leaves finished runs in history", async () => {
  const runs = createLiveRuns();
  const failed = runs.launch(task, () => {
    return Promise.reject(new Error("no model"));
  });
  await failed.finished;
  const opening = Promise.withResolvers<ChildRun>();
  const starting = runs.launch(task, () => {
    return opening.promise;
  });

  assert.deepEqual(runs.listActive(), [{ ...task, id: starting.id, kind: "starting" }]);
  assert.equal(runs.find(failed.id)?.kind, "finished");

  opening.reject(new Error("no model"));
  await starting.finished;
});

test("listSummaries_history_keeps finished runs searchable without their outcomes", async () => {
  const runs = createLiveRuns();
  const failed = runs.launch(task, () => {
    return Promise.reject(new Error("no model"));
  });
  await failed.finished;

  const summaries = runs.listSummaries();

  assert.deepEqual(summaries, [{ id: failed.id, ...task }]);
});

test("launch_titles outside two or three words cannot create runs", () => {
  const runs = createLiveRuns();

  assert.throws(
    () => {
      runs.launch({ ...task, title: "Parser" }, () => {
        assert.fail("An invalid title must not open a child");
      });
    },
    { message: "A run title must contain two or three words in kebab-case" },
  );
  assert.deepEqual(runs.list(), []);
});

test("launch_rejects an otherwise valid title with spaces or capitals", () => {
  const runs = createLiveRuns();

  assert.throws(
    () => {
      runs.launch({ ...task, title: "Trace the Parser" }, () => {
        assert.fail("An invalid title must not open a child");
      });
    },
    { message: "A run title must contain two or three words in kebab-case" },
  );
});

test("launch_while opening exposes starting without stop", async () => {
  const runs = createLiveRuns();
  const opening = Promise.withResolvers<ChildRun>();
  const ticket = runs.launch({ ...task, title: "trace-the-parser" }, () => {
    return opening.promise;
  });

  await runs.stop(ticket.id);

  assert.deepEqual(runs.list(), [
    { id: "run-1", ...task, title: "trace-the-parser", kind: "starting" },
  ]);
  opening.reject(new Error("no model"));
  assert.deepEqual((await ticket.finished).outcome, { kind: "failed", error: "no model" });
});

test("stop_running run withdraws the stop control before the child settles", async () => {
  const runs = createLiveRuns();
  const started = Promise.withResolvers<void>();
  const result = Promise.withResolvers<RunOutcome>();
  const aborted = Promise.withResolvers<void>();
  const ticket = runs.launch(task, async () => {
    return {
      run: (_task, progress) => {
        progress("Reading parser.ts");
        started.resolve();
        return result.promise;
      },
      abort: () => {
        return aborted.promise;
      },
      dispose: () => {
        return undefined;
      },
    };
  });
  await started.promise;
  assert.equal(runs.find(ticket.id)?.kind, "running");

  const stopping = runs.stop(ticket.id);

  assert.deepEqual(runs.find(ticket.id), {
    id: ticket.id,
    ...task,
    kind: "stopping",
    progress: "Reading parser.ts",
  });
  result.resolve({ kind: "canceled" });
  aborted.resolve();
  await stopping;
  assert.deepEqual((await ticket.finished).outcome, { kind: "canceled" });
});

test("close_session closes a child created after shutdown", async () => {
  const runs = createLiveRuns();
  const opening = Promise.withResolvers<ChildRun>();
  const ticket = runs.launch(task, () => {
    return opening.promise;
  });
  let disposed = false;

  await runs.close();
  opening.resolve({
    run: () => {
      assert.fail("A child created after shutdown must not run");
    },
    abort: () => {
      assert.fail("A child created after shutdown has not started");
    },
    dispose: () => {
      disposed = true;
    },
  });

  assert.deepEqual((await ticket.finished).outcome, { kind: "canceled" });
  assert.deepEqual(runs.list(), []);
  assert.equal(disposed, true);
});
