import type { Answers, Work } from "../../../api/language-lab.api";

export interface SaveCalls {
  start: () => Promise<Work>;
  save: (id: string, revision: number, answers: Answers) => Promise<Work>;
  submit: (id: string, revision: number, answers: Answers) => Promise<Work>;
  /** The server's latest copy of this attempt, finished or not. */
  latest: (id: string) => Promise<Work | null>;
  status: (error: unknown) => number | undefined;
}
/** Someone's newer answers are on the server. They are never overwritten without the learner choosing. */
export class ChangedElsewhere extends Error {}

const canonical = (v: unknown): unknown => (v && typeof v === "object" && !Array.isArray(v) ? Object.fromEntries(Object.entries(v).sort(([a], [b]) => (a < b ? -1 : 1)).map(([k, x]) => [k, canonical(x)])) : Array.isArray(v) ? v.map(canonical) : v);
const alike = (a: unknown, b: unknown) => JSON.stringify(canonical(a)) === JSON.stringify(canonical(b));

/** Sends one request at a time, so a slow save can never land after a newer one. */
export class SaveQueue {
  private chain: Promise<unknown> = Promise.resolve();
  constructor(private readonly calls: SaveCalls, private work: Pick<Work, "id" | "revision"> | null) {}

  private next<T>(job: () => Promise<T>): Promise<T> {
    const run = this.chain.then(job, job);
    this.chain = run.catch(() => undefined);
    return run;
  }
  /** Work is created with the first answer, so opening an activity records nothing. */
  private async ensure() {
    if (this.work) return this.work;
    const started = await this.calls.start();
    if (started.revision > 0) throw new ChangedElsewhere();
    return (this.work = started);
  }
  private send(kind: "save" | "submit", answers: Answers) {
    return this.next(async () => {
      const { id, revision } = await this.ensure();
      try {
        return this.keep(await this.calls[kind](id, revision, answers));
      } catch (error) {
        if (this.calls.status(error) !== 409) throw error;
        // The last request may have arrived although its reply was lost.
        const latest = await this.calls.latest(id);
        if (!latest || !alike(latest.answers, answers) || (kind === "save") !== (latest.status === "IN_PROGRESS")) throw new ChangedElsewhere();
        return this.keep(latest);
      }
    });
  }
  private keep(work: Work) { this.work = { id: work.id, revision: work.revision }; return work; }
  save(answers: Answers) { return this.send("save", answers); }
  submit(answers: Answers) { return this.send("submit", answers); }
}
