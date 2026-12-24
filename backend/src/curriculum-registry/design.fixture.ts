/**
 * INVENTED TEST FIXTURE laid out like a curriculum design. None of this is KICD text. It is not
 * imported by the application.
 */
const cell = (s: string) => s.replace(/\n/g, " ");
export function designFixture(subject = "Music and Dance", subStrands = [
  { strand: "1.0 Fixture Performing", title: "1.1 Fixture Rhythm", outcomes: ["clap a four-beat fixture pattern", "notate the fixture pattern on one line"] },
  { strand: "1.0 Fixture Performing", title: "1.2 Fixture Movement", outcomes: ["perform a short fixture dance phrase", "describe the fixture phrase to a partner"] },
]) {
  const pages = subStrands.map((s, i) => `${i + 1}

| Strand | Sub-Strand | Specific Learning Outcomes | Suggested Learning Experiences | Suggested Key Inquiry Question(s) |
| ----- | ----- | ----- | ----- | ----- |
| **${s.strand}** | **${s.title}** ∙ fixture counting ∙ fixture pulse | By the end of the sub strand, the learner should be able to: ${s.outcomes.map((o, n) => `${"abcdef"[n]}) ${o}`).join(", ")}. | ${cell("The learner is guided to: ∙ practise the fixture task in pairs ∙ record the fixture task")} | How does a fixture keep time? |
| **Core Competencies to be developed:** ∙ Communication: learner explains the fixture task to a group. | | | | |
| **Values:** ∙ Respect: learner waits for others during the fixture task. | | | | |
| **Pertinent and Contemporary Issues (PCIs):** ∙ Safety: learner keeps the fixture space clear. | | | | |
`);
  return `# TEST FIXTURE ${subject} Grade 10

First published 2025

${pages.join("\n")}`;
}
