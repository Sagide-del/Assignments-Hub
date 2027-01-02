// A stand-in for the paid AI provider, for a staging copy on one computer. It answers in the right form with placeholder
// text, so the whole journey can be tried without spending. Nothing it writes is teaching material.
const { createServer } = require("http");
let serial = 0;
// The application drops text that is too close to what it has, so placeholder text has to differ each time.
const filler = (n) => Array.from({ length: n }, () => Math.random().toString(36).replace(/[^a-z]/g, "").slice(0, 6) || "word").join(" ");
const listed = (prompt, before) => (prompt.match(new RegExp(`${before} ([^\\n]+)`)) ?? [])[1] ?? "";

// Examination questions for teacher trainees. The right choice says so, and the checking request finds it that way.
function examReply(prompt) {
  if (prompt.includes("You are checking practice questions")) {
    const list = JSON.parse(prompt.slice(prompt.lastIndexOf("\n[{") + 1).trim());
    return { answers: Object.fromEntries(list.map((q) => [q.id, [Object.keys(q.choices).find((k) => q.choices[k].startsWith("Right"))]])) };
  }
  const n = ++serial, note = "Simulated note. No AI was used.", why = "Simulated explanation. No AI was used.";
  return { questions: [
    ...["REMEMBER", "UNDERSTAND", "APPLY", "APPLY", "ANALYZE", "EVALUATE"].map((level, i) => ({ level, kind: "ONE", case: `SIMULATED case ${n}-${i}: ${filler(14)}.`, text: `SIMULATED question ${n}-${i}?`, why, options: ["Right", "Wrong one", "Wrong two", "Wrong three"].map((t, k) => ({ text: `${t} ${n}-${i}`, right: !k, note })) })),
    { level: "CREATE", kind: "WRITTEN", case: `SIMULATED case ${n}: ${filler(14)}.`, text: `SIMULATED written task ${n}.`, why, points: ["Point one", "Point two", "Point three"] },
  ] };
}

// One five-stage topic for teacher trainees. Choices that keep the objective say so, and the checking request reads that.
function topicReply(prompt) {
  if (prompt.includes("You are checking teaching decisions")) {
    const list = JSON.parse(prompt.slice(prompt.lastIndexOf("\n[{") + 1).trim());
    return { cases: list.map((c) => c.choices.map((t) => (t.startsWith("Right") ? "YES" : "NO"))) };
  }
  const n = ++serial, text = (what) => `SIMULATED ${what} ${n}. No AI was used, and this is not teaching material.`;
  return {
    aim: text("aim"), cards: [0, 1, 2].map((i) => ({ title: `Simulated idea ${n}-${i}`, idea: text("idea"), steps: ["Step one", "Step two"], example: text("example"), mixup: text("mix-up") })),
    compare: { title: "Simulated comparison", columns: ["One", "Two"], rows: [["a", "b"], ["c", "d"]] }, scene: { caption: text("scene"), spots: ["BOARD", "TEACHER", "DOOR"].map((at) => ({ at, action: text("action"), why: text("reason") })) },
    map: [0, 1].map((i) => ({ barrier: `Simulated barrier ${i}`, signs: [`Sign ${i}`], approaches: ["Shared approach", `Approach ${i}`] })),
    cases: [{ title: "Simulated case", situation: text("situation"), objective: text("objective"), choices: [["Right one", "KEEPS"], ["Right two", "KEEPS"], ["Wrong one", "LOWERS"], ["Wrong two", "BLOCKS"]].map(([t, effect]) => ({ text: `${t} ${n}`, effect, why: text("reason") })) }],
    clinic: [{ question: text("question"), marks: 6, parts: [["Strategy", "alpha"], ["Example", "bravo"], ["Educational benefit", "charlie"]].map(([name, w]) => ({ name, hint: text("hint"), signs: [w, `${w} two`, `${w} three`] })), model: `SIMULATED strong answer with alpha, bravo and charlie. ${filler(12)}.`, errors: ["Simulated error"] }],
    sheet: [0, 1, 2].map((i) => ({ question: text(`exercise ${i}`), hint: "Simulated hint", solution: ["First step", "Second step"] })), recall: [0, 1, 2, 2].map((card, i) => ({ question: text(`recall ${i}`), answer: "Simulated answer", card })),
  };
}

function reply(prompt) {
  if (/Write one complete self-study topic|You are checking teaching decisions/.test(prompt)) return topicReply(prompt);
  if (/original practice examination questions|You are checking practice questions/.test(prompt)) return examReply(prompt);
  const weeks = Number((prompt.match(/(\d+)-week Scheme of Work/) ?? [])[1]);
  if (weeks) return { weeks: Array.from({ length: weeks }, (_, i) => ({ week: i + 1, ...Object.fromEntries(["strand", "sub_strand", "learning_outcomes", "key_inquiry_questions", "learning_experiences", "resources", "assessment_methods"].map((k) => [k, `SIMULATED ${k.replace(/_/g, " ")}`])) })) };
  if (/"questions"/.test(prompt)) {
    const types = (listed(prompt, "Include only these question types:").match(/[A-Z_]{5,}/g) ?? ["MULTIPLE_CHOICE"]), wanted = Math.min(30, Number((prompt.match(/Generate up to (\d+)/) ?? [])[1]) || 15);
    return { questions: Array.from({ length: wanted }, (_, i) => {
      const n = ++serial, questionType = types[i % types.length], mark = `${Date.now().toString(36)}-${n}`;
      const base = { questionText: `SIMULATED question ${mark}. This stands where a real question would be: ${filler(12)}.`, questionType, explanation: "Simulated explanation. No AI was used.", points: 2, bloomLevel: "UNDERSTAND", topic: "Simulated", outcome: 1 };
      if (questionType === "MULTIPLE_CHOICE") return { ...base, options: ["Sample answer A", "Sample answer B", "Sample answer C", "Sample answer D"], correctAnswer: "Sample answer B", points: 1 };
      if (questionType === "TRUE_FALSE") return { ...base, correctAnswer: "True", points: 1 };
      return { ...base, correctAnswer: questionType === "NUMERIC" ? String(n) : "Sample answer" };
    }) };
  }
  const headings = listed(prompt, "headings in this order:").split(/\.\s/)[0].split(";").map((h) => h.trim().replace(/\.$/, "")).filter(Boolean), n = ++serial;
  return { title: `SIMULATED resource ${Date.now().toString(36)}-${n}`, body: headings.map((h) => `## ${h}\n\nSimulated text for "${h}". No AI was used and this is not teaching material. ${filler(40)}.`).join("\n\n") };
}

/** Listens on this computer only. Resolves with the address to give the application. */
function simulatedProvider() {
  const server = createServer((req, res) => {
    let body = "";
    req.on("data", (c) => (body += c)).on("end", () => {
      try {
        const { model, messages } = JSON.parse(body), prompt = messages.map((m) => m.content).join("\n"), content = JSON.stringify(reply(prompt));
        const prompt_tokens = Math.ceil(prompt.length / 4), completion_tokens = Math.ceil(content.length / 4);
        res.setHeader("Content-Type", "application/json");
        res.end(JSON.stringify({ id: `simulated-${serial}`, object: "chat.completion", created: Math.floor(Date.now() / 1000), model, choices: [{ index: 0, finish_reason: "stop", message: { role: "assistant", content } }], usage: { prompt_tokens, completion_tokens, total_tokens: prompt_tokens + completion_tokens } }));
      } catch { res.statusCode = 400; res.end("{}"); }
    });
  });
  return new Promise((done, fail) => server.once("error", fail).listen(0, "127.0.0.1", () => done({ url: `http://127.0.0.1:${server.address().port}`, close: () => server.close() })));
}
module.exports = { simulatedProvider };
