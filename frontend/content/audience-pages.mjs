// Public pages for teachers and teacher trainees. Every product claim here must match
// what the workspace does today; examples are ours, not KICD, TSC or KNEC documents.
const cta = (account, label, second) => `<div class="actions"><a class="button lime" href="/register?account=${account}">${label}</a>${second ? `<a class="button secondary" href="${second[0]}">${second[1]}</a>` : ''}</div>`;
const list = (items) => `<ul class="tip-list">${items.map((i) => `<li>${i}</li>`).join('')}</ul>`;
const table = (caption, head, rows) => `<div class="table-scroll" tabindex="0" role="region" aria-label="${caption}"><table><caption>${caption}</caption><thead><tr>${head.map((h) => `<th scope="col">${h}</th>`).join('')}</tr></thead><tbody>${rows.map((r) => `<tr>${r.map((c) => `<td>${c}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`;
const cards = (items) => `<div class="grid">${items.map(([title, text, href, link]) => `<article class="card"><h3>${title}</h3><p>${text}</p>${href ? `<a href="${href}">${link}</a>` : ''}</article>`).join('')}</div>`;
const price = 'Creating, viewing and editing are free. PDF and Word downloads cost KES 199 for 30 days, and you pay only when you want to download.';
const check = '<p class="note">This is our own example, not a KICD publication. Compare it with the current KICD curriculum design and your school’s format before you use it.</p>';

export function audiencePages({ questions, pack, day }) {
  const groups = [...new Set(questions.map((q) => q.group))];
  return [
    {
      path: '/teachers/', updated: '2026-12-25', name: 'For teachers', account: 'teacher',
      title: 'CBC Teacher Tools: Schemes of Work & Lesson Plans | Kenya',
      description: 'Draft schemes of work, lesson plans, records of work and lesson notes in one place. Made for Kenyan CBC teachers, PP1 to Grade 12. Free to create and edit.',
      eyebrow: 'For teachers in Kenya', h1: 'Schemes of work, lesson plans and records in one place',
      lead: 'Choose your grade, subject and term. Get a draft to check and edit, then build your lesson plans and records from the same scheme.',
      actions: cta('teacher', 'Create a free teacher account', ['/teachers/schemes-of-work/', 'See a sample scheme']),
      body: `<section><h2>What you can do</h2>${cards([
        ['Schemes of work', 'Get a week-by-week draft for your grade, subject and term. Edit every part before you use it.', '/teachers/schemes-of-work/', 'Sample and free template'],
        ['Lesson plans', 'Turn a week of your scheme into a lesson plan, then change it to fit your learners.', '/teachers/lesson-plans/', 'Sample and free template'],
        ['Records of work', 'Record what you taught each week, next to what you planned.'],
        ['Timetable and notes', 'Keep your teaching timetable and lesson notes with your other documents.'],
        ['TPAD evidence', 'Organise teaching evidence into a working portfolio. You still submit TPAD on the TSC system yourself.', '/blog/tpad-portfolio-checklist-kenya/', 'Read the TPAD checklist'],
        ['Your own private space', 'You do not need your school to join. Your documents stay in your account.'],
      ])}</section><section class="panel"><h2>What it costs</h2><p>${price}</p></section>`,
      faqs: [
        ['Do I need my school to register?', 'No. You can open your own teacher account. If your school later joins Assignment Hub, the school gives you a separate staff account.'],
        ['Is a drafted scheme ready to teach from?', 'Treat it as a first draft. Check it against the current KICD curriculum design, your school calendar and your learners, then edit it.'],
        ['Does Assignment Hub submit TPAD for me?', 'No. It helps you prepare and organise evidence. Official TPAD submission stays on the TSC system.'],
      ],
    },
    {
      path: '/teachers/schemes-of-work/', updated: '2026-12-25', name: 'Schemes of work', parent: ['/teachers/', 'For teachers'], account: 'teacher',
      title: 'CBC Schemes of Work 2027: Sample & Free Word Template',
      description: 'See a completed CBC scheme of work sample, download a free blank Word template, and draft your own by grade, subject and term. For Kenyan teachers.',
      eyebrow: 'CBC schemes of work · Kenya', h1: 'CBC schemes of work: sample, template and drafting tool',
      lead: 'Use the free blank template, copy ideas from the sample, or get a draft for your own grade, subject and term.',
      actions: cta('teacher', 'Draft my scheme of work', ['/downloads/cbc-scheme-of-work-template.docx', 'Download blank Word template']),
      body: `<section class="panel" id="sample"><h2>Sample scheme of work: Grade 7 Mathematics</h2><p>One week on fractions, showing how each column is filled.</p>${table('Grade 7 Mathematics, Term 1, one week', ['Week', 'Lesson', 'Strand', 'Sub-strand', 'Learning outcomes', 'Key inquiry question', 'Learning experiences', 'Resources', 'Assessment', 'Reflection'], [
        ['4', '1', 'Numbers', 'Fractions', 'Compare fractions using equivalent fractions', 'How do we know which share is bigger?', 'Fold and shade paper strips in pairs; arrange the fractions in order', 'Used paper, scissors', 'Observation, oral questions', ''],
        ['4', '2', 'Numbers', 'Fractions', 'Add fractions with different denominators', 'When do we add fractions in daily life?', 'Use fraction strips to find a common denominator; solve problems in groups', 'Fraction strips, cards', 'Written exercise', ''],
        ['4', '3', 'Numbers', 'Fractions', 'Subtract fractions with different denominators', 'How much is left?', 'Measure and pour water between marked bottles; record the working', 'Bottles, water', 'Practical task, written exercise', ''],
        ['4', '4', 'Numbers', 'Fractions', 'Find a fraction of a quantity', 'How do we share land or money fairly?', 'Role-play sharing money at a shop; explain the method to another group', 'Paper money, price lists', 'Peer assessment, short quiz', ''],
      ])}${check}<button type="button" class="secondary" data-print>Print this page</button></section>
      <section class="panel"><h2>What a CBC scheme of work includes</h2>${list(['<strong>Week and lesson:</strong> when you will teach it, leaving room for openers, mid-term and revision.', '<strong>Strand and sub-strand:</strong> copied from the curriculum design for your grade.', '<strong>Learning outcomes:</strong> what learners should know, do or value by the end.', '<strong>Key inquiry question:</strong> a question that makes learners think.', '<strong>Learning experiences:</strong> what learners do, not only what you say.', '<strong>Resources:</strong> books, local materials and digital tools you really have.', '<strong>Assessment:</strong> how you will know they learnt it.', '<strong>Reflection:</strong> filled after teaching: what worked and what to repeat.'])}</section>
      <section class="panel"><h2>How to prepare one in five steps</h2><ol class="tip-list"><li>Open the current KICD curriculum design for your grade and subject.</li><li>Count the teaching weeks in the term and the lessons in each week.</li><li>Share the sub-strands across the weeks. Give harder ones more time.</li><li>Write what learners will do, with materials you can find.</li><li>Leave time for assessment and revision, then have it checked at school.</li></ol></section>
      <section class="panel upgrade"><h2>Draft it with Assignment Hub</h2><p>Choose the grade from PP1 to Grade 12, the subject, the term and the number of weeks. You get an AI-assisted draft with the parts shown above. Review it, edit it and use it to start your lesson plans.</p><p>${price}</p>${cta('teacher', 'Create a free teacher account')}</section>`,
      faqs: [
        ['Can I get a scheme of work for Term 1, 2 or 3?', 'Yes. You choose the year, term, grade, subject and number of weeks, and the draft follows your choice.'],
        ['Is the Word template free?', 'Yes. The blank template on this page is free to download, with no account.'],
        ['Are these official KICD schemes of work?', 'No. KICD publishes curriculum designs, and teachers prepare schemes from them. Check every draft against the current design for your grade.'],
        ['What is the difference between a scheme of work and a lesson plan?', 'A scheme of work plans the whole term, week by week. A lesson plan gives the detail for one lesson: its steps, timing, questions and activities.'],
      ],
    },
    {
      path: '/teachers/lesson-plans/', updated: '2026-12-25', name: 'Lesson plans', parent: ['/teachers/', 'For teachers'], account: 'teacher',
      title: 'CBC Lesson Plan Sample & Free Word Template | Kenya',
      description: 'A completed CBC lesson plan sample for Kenyan teachers and trainees, a free blank Word template, and simple tips for each part of the lesson.',
      eyebrow: 'CBC lesson plans · Kenya', h1: 'CBC lesson plan: sample and free template',
      lead: 'See how a full lesson plan looks, then write your own from a blank template or from your scheme of work.',
      actions: cta('teacher', 'Create my lesson plan', ['/downloads/cbc-lesson-plan-template.docx', 'Download blank Word template']),
      body: `<section class="panel" id="sample"><h2>Sample lesson plan: Grade 4 Science and Technology</h2>${table('Lesson details', ['Part', 'Example'], [
        ['Grade and time', 'Grade 4, 35 minutes, 40 learners'],
        ['Strand and sub-strand', 'Living things: Plants'],
        ['Learning outcomes', 'By the end of the lesson, the learner should be able to: name the main parts of a plant; say what each part does; care for plants around the school.'],
        ['Key inquiry question', 'What would happen to a plant without roots?'],
        ['Core competencies', 'Communication and collaboration; critical thinking'],
        ['Values', 'Responsibility, respect'],
        ['Resources', 'Common weeds pulled with their roots, old newspaper, charts made by learners'],
        ['Introduction (5 minutes)', 'Learners name plants they passed on the way to school. Show one whole plant and ask the key question.'],
        ['Step 1 (8 minutes)', 'In groups of five, learners lay a plant on newspaper and point to each part.'],
        ['Step 2 (8 minutes)', 'Each group draws the plant and labels the roots, stem, leaves and flower.'],
        ['Step 3 (7 minutes)', 'Groups match each part to its job, using word cards, and explain to another group.'],
        ['Conclusion (5 minutes)', 'Three learners answer the key question in their own words. Tidy up and wash hands (2 minutes).'],
        ['Assessment', 'Labelled drawing; oral questions; observation of group work'],
        ['Support and extra challenge', 'Word cards with pictures for learners who need them. Early finishers compare two different roots.'],
        ['Reflection', 'Written after the lesson: who understood, who needs help, and what to change.'],
      ])}${check}<button type="button" class="secondary" data-print>Print this page</button></section>
      <section class="panel"><h2>Tips that make a lesson plan work</h2>${list(['Write outcomes you can see or hear, such as name, draw, measure or explain.', 'Plan what learners do in every step. If only the teacher is active, change the step.', 'Add the minutes. They should match the length of the lesson.', 'Choose local materials first, and check that they are safe.', 'Write the reflection the same day, while you still remember.'])}</section>
      <section class="panel upgrade"><h2>Start from your scheme of work</h2><p>In the teacher workspace, choose a scheme and a week to get a draft lesson plan. Then edit it for your class.</p><p>${price}</p><p><a href="/teachers/schemes-of-work/">See the sample scheme of work</a> · <a href="/trainees/teaching-practice/">Preparing for teaching practice?</a></p></section>`,
      faqs: [
        ['What are the main parts of a CBC lesson plan?', 'Lesson details, strand and sub-strand, learning outcomes, key inquiry question, competencies and values, resources, introduction, lesson steps, conclusion, assessment and reflection. Your school or college may use a slightly different order.'],
        ['Can teacher trainees use this template?', 'Yes. If your college gave you a format, follow the college format and use this one for practice.'],
        ['Can I edit the template in Word on a phone?', 'Yes, if your phone has an app that opens Word (.docx) files.'],
      ],
    },
    {
      path: '/trainees/', updated: '2026-12-25', name: 'For teacher trainees', account: 'trainee',
      title: 'Teacher Trainee Resources Kenya: Practice, CV & Interviews',
      description: 'Free tools for diploma teacher trainees in Kenya: plan teaching practice, time and score microteaching, build a portfolio, write a CV and prepare for interviews.',
      eyebrow: 'For diploma teacher trainees', h1: 'From your first practice lesson to your first teaching job',
      lead: 'Plan lessons, practise microteaching, keep a portfolio and get ready for interviews in one private workspace.',
      actions: cta('trainee', 'Create a free trainee account', ['/trainees/interview-questions/', 'See interview questions']),
      body: `<section><h2>What you can do</h2>${cards([
        ['Teaching practice journey', 'Take each lesson through five steps: plan, gather, teach, reflect and improve.', '/trainees/teaching-practice/', 'Read the practice guide'],
        ['Microteaching studio', 'Time each part of a short lesson, then score eight teaching skills with a classmate.'],
        ['Portfolio', 'Turn your saved practice lessons into one portfolio document.'],
        ['CV and letters', 'Build a CV, a job cover letter, a request for a practice place, a thank-you and a reference request.', '/trainees/cv-and-cover-letter/', 'See the sample CV and letter'],
        ['Interview practice', 'Answer common questions against a two-minute timer and save your best points.', '/trainees/interview-questions/', 'See the questions'],
        ['Curriculum and study', 'Browse the available curriculum outcomes for the classes you practise in.'],
      ])}</section><section class="panel"><h2>What it costs</h2><p>Trainee accounts are free. When you qualify, you can become a teacher on the same account and keep your documents.</p></section>`,
      faqs: [
        ['Who is the trainee workspace for?', 'Student teachers in Kenya taking a Diploma in Teacher Education.'],
        ['Can my college see my documents?', 'No. Your practice lessons, CV and letters are private to your account. You choose what to download and share.'],
        ['Does the CV tool invent experience for me?', 'No. It uses only what you type. In letters, missing details are marked in brackets for you to complete.'],
      ],
    },
    {
      path: '/trainees/teaching-practice/', updated: '2026-12-25', name: 'Teaching practice', parent: ['/trainees/', 'For teacher trainees'], account: 'trainee',
      title: 'Teaching Practice Guide for Teacher Trainees in Kenya',
      description: 'A simple teaching practice guide for Kenyan teacher trainees: documents to prepare, a microteaching score sheet, what supervisors look for and how to reflect.',
      eyebrow: 'Teaching practice · Kenya', h1: 'Teaching practice guide for teacher trainees',
      lead: 'What to prepare, how to practise before you stand in front of a class, and how to learn from every lesson.',
      actions: cta('trainee', 'Plan my practice lessons', ['/downloads/cbc-lesson-plan-template.docx', 'Download lesson plan template']),
      body: `<section class="panel"><h2>Before you report to school</h2>${list(['Your posting letter and your college’s teaching practice file.', 'The curriculum design for each class you will teach.', 'A <a href="/teachers/schemes-of-work/">scheme of work</a> and your first week of <a href="/teachers/lesson-plans/">lesson plans</a>.', 'Teaching aids made from local materials.', 'The school’s rules, timetable, and the name of the teacher who will guide you.'])}<p class="note">Colleges ask for different documents. Follow your own college’s list first.</p></section>
      <section class="panel"><h2>Five steps for every lesson</h2><ol class="tip-list"><li><strong>Plan:</strong> choose one clear learning outcome and what learners will do.</li><li><strong>Gather:</strong> collect materials, and a cheaper or local choice for each one.</li><li><strong>Teach:</strong> keep time, move around and listen to learners.</li><li><strong>Reflect:</strong> write what worked and who needs more help.</li><li><strong>Improve:</strong> choose one change for the next lesson.</li></ol></section>
      <section class="panel" id="score-sheet"><h2>Microteaching score sheet</h2><p>Teach for about 10 minutes to classmates. Let one person keep time and one person score. This is for learning, not an official grade.</p>${table('Score each skill', ['Skill', 'Not yet', 'Growing', 'Good', 'Strong'], ['Clear start that catches attention', 'Voice, pace and simple language', 'Questions that make learners think', 'Learners take part, not only listen', 'Teaching aids used well', 'Good and poor answers handled kindly', 'Time kept', 'Clear end that checks learning'].map((s) => [s, '', '', '', '']))}<button type="button" class="secondary" data-print>Print this page</button></section>
      <section class="panel"><h2>What supervisors often look at</h2>${list(['A lesson plan that matches what happens in class.', 'Learners who are busy, talking and doing.', 'Questions to all learners, not only those with raised hands.', 'A neat board and safe, useful teaching aids.', 'Records and reflections that are up to date.', 'How you respond to advice.'])}</section>`,
      faqs: [
        ['What is microteaching?', 'It is a short lesson, often 5 to 15 minutes, taught to a small group so that you can practise one or two skills and get feedback.'],
        ['What should I write in a teaching practice reflection?', 'Write what learners did well, what was hard, what you think caused it, and one thing you will change next time.'],
        ['How can I teach with very few resources?', 'Use what is near: bottle tops for counting, leaves and soil for science, old paper for charts, and learners’ own stories for language.'],
      ],
    },
    {
      path: '/trainees/interview-questions/', updated: '2026-12-25', name: 'Teacher interview questions', parent: ['/trainees/', 'For teacher trainees'], account: 'trainee',
      title: `${questions.length} Teacher Interview Questions & Tips in Kenya`,
      description: 'Common teacher interview questions in Kenya with short tips for each answer, plus a checklist of papers to carry and how to prepare a demo lesson.',
      eyebrow: 'Interview preparation · Kenya', h1: `${questions.length} teacher interview questions and how to answer them`,
      lead: 'Prepare a true example for each question. Practise aloud and keep most answers under two minutes.',
      actions: cta('trainee', 'Practise with a timer', ['/trainees/cv-and-cover-letter/', 'Prepare my CV']),
      body: `${groups.map((g) => `<section class="panel"><h2>${g}</h2><dl class="qa">${questions.filter((q) => q.group === g).map((q) => `<dt>${q.question}</dt><dd>${q.tip}</dd>`).join('')}</dl></section>`).join('')}
      <section class="panel"><h2>Papers to have ready</h2>${list(pack)}<p class="note">Requirements differ. The advert and your invitation letter come first.</p></section>
      <section class="panel"><h2>Before the day</h2>${list(day)}</section>`,
      faqs: [
        ['Are these official TSC interview questions?', 'No. They are common questions we wrote for practice. Assignment Hub is not part of TSC. For TSC posts, follow the advert and the scoring guide that TSC publishes.'],
        ['How long should an answer be?', 'One to two minutes is enough for most questions. Give one real example and stop.'],
        ['What if I have no teaching experience?', 'Use examples from teaching practice, microteaching, tutoring, Sunday school, clubs or coaching.'],
      ],
    },
    {
      path: '/trainees/cv-and-cover-letter/', updated: '2026-12-25', name: 'Teacher CV and cover letter', parent: ['/trainees/', 'For teacher trainees'], account: 'trainee',
      title: 'Teacher CV & Cover Letter Sample for Kenya (New Teachers)',
      description: 'A simple teacher CV sample and application letter for newly trained teachers in Kenya, with tips on what to include and what to leave out.',
      eyebrow: 'For new teachers in Kenya', h1: 'Teacher CV and cover letter samples',
      lead: 'Copy the structure, replace every example with your own facts, and keep the CV to one or two pages.',
      actions: cta('trainee', 'Build my CV free', ['/trainees/interview-questions/', 'Practise interview questions']),
      body: `<section class="panel" id="cv"><h2>Sample CV for a newly trained teacher</h2><p class="note">The person, schools and details below are made up.</p><div class="paper"><h3>Jane Example</h3><p>Phone: 07XX XXX XXX<br>Email: jane@example.com<br>Town and county: Example Town</p><h4>Personal profile</h4><p>Newly trained primary teacher who uses local materials to make Mathematics and Science practical. Confident with large classes.</p><h4>Education and training</h4><p>2024 to 2026: Diploma in Primary Teacher Education, Example Teachers College</p><h4>Teaching practice</h4><p>Term 2, 2026: Example Primary School, Grades 4 and 5. Taught Mathematics and Science and Technology. Started a weekly reading corner.</p><h4>Skills</h4><p>Lesson planning, making teaching aids, assessment, basic computer skills</p><h4>Clubs and leadership</h4><p>Patron’s assistant, environment club</p><h4>Languages</h4><p>English, Kiswahili</p><h4>Referees</h4><p>Two people who have agreed: name, position, school and phone</p></div></section>
      <section class="panel" id="letter"><h2>Sample application letter for a teaching job</h2><div class="paper"><p>[your phone and email]<br>[date]</p><p>The Head Teacher<br>[school and address]</p><p>Dear Sir or Madam,</p><p><strong>RE: APPLICATION FOR THE POSITION OF TEACHER</strong></p><p>I am applying for the position of teacher advertised [where you saw it]. I completed my diploma at [college] in [year] and can teach [learning areas].</p><p>During teaching practice at [school], I [one true example: what you did and what changed for learners].</p><p>I would like to teach at your school because [one real reason].</p><p>My CV is attached. I would welcome the chance to discuss how I can support your learners, and to teach a demonstration lesson if you wish.</p><p>Yours faithfully,<br>[your name]</p></div></section>
      <section class="panel"><h2>What to include and what to leave out</h2>${list(['Put teaching practice near the top. It is your strongest evidence.', 'Use numbers when they are true: classes, learners, terms.', 'Match the letter to the advert. Do not send the same one everywhere.', 'You do not need your ID number, religion or marital status on a CV.', 'Ask referees before you list them.', 'Never add a certificate or job you do not have.'])}</section>
      <section class="panel upgrade"><h2>Build yours in the trainee workspace</h2><p>Fill in simple boxes and download a clean PDF or Word file. There is no Assignment Hub name on your CV. Trainee accounts are free.</p>${cta('trainee', 'Create a free trainee account')}</section>`,
      faqs: [
        ['How long should a teacher CV be?', 'One page is enough for most new teachers. Two pages is fine if you have more experience.'],
        ['Should I put my TSC number on my CV?', 'Yes, if you are registered. If your application is still being processed, say so honestly.'],
        ['What if I have only teaching practice experience?', 'That is normal for a new teacher. Describe the classes you taught, one thing you tried and what learners gained.'],
      ],
    },
  ];
}
