/**
 * Components of the application that produce or use academic content, as found in the code.
 * It is a map for administrators and grants nothing: no lab, route or guard reads it.
 * WORKING: usable now. NEEDS_CONTENT: the screen exists but shows only what staff publish.
 * PLANNED: not in the code, so outcomes cannot be linked to it.
 * alignment.spec.ts checks that every evidence path exists.
 */
export interface Capability {
  key: string; area: string; label: string; does: string;
  status: "WORKING" | "NEEDS_CONTENT" | "PLANNED";
  role: "PRODUCES" | "USES" | "BOTH";
  evidence: string[];
  /** Only for tools that belong to particular subjects. */
  subjects?: string[];
  /** For a tool inside a lab: the lab's key in destinations.ts, and the tool's own page when it has one. */
  lab?: string; route?: string;
}
const F = "frontend/src/", B = "backend/src/", MUSIC = `${F}pages/student/labs/music/`, STUDIO = `${F}features/student/music-production/`;
const ROUTER = `${F}features/student/StudentLabRouter.tsx`, STEM = `${F}features/student/stem-workspace/`;
const music = ["Music and Dance"];
const shell = (key: string, label: string): Capability => ({
  key: `lab.${key}`, area: "Labs", label, does: "Lists published modules for this lab; it has no tool of its own.",
  status: "NEEDS_CONTENT", role: "USES", evidence: [ROUTER, `${B}student/labs.service.ts`],
});

export const CAPABILITIES: readonly Capability[] = [
  shell("play", "Play Lab"),
  shell("explorer", "Explorer Lab"),
  { key: "lab.junior-science", area: "Labs", label: "Junior Science Lab", does: "Science investigations, simulations and practicals with predictions and reflections.", status: "WORKING", role: "USES", evidence: [`${F}features/student/StemLabs.tsx`, `${STEM}ExperimentBench.tsx`, `${B}labs/labs.service.ts`] },
  { key: "lab.pure", area: "Labs", label: "Pure Sciences Lab", does: "Virtual practicals: titration, starch test, molecules, pendulum and breathing.", status: "WORKING", role: "USES", evidence: [`${F}features/student/StemLabs.tsx`, `${STEM}three-d/TitrationPractical.tsx`, `${STEM}studios/StarchStudio.tsx`] },
  { key: "lab.technical", area: "Labs", label: "Technical Lab", does: "The shared investigations with a digital-systems studio.", status: "WORKING", role: "USES", evidence: [`${F}features/student/StemLabs.tsx`, `${STEM}studios/CyberStudio.tsx`] },
  { key: "lab.applied", area: "Labs", label: "Applied Sciences Lab", does: "The shared investigations and workshop practicals.", status: "WORKING", role: "USES", evidence: [`${F}features/student/StemLabs.tsx`, `${STEM}three-d/PracticalWorkshop.tsx`] },
  { key: "lab.music", area: "Labs", label: "Music Studio", does: "Music making, listed tool by tool under Music Studio.", status: "WORKING", role: "BOTH", evidence: [`${MUSIC}studio.tsx`, `${B}student/music-production/production.service.ts`], subjects: music },
  shell("visual", "Design Canvas"),
  { key: "lab.sports", area: "Labs", label: "Sports Lab", does: "Skeleton, muscle, energy, breathing and reflex simulations with checked answers.", status: "WORKING", role: "USES", evidence: [`${F}pages/student/labs/sports.tsx`, `${B}student/sports/sports-engine.ts`] },
  shell("humanities", "Humanities Lab"),
  { key: "lab.languages", area: "Labs", label: "Language Lab", does: "Reading, vocabulary, grammar, writing, listening, speaking and literature activities for a learner's own language subjects, written with AI, checked and marked automatically.", status: "WORKING", role: "BOTH", evidence: [`${F}features/student/LanguageLab.tsx`, `${B}student/language-lab.service.ts`] },
  shell("culinary", "Virtual Kitchen"),
  shell("trades", "Skills Lab"),

  { key: "music.beat-maker", area: "Music Studio", label: "Master Beat", does: "Rhythm patterns, tempo, metre, mixing and arrangement of tracks.", status: "WORKING", role: "BOTH", evidence: [`${MUSIC}BeatMaker.tsx`, `${STUDIO}master-model.ts`], subjects: music, lab: "music", route: "/student/labs/music/beat-maker" },
  { key: "music.piano-roll", area: "Music Studio", label: "Piano roll", does: "Melody, scale and chord writing on a note grid with playback.", status: "WORKING", role: "BOTH", evidence: [`${MUSIC}PianoRoll.tsx`, `${STUDIO}PianoRollEditor.tsx`], subjects: music, lab: "music", route: "/student/labs/music/piano" },
  { key: "music.instruments", area: "Music Studio", label: "Guitar and drums", does: "Instrument practice for guitar chords and drum patterns.", status: "WORKING", role: "BOTH", evidence: [`${MUSIC}InstrumentWorkspace.tsx`, `${STUDIO}instrument-model.ts`], subjects: music, lab: "music", route: "/student/labs/music/guitar" },
  { key: "music.play-along", area: "Music Studio", label: "Play Along", does: "Practice with a recorded ensemble, mixing its parts and looping bars.", status: "WORKING", role: "BOTH", evidence: [`${MUSIC}PlayAlong.tsx`, `${STUDIO}stem-engine.ts`], subjects: music, lab: "music", route: "/student/labs/music/play-along" },
  { key: "music.vocals", area: "Music Studio", label: "Vocals", does: "Recording a singing or spoken take on this device and mixing it.", status: "WORKING", role: "BOTH", evidence: [`${STUDIO}VocalsPanel.tsx`, `${STUDIO}vocal-store.ts`], subjects: music, lab: "music" },
  { key: "music.library", area: "Music Studio", label: "Music Library", does: "Practice songs, genre studies and Kenyan and regional listening references.", status: "WORKING", role: "USES", evidence: [`${MUSIC}Library.tsx`, `${STUDIO}genre-studies.ts`], subjects: music, lab: "music", route: "/student/labs/music/library" },
  { key: "music.projects", area: "Music Studio", label: "Music Projects", does: "Saved compositions with a written reflection, submitted for a teacher's score and comment.", status: "WORKING", role: "BOTH", evidence: [`${MUSIC}Projects.tsx`, `${F}pages/teacher/MusicAssessment.tsx`, `${B}student/music-production/production.service.ts`], subjects: music, lab: "music", route: "/student/labs/music/projects" },
  { key: "music.midi", area: "Music Studio", label: "MIDI", does: "Playing from a MIDI keyboard and exporting MIDI files.", status: "WORKING", role: "BOTH", evidence: [`${STUDIO}useMidiKeyboard.ts`, `${STUDIO}piano-roll-model.ts`], subjects: music, lab: "music", route: "/student/labs/music/piano" },
  { key: "music.notation", area: "Music Studio", label: "Notation", does: "Staff notation of a melody and parts, shown from the learner's notes.", status: "WORKING", role: "USES", evidence: [`${F}components/MusicNotation.tsx`, `${STUDIO}score.ts`], subjects: music, lab: "music" },
  { key: "music.loops", area: "Music Studio", label: "Loop projects", does: "The earlier loop-based studio and its saved projects.", status: "WORKING", role: "BOTH", evidence: [`${F}pages/student/labs/music.tsx`, `${B}student/music/music-studio.controller.ts`], subjects: music, lab: "music", route: "/student/labs/music/loops" },
  { key: "music.journey", area: "Music Studio", label: "Studio journey", does: "Five guided steps from rhythm to a finished mix.", status: "WORKING", role: "USES", evidence: [`${STUDIO}MusicJourney.tsx`], subjects: music, lab: "music" },
  { key: "music.dance", area: "Music Studio", label: "Dance activities", does: "Dance technique, choreography and performance.", status: "PLANNED", role: "USES", evidence: [], subjects: music, lab: "music" },
  { key: "music.aural", area: "Music Studio", label: "Aural and sight-reading practice", does: "Marked listening and sight-reading exercises.", status: "PLANNED", role: "USES", evidence: [], subjects: music, lab: "music" },
  { key: "pure.titration", area: "Lab tools", label: "Titration practical", does: "A 3D acid and base titration with readings to record.", status: "WORKING", role: "USES", evidence: [`${STEM}three-d/TitrationPractical.tsx`, `${B}labs`], subjects: ["Chemistry"], lab: "pure" },
  { key: "pure.starch", area: "Lab tools", label: "Starch test studio", does: "The starch test on a leaf, step by step.", status: "WORKING", role: "USES", evidence: [`${STEM}studios/StarchStudio.tsx`], subjects: ["Biology"], lab: "pure" },
  { key: "pure.molecules", area: "Lab tools", label: "Molecule studio", does: "Molecular models to build and turn.", status: "WORKING", role: "USES", evidence: [`${STEM}studios/MolecularStudio.tsx`], subjects: ["Chemistry"], lab: "pure" },
  { key: "pure.pendulum", area: "Lab tools", label: "Pendulum studio", does: "A pendulum with changeable length and angle, and timing.", status: "WORKING", role: "USES", evidence: [`${STEM}studios/PendulumStudio.tsx`], subjects: ["Physics"], lab: "pure" },
  { key: "pure.breathing", area: "Lab tools", label: "Breathing studio", does: "Breathing volumes and traces.", status: "WORKING", role: "USES", evidence: [`${STEM}studios/RespiratoryStudio.tsx`], subjects: ["Biology"], lab: "pure" },
  { key: "technical.digital-systems", area: "Lab tools", label: "Digital systems studio", does: "Safe digital-systems and online-safety investigations.", status: "WORKING", role: "USES", evidence: [`${STEM}studios/CyberStudio.tsx`], subjects: ["Computer Studies"], lab: "technical" },
  { key: "applied.workshop", area: "Lab tools", label: "Workshop practicals", does: "Guided 3D workshop practicals.", status: "WORKING", role: "USES", evidence: [`${STEM}three-d/PracticalWorkshop.tsx`], subjects: ["Agriculture", "Home Science", "General Science"], lab: "applied" },
  { key: "sports.skeletal", area: "Lab tools", label: "Skeleton", does: "Bones and joints in movement.", status: "WORKING", role: "USES", evidence: [`${F}pages/student/labs/sports.tsx`, `${B}student/sports/sports-engine.ts`], subjects: ["Sports and Recreation", "Physical Education"], lab: "sports", route: "/student/labs/sports/skeletal" },
  { key: "sports.muscle", area: "Lab tools", label: "Muscle", does: "Muscle contraction under changing load.", status: "WORKING", role: "USES", evidence: [`${F}pages/student/labs/sports.tsx`, `${B}student/sports/sports-engine.ts`], subjects: ["Sports and Recreation", "Physical Education"], lab: "sports", route: "/student/labs/sports/muscle" },
  { key: "sports.energy", area: "Lab tools", label: "Energy", does: "Energy systems during exercise.", status: "WORKING", role: "USES", evidence: [`${F}pages/student/labs/sports.tsx`, `${B}student/sports/sports-engine.ts`], subjects: ["Sports and Recreation", "Physical Education"], lab: "sports", route: "/student/labs/sports/energy" },
  { key: "sports.respiratory", area: "Lab tools", label: "Exercise breathing", does: "Breathing at rest and in exercise.", status: "WORKING", role: "USES", evidence: [`${F}pages/student/labs/sports.tsx`, `${B}student/sports/sports-engine.ts`], subjects: ["Sports and Recreation", "Physical Education"], lab: "sports", route: "/student/labs/sports/respiratory" },
  { key: "sports.reflex", area: "Lab tools", label: "Reflex", does: "Reaction time along a nerve path.", status: "WORKING", role: "USES", evidence: [`${F}pages/student/labs/sports.tsx`, `${B}student/sports/sports-engine.ts`], subjects: ["Sports and Recreation", "Physical Education"], lab: "sports", route: "/student/labs/sports/reflex" },

  { key: "study.library", area: "Study Hub", label: "Study Hub library", does: "Published notes, summaries and practice modules.", status: "NEEDS_CONTENT", role: "USES", evidence: [`${F}pages/study-hub/library.tsx`, `${B}student/library.service.ts`] },
  { key: "study.timetable", area: "Study Hub", label: "Study timetable and recall", does: "A weekly plan with recall quizzes; it has a built-in plan when AI is off.", status: "WORKING", role: "BOTH", evidence: [`${F}pages/study-hub/timetable.tsx`, `${B}study-hub/timetable.service.ts`] },
  { key: "coach.practice", area: "Learning Coach", label: "Coach practice", does: "Diagnostic and review sessions drawn from approved questions.", status: "NEEDS_CONTENT", role: "USES", evidence: [`${F}features/student/LearningCoach.tsx`, `${B}learning-coach/learning-coach.service.ts`] },
  { key: "coach.lessons", area: "Learning Coach", label: "Guided lessons", does: "Short lessons, written offline or by AI when a key is set.", status: "WORKING", role: "BOTH", evidence: [`${F}features/student/learning/GuidedLesson.tsx`, `${B}learning-coach/lesson.service.ts`] },
  { key: "coach.recovery", area: "Learning Coach", label: "Learning recovery", does: "Ranks weak topics from marks and practice.", status: "WORKING", role: "USES", evidence: [`${F}features/student/LearningRecovery.tsx`, `${B}learning-coach/recovery.service.ts`] },
  { key: "revision.loops", area: "Revision", label: "Loop revision", does: "Moves a learner through numbered module batches until a topic is mastered.", status: "NEEDS_CONTENT", role: "USES", evidence: [`${F}features/student/NextModuleBatch.tsx`, `${B}student/rotation.service.ts`] },
  { key: "revision.memory-cards", area: "Revision", label: "Memory cards", does: "Illustrated recall cards by subject and topic.", status: "NEEDS_CONTENT", role: "USES", evidence: [`${F}features/student/RecallDeck.tsx`, `${B}mnemonic-cards/mnemonic-cards.service.ts`] },
  { key: "revision.holiday", area: "Revision", label: "Holiday assignments", does: "Not a separate feature: teachers use ordinary assignments with dates.", status: "PLANNED", role: "USES", evidence: [] },
  { key: "assignments", area: "Assessment", label: "Assignments", does: "Teacher-written work with automatic and manual marking.", status: "WORKING", role: "BOTH", evidence: [`${F}features/teacher/CreateAssignmentRich.tsx`, `${B}assignments/assignments.service.ts`] },
  { key: "exams.practice", area: "Assessment", label: "KJSEA and senior practice papers", does: "Timed papers built from the reviewed question pool.", status: "WORKING", role: "USES", evidence: [`${F}features/student/kjsea/KjseaMockTest.tsx`, `${B}kjsea/exam-paper.ts`] },
  { key: "exams.sba", area: "Assessment", label: "School-based assessment", does: "Records of school-based assessment and evidence.", status: "WORKING", role: "USES", evidence: [`${F}pages/teacher/sba.tsx`, `${B}sba/calculations.ts`] },
  { key: "exams.report-book", area: "Assessment", label: "Report book", does: "Term marks, remarks and report cards.", status: "WORKING", role: "USES", evidence: [`${B}report-book/report-book.service.ts`] },
  { key: "question-bank", area: "Content", label: "Question bank and content library", does: "Imports sources, maps outcomes, and drafts questions and cards for approval.", status: "WORKING", role: "PRODUCES", evidence: [`${B}question-bank/question-bank.service.ts`, `${B}question-bank/collection.service.ts`] },
  { key: "cms", area: "Content", label: "Module studio", does: "Drafts, reviews and distributes grade modules.", status: "WORKING", role: "PRODUCES", evidence: [`${B}cms/cms.service.ts`, `${F}pages/admin/cms/index.tsx`] },
  { key: "early-years", area: "Content", label: "Early years activities", does: "Short activities for Grades 1 to 3, published by staff.", status: "NEEDS_CONTENT", role: "BOTH", evidence: [`${B}early-years/early-years.service.ts`, `${F}features/student/early-years/EarlyYearsPlayground.tsx`] },
  { key: "skills", area: "Content", label: "Skills courses", does: "Practical courses with lessons and a workbook.", status: "WORKING", role: "BOTH", evidence: [`${B}skills/skills.service.ts`, `${F}features/student/skill-workspace/content/programs.ts`] },
  { key: "csl", area: "Content", label: "Community service learning", does: "Projects, logbooks and teacher review.", status: "WORKING", role: "BOTH", evidence: [`${B}csl/csl.service.ts`, `${F}pages/student/csl.tsx`] },
  { key: "teacher.schemes", area: "Teacher tools", label: "Schemes of work", does: "Editable 13-week schemes drafted from taxonomy topics.", status: "WORKING", role: "PRODUCES", evidence: [`${B}teacher/sow.service.ts`, `${F}pages/teacher/productivity.tsx`] },
  { key: "teacher.lesson-plans", area: "Teacher tools", label: "Lesson plans", does: "Editable plans drafted from a scheme week.", status: "WORKING", role: "PRODUCES", evidence: [`${B}teacher/editable.service.ts`, `${F}pages/teacher/productivity.tsx`] },
  { key: "teacher.resources", area: "Teacher tools", label: "Resource studio", does: "Teacher files shared or listed for sale.", status: "WORKING", role: "PRODUCES", evidence: [`${F}features/teacher/ResourceStudio.tsx`, `${B}resources/resources.service.ts`] },
  { key: "teacher.ai-assignments", area: "Teacher tools", label: "Assignment drafts from documents", does: "Drafts from an uploaded document, reviewed before publishing.", status: "WORKING", role: "PRODUCES", evidence: [`${B}ai-content/ai-topic-assignment.service.ts`, `${B}ai-content/ai-publish.service.ts`] },
  { key: "career", area: "Career", label: "Career and pathway guidance", does: "Subject combinations, results matching and career information.", status: "WORKING", role: "USES", evidence: [`${B}career/matcher.engine.ts`, `${F}features/student/my-pathway/MyPathwayPage.tsx`] },
  { key: "trainee.documents", area: "Teacher trainees", label: "Trainee documents", does: "Private study and teaching-practice documents, typed by the trainee.", status: "WORKING", role: "PRODUCES", evidence: [`${F}features/trainee`, `${B}workspace/workspace.service.ts`] },
];
export const linkableCapability = (key: string) => CAPABILITIES.find((c) => c.key === key && c.status !== "PLANNED");
