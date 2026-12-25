/** Structured forms saved as ordinary private documents: "## Label" followed by what the person wrote. */
export interface Field { key: string; label: string; hint?: string; rows?: number }
export type Values = Record<string, string>;

export const LESSON = "Practice lesson: ", CV = "CV: ", LETTER = "Letter: ", INTERVIEW = "Interview practice: ", PORTFOLIO = "Teaching practice portfolio";
/** Sent to an employer, so it is printed without the platform's name. */
export const isPersonal = (title: string) => title.startsWith(CV) || title.startsWith(LETTER);
export const kindOf = (title: string) =>
  title.startsWith(CV) ? "CV" : title.startsWith(LETTER) ? "Letter" : title.startsWith(LESSON) ? "Practice lesson" : title.startsWith(INTERVIEW) ? "Interview practice" : title.startsWith(PORTFOLIO) ? "Portfolio" : null;

const clean = (v = "") => v.replace(/\r/g, "").trim();
export const compose = (fields: Field[], values: Values) =>
  fields.filter((f) => clean(values[f.key])).map((f) => `## ${f.label}\n${clean(values[f.key])}`).join("\n\n");
export function parse(fields: Field[], body: string): Values {
  const byLabel = new Map(fields.map((f) => [`## ${f.label}`, f.key])), out: Values = {};
  let key: string | undefined;
  for (const line of body.split(/\r?\n/)) {
    if (byLabel.has(line.trim())) { key = byLabel.get(line.trim())!; out[key] ??= ""; }
    else if (key) out[key] += `${line}\n`;
  }
  return Object.fromEntries(Object.entries(out).map(([k, v]) => [k, clean(v)]));
}

export interface Step { title: string; about: string; fields: Field[] }
export const STEPS: Step[] = [
  { title: "Plan", about: "Decide what learners will be able to do, then how you will get there.", fields: [
    { key: "class", label: "Class and learning area", hint: "Grade 4, Mathematics", rows: 1 },
    { key: "date", label: "Date and time", rows: 1 },
    { key: "aim", label: "By the end, learners should be able to", hint: "Start with an action: name, sort, measure, explain" },
    { key: "intro", label: "Introduction", hint: "How will you get their attention and link to what they know?" },
    { key: "main", label: "Main activities", hint: "What will learners do, not only what you will say?", rows: 5 },
    { key: "close", label: "Conclusion and check", hint: "How will you know they have learnt it?" }] },
  { title: "Gather", about: "Collect what you need. Look around you before you buy.", fields: [
    { key: "materials", label: "Materials", hint: "Textbook, chart, counters" },
    { key: "local", label: "Low-cost or local alternatives", hint: "Bottle tops as counters, a carton as a chart, seeds, sticks, stones" },
    { key: "inclusion", label: "Safety and including every learner", hint: "Seating, larger print, sharing groups, sharp or small objects" }] },
  { title: "Teach", about: "Teach the lesson, or practise it first in the Microteaching studio.", fields: [
    { key: "happened", label: "What happened", hint: "Do not write learners' names", rows: 5 },
    { key: "scores", label: "Microteaching scores", hint: "Added by the Microteaching studio, or write your own", rows: 5 }] },
  { title: "Reflect", about: "Be honest. Only you can see this unless you share it.", fields: [
    { key: "well", label: "What went well, and how I know" },
    { key: "hard", label: "What was difficult, and why" },
    { key: "help", label: "What learners still need", hint: "Describe the need, not the learner" }] },
  { title: "Improve", about: "Choose one or two changes for the next lesson.", fields: [
    { key: "change", label: "What I will change next time" },
    { key: "mentor", label: "Comments from my supervisor or mentor" }] },
];
export const LESSON_FIELDS = STEPS.flatMap((s) => s.fields);
export const stepDone = (s: Step, v: Values) => s.fields.some((f) => clean(v[f.key]));

export const SKILLS = ["Clear start that catches attention", "Voice, pace and simple language", "Questions that make learners think", "Learners take part, not only listen", "Teaching aids used well", "Good and poor answers handled kindly", "Time kept", "Clear end that checks learning"];
export const SCORES = ["Not yet", "Growing", "Good", "Strong"];
export function scoreText(by: string, scores: Record<number, number>, minutes: string, comment: string) {
  const given = Object.values(scores), total = given.reduce((s, n) => s + n + 1, 0);
  return [`Scored by ${by}: ${total} out of ${given.length * 4}${minutes ? ` (taught for ${minutes})` : ""}`, ...SKILLS.flatMap((s, i) => (scores[i] === undefined ? [] : [`- ${s}: ${SCORES[scores[i]]}`])), ...(clean(comment) ? [`Comment: ${clean(comment)}`] : [])].join("\n");
}

export const CV_FIELDS: Field[] = [
  { key: "contact", label: "Contact", hint: "Phone: \nEmail: \nTown and county: ", rows: 3 },
  { key: "profile", label: "Personal profile", hint: "Two or three sentences: who you are as a teacher, what you teach and what you do well", rows: 4 },
  { key: "education", label: "Education and training", hint: "One per line, newest first\n- 2024 to 2026: Diploma in Primary Teacher Education, name of college", rows: 4 },
  { key: "practice", label: "Teaching practice", hint: "- Term 2, 2026: name of school, Grade 4 and 5\nWhat you taught and what improved", rows: 4 },
  { key: "work", label: "Other experience", hint: "Paid or volunteer work, Sunday school, coaching, tutoring" },
  { key: "areas", label: "Learning areas I can teach", rows: 2 },
  { key: "skills", label: "Skills", hint: "Lesson planning, assessment, computer skills, making teaching aids" },
  { key: "clubs", label: "Clubs, sports and leadership" },
  { key: "languages", label: "Languages", rows: 1 },
  { key: "registration", label: "Registration", hint: "Your TSC number, if you have one", rows: 1 },
  { key: "referees", label: "Referees", hint: "Two or three people who agreed: name, position, school, phone", rows: 4 },
];
export const cvBody = (name: string, v: Values) => `# ${clean(name)}\n\n${compose(CV_FIELDS, v)}`;
export const readCv = (body: string) => ({ name: /^#\s+(.+)$/m.exec(body)?.[1]?.trim() ?? "", values: parse(CV_FIELDS, body) });

export interface LetterForm { kind: string; name: string; contact: string; date: string; to: string; place: string; post: string; source: string; areas: string; experience: string; why: string }
export const LETTERS = [["job", "Cover letter for a job"], ["practice", "Request for a teaching practice place"], ["thanks", "Thank you after an interview"], ["reference", "Request for a reference"]] as const;
const sentence = (v: string) => { const t = clean(v); return t && !/[.!?]$/.test(t) ? `${t}.` : t; };
/** Uses only what the person typed. Anything missing is left as a marked gap, never invented. */
export function letterBody(f: LetterForm) {
  const gap = (v: string, name: string) => clean(v) || `[${name}]`, place = gap(f.place, "school or organisation"), post = gap(f.post, "position"), areas = gap(f.areas, "learning areas");
  const own = [f.experience, f.why].map(sentence).filter(Boolean);
  const [subject, paragraphs]: [string, string[]] =
    f.kind === "practice" ? [`Request for a teaching practice place`, [`I am a teacher trainee and I am requesting a place at ${place} for my teaching practice.`, `I would like to teach ${areas}.`, ...own, "I will follow the school's rules and timetable, and work under the guidance of the teachers assigned to me. I can provide a letter from my college.", "Thank you for considering my request."]]
    : f.kind === "thanks" ? [`Thank you for the interview`, [`Thank you for meeting me to discuss the position of ${post} at ${place}.`, ...own, "I remain interested in the position, and I can provide anything further you need."]]
    : f.kind === "reference" ? [`Request for a reference`, [`I am applying for the position of ${post} at ${place}, and I would be grateful if you would act as my referee.`, ...own, "I can send you my CV and the details of the position. Please tell me if you would prefer not to; I will understand."]]
    : [`Application for the position of ${post}`, [`I am applying for the position of ${post} at ${place}${clean(f.source) ? `, which I saw ${clean(f.source)}` : ""}.`, `I can teach ${areas}.`, ...own, "My CV is attached. I would welcome the chance to discuss how I can support your learners, and to teach a demonstration lesson if you wish.", "Thank you for considering my application."]];
  return [...clean(f.contact || "[your phone and email]").split("\n"), "", clean(f.date) || "[date]", "", gap(f.to, "The Head Teacher"), place, "", "Dear Sir or Madam,", "", `RE: ${subject.toUpperCase()}`, "", paragraphs.join("\n\n"), "", "Yours faithfully,", "", gap(f.name, "your name")].join("\n");
}

export interface Question { group: string; q: string; tip: string }
const group = (name: string, items: [string, string][]): Question[] => items.map(([q, tip]) => ({ group: name, q, tip }));
export const QUESTIONS: Question[] = [
  ...group("About you", [
    ["Tell us about yourself.", "Keep to one minute: your training, what you teach, one strength, and why you are here."],
    ["Why did you choose teaching?", "Tell one true, short story. Avoid saying it was the only course available."],
    ["What is your greatest strength as a teacher?", "Name one strength, then the proof: a lesson, a result or what a supervisor said."],
    ["What are you still working on?", "Choose something real but not serious, and say what you are doing about it."],
    ["Why do you want to teach in this school?", "Find out about the school first: its size, community, activities and values."],
    ["Where do you see yourself in five years?", "Show that you want to grow as a teacher and stay useful to the school."]]),
  ...group("Teaching and learning", [
    ["Describe a lesson you taught that went well.", "Say the class, the aim, what learners did, and how you knew they had learnt it."],
    ["Describe a lesson that did not go well.", "Spend most of your answer on what you changed afterwards."],
    ["How do you plan a competency-based lesson?", "Start from the learning outcome, then the key question, learner activity, resources and assessment."],
    ["How do you check that learners understand during a lesson?", "Give several ways: questions, observation, short tasks, learners explaining to each other."],
    ["How would you teach with very few resources?", "Name local materials and exactly how you would use them for one topic."],
    ["How do you use technology in your teaching?", "Give an example that works with one phone or no internet, too."]]),
  ...group("Classroom situations", [
    ["Two learners start fighting during your lesson. What do you do?", "Safety first, stay calm, separate, listen to each one later, follow school rules. Never physical punishment."],
    ["Some learners finish early while others struggle. What do you do?", "Extra challenge for early finishers, support in small groups, helpers, tasks at different levels."],
    ["A learner often comes late and tired. What do you do?", "Ask privately and kindly, look for the cause, involve the class teacher and the parent or guardian."],
    ["A learner with low vision joins your class. What changes?", "Seating, large print, reading aloud, verbal description. Ask the learner and get specialist advice."],
    ["A parent says you marked their child unfairly. What do you do?", "Listen, show the work and how it was marked, stay respectful, correct any mistake."],
    ["A learner tells you something that worries you about their safety. What do you do?", "Listen, do not promise secrecy, do not investigate alone, report at once through the school's child protection steps."]]),
  ...group("Professional conduct", [
    ["How would you work with a colleague you disagree with?", "Speak privately, focus on learners, and ask a senior teacher for help if needed."],
    ["What does a professional teacher look like to you?", "Punctual, prepared, respectful, honest with records, and keeps proper boundaries with learners."],
    ["How do you respond to criticism from a supervisor?", "Listen, ask for an example, try the advice and report back. Give a real case."],
    ["How will you contribute outside the classroom?", "Name a club, sport, music or service you can truly lead."],
    ["What salary do you expect?", "Know the usual range first. You can ask about the school's scale before giving a number."],
    ["Do you have any questions for us?", "Always have two: support for new teachers, class sizes, or what success looks like in the first term."]]),
];

export const PACK = [
  "National ID card", "KCSE certificate and result slip", "Diploma certificate or completion letter", "College transcripts", "TSC registration certificate, if you have it", "KRA PIN certificate", "Certificate of good conduct", "Birth certificate", "Passport-size photographs", "Teaching practice report or supervisor's comments", "Two or three referees who have agreed", "Copies of everything, in a clean folder", "Two printed copies of your CV",
];
export const DAY = [
  "Read the advert again and match each requirement to an example", "Find the place and plan your journey, with time to spare", "Prepare clean, simple, professional clothes", "Prepare a 10-minute demonstration lesson with your own materials", "Practise three answers aloud", "Prepare two questions to ask them",
];
