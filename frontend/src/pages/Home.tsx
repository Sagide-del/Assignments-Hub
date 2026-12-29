import { LegalLinks } from "../components/ui/Legal";
import popularGuides from '../../content/popular-guides.json';
import "./home-mobile.css";
import { useEffect } from "react";
import { showHomepageFaq } from "../utils/homepage-schema";
import homeContent from "../content/homepage.json";
import { HomeProductPreview } from "../components/HomeProductPreview";
import { Link } from "react-router-dom";
import {
  ArrowRight,
  BookOpenCheck,
  CheckCircle2,
  GraduationCap,
  MessageCircle,
  FolderKanban,
  School,
} from "lucide-react";
import { AssignmentHubWordmark } from "../components/ui/Logo";

const WHATSAPP_NUMBER = "254748519923";
const WHATSAPP_CONTACT_URL = `https://wa.me/${WHATSAPP_NUMBER}?text=${encodeURIComponent("Hello, I would like to learn more about Assignment Hub.")}`;
const WHATSAPP_DEMO_URL = `https://wa.me/${WHATSAPP_NUMBER}?text=${encodeURIComponent("Hello, I would like to book a free Assignment Hub school demo.")}`;

const products = [
  {
    id: "for-learners",
    Icon: BookOpenCheck,
    title: "Learners",
    promise: "Know what to revise next",
    points: ["Topic practice with explained answers", "KJSEA and KCBE style timed mocks", "Study plans built from your results", "3D science labs, music, sports and coding"],
    price: "KES 300 a month",
    action: ["/register?account=independent", "Create learner account"],
    more: ["/free-revision/", "Try free questions"],
  },
  {
    id: "for-teachers",
    Icon: FolderKanban,
    title: "Teachers",
    promise: "Plan the term in less time",
    points: ["Schemes of work for your grade and subject", "Lesson plans made from your scheme", "Records of work, notes and timetable", "TPAD evidence kept in order"],
    price: "Free to create. KES 199 for 30 days of downloads",
    action: ["/register?account=teacher", "Create teacher account"],
    more: ["/teachers/", "See teacher tools"],
  },
  {
    id: "for-trainees",
    Icon: GraduationCap,
    title: "Teacher trainees",
    promise: "Be ready for class and for the interview",
    points: ["Teaching practice, step by step", "Microteaching timer and score sheet", "Portfolio from your own lessons", "CV, letters and interview practice"],
    price: "Free",
    action: ["/register?account=trainee", "Create trainee account"],
    more: ["/trainees/", "See trainee tools"],
  },
  {
    id: "for-schools",
    Icon: School,
    title: "Schools and parents",
    promise: "See how every learner is doing",
    points: ["Assignments, marking and class reports", "SBA planning for Grades 10 and 11", "Teachers see only their own classes", "Clear reports to share with parents"],
    price: "KES 200 per learner a year",
    action: [WHATSAPP_DEMO_URL, "Request a school demo"],
    more: ["/about/", "About Assignment Hub"],
  },
];

const lessons = [
  ["/lessons/the-circulatory-system/", "/lessons/the-circulatory-system-cover.webp", "Grade 8", "How your heart moves blood around your body"],
  ["/lessons/the-menstrual-cycle/", "/lessons/the-menstrual-cycle-cover.webp", "Grade 8", "The menstrual cycle, step by step"],
  ["/lessons/semiquavers-and-triplets/", "/lessons/semiquavers-and-triplets-cover.webp", "Grade 10", "Music and Dance: hear what fits inside one beat"],
];
const samples = [
  ["/teachers/schemes-of-work/", "CBC scheme of work", "Sample and Word template"],
  ["/teachers/lesson-plans/", "CBC lesson plan", "Sample and Word template"],
  ["/trainees/interview-questions/", "Teacher interview questions", "24 questions with tips"],
  ["/revision/grade-9/", "Grade 9 revision", "Questions and answers"],
  ["/revision/grade-8/", "Grade 8 revision", "Questions and answers"],
  ["/revision/grade-6/", "Grade 6 revision", "Questions and answers"],
];

const faqs = homeContent.faqs;

export default function Home() {
  useEffect(() => {
    showHomepageFaq(true);
    return () => showHomepageFaq(false);
  }, []);
  return (
    <div className="min-h-screen bg-[#F8FAFC] text-[#101820]">
      <header className="sticky top-0 z-40 border-b border-slate-200/80 bg-white/95 backdrop-blur">
        <nav
          className="mx-auto flex min-h-[72px] max-w-7xl items-center justify-between gap-4 px-4 sm:px-6 lg:px-8"
          aria-label="Primary navigation"
        >
          <Link
            to="/"
            aria-label="Assignment Hub home"
            className="rounded-lg focus:outline-none focus-visible:ring-2 focus-visible:ring-[#101820] focus-visible:ring-offset-2"
          >
            <AssignmentHubWordmark size="sm" />
          </Link>
          <div className="hidden items-center gap-7 text-sm font-semibold text-slate-600 md:flex">
            <a href="/free-revision/" className="transition hover:text-[#101820]">
              Students
            </a>
            <a href="/teachers/" className="transition hover:text-[#101820]">
              Teachers
            </a>
            <a href="/trainees/" className="transition hover:text-[#101820]">
              Trainees
            </a>
            <a href="#for-schools" className="transition hover:text-[#101820]">
              Schools
            </a>
            <a href="/blog/" data-blog-home-link className="transition hover:text-[#101820]">
              Blog
            </a>
            <a href="#pricing" className="transition hover:text-[#101820]">
              Pricing
            </a>
          </div>
          <Link
            to="/login"
            className="inline-flex min-h-11 items-center justify-center rounded-xl bg-[#B5E61D] px-5 text-sm font-bold text-[#101820] transition hover:bg-[#a8d617] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#101820] focus-visible:ring-offset-2"
          >
            Sign in
          </Link>
        </nav>
        <div className="grid grid-cols-4 border-t border-slate-100 bg-white text-xs font-semibold text-[#365000] md:hidden" role="group" aria-label="Choose your section">
          {[["/free-revision/", "Students"], ["/teachers/", "Teachers"], ["/trainees/", "Trainees"], ["/blog/", "Guides"]].map(([href, label]) => (
            <a key={href} href={href} className="flex min-h-11 items-center justify-center">{label}</a>
          ))}
        </div>
      </header>

      <main className="home-page">
        <section className="home-hero relative overflow-hidden border-b border-slate-200 bg-white">
          <div
            className="absolute -right-28 top-16 h-80 w-80 rounded-full bg-[#B5E61D]/15 blur-3xl"
            aria-hidden="true"
          />
          <div className="mx-auto grid max-w-7xl gap-12 px-4 py-16 sm:px-6 sm:py-20 lg:grid-cols-[1.08fr_0.92fr] lg:items-center lg:px-8 lg:py-28">
            <div className="hero-copy relative max-w-3xl">
              <p className="mb-5 text-xs font-extrabold uppercase tracking-[0.18em] text-[#526b00]">
                For Kenyan learners, teachers and teacher trainees
              </p>
              <h1 className="max-w-3xl text-4xl font-bold leading-[1.04] tracking-[-0.045em] text-[#101820] sm:text-5xl lg:text-[4.4rem]">
                {homeContent.heading}
              </h1>
              <p className="mt-6 max-w-2xl text-lg leading-8 text-slate-600 sm:text-xl">
                {homeContent.subtitle}
              </p>
              <div className="hero-actions mt-8 flex flex-col gap-3 sm:flex-row">
                <a
                  href="/free-revision"
                  className="inline-flex min-h-12 items-center justify-center rounded-xl bg-[#101820] px-6 text-sm font-bold text-white transition hover:bg-[#1c2a38] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#B5E61D] focus-visible:ring-offset-2"
                >
                  Try Free CBC Revision
                </a>
                <a
                  href="/teachers/schemes-of-work/"
                  className="inline-flex min-h-12 items-center justify-center rounded-xl bg-[#B5E61D] px-6 text-sm font-bold text-[#101820] transition hover:bg-[#a8d617]"
                >
                  Get a scheme of work
                </a>
                <a
                  href="/trainees/"
                  className="inline-flex min-h-12 items-center justify-center rounded-xl border border-slate-300 bg-white px-6 text-sm font-bold text-[#101820] transition hover:border-slate-400 hover:bg-slate-50"
                >
                  I'm a teacher trainee
                </a>
              </div>
              <div className="hero-trust mt-6 flex flex-wrap gap-x-5 gap-y-2 text-sm font-semibold text-slate-600">
                <span className="inline-flex items-center gap-2">
                  <CheckCircle2 className="h-4 w-4 text-[#526b00]" /> No app to
                  install
                </span>
                <span className="inline-flex items-center gap-2">
                  <CheckCircle2 className="h-4 w-4 text-[#526b00]" /> Free samples,
                  no login
                </span>
                <span className="inline-flex items-center gap-2">
                  <CheckCircle2 className="h-4 w-4 text-[#526b00]" /> Works on
                  everyday phones
                </span>
              </div>
            </div>

            <HomeProductPreview />
          </div>
        </section>

        <section id="products" className="mx-auto max-w-7xl scroll-mt-24 px-4 py-16 sm:px-6 lg:px-8 lg:py-20" aria-labelledby="products-heading">
          <h2 id="products-heading" className="max-w-2xl text-3xl font-bold tracking-tight sm:text-4xl">
            What would you like to do?
          </h2>
          <div className="mt-10 grid gap-4 md:grid-cols-2">
            {products.map(({ id, Icon, title, promise, points, price, action, more }) => (
              <article key={id} id={id} className="flex scroll-mt-28 flex-col rounded-2xl border border-slate-200 bg-white p-6 sm:p-8">
                <p className="flex items-center gap-2 text-sm font-bold text-[#526b00]">
                  <Icon size={20} aria-hidden="true" /> {title}
                </p>
                <h3 className="mt-3 text-2xl font-bold tracking-tight">{promise}</h3>
                <ul className="mt-5 grow space-y-2.5 text-slate-700">
                  {points.map((point) => (
                    <li key={point} className="flex gap-2.5">
                      <CheckCircle2 className="mt-1 h-4 w-4 shrink-0 text-[#607b00]" aria-hidden="true" /> {point}
                    </li>
                  ))}
                </ul>
                <p className="mt-6 text-sm font-semibold text-slate-600">{price}</p>
                <div className="mt-4 flex flex-wrap items-center gap-x-5 gap-y-2">
                  <a href={action[0]} className="inline-flex min-h-11 items-center justify-center rounded-xl bg-[#101820] px-5 text-sm font-bold text-white transition hover:bg-[#1c2a38]">
                    {action[1]}
                  </a>
                  <a href={more[0]} className="inline-flex min-h-11 items-center text-sm font-bold text-[#365000] underline decoration-[#B5E61D] decoration-2 underline-offset-4">
                    {more[1]}
                  </a>
                </div>
              </article>
            ))}
          </div>
        </section>

        <section className="bg-[#101820] text-white" aria-labelledby="revision-heading">
          <div className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8 lg:py-20">
            <h2 id="revision-heading" className="text-3xl font-bold tracking-tight sm:text-4xl">
              Use these free, without an account
            </h2>
            <div className="mt-8 grid gap-2 sm:gap-3 lg:grid-cols-3">
              {lessons.map(([href, picture, grade, title]) => (
                <a key={href} href={href} className="grid grid-cols-[6.5rem_1fr] items-center gap-4 overflow-hidden rounded-xl border border-white/15 bg-white/5 transition hover:border-[#B5E61D] sm:grid-cols-[minmax(0,15rem)_1fr] sm:gap-5 lg:grid-cols-1 lg:content-start lg:gap-0">
                  <img src={picture} alt="" width="1280" height="720" loading="lazy" className="h-full w-full object-cover sm:aspect-video" />
                  <span className="py-3 pr-4 sm:py-4 sm:pr-5 lg:p-5">
                    <span className="block text-sm text-[#B5E61D]">Free animated lesson, {grade}</span>
                    <span className="mt-1 block font-bold sm:text-lg">{title}</span>
                  </span>
                </a>
              ))}
            </div>
            <div className="mt-2 grid gap-2 sm:mt-3 sm:grid-cols-2 sm:gap-3 lg:grid-cols-3">
              {samples.map(([href, title, note]) => (
                <a key={href} href={href} className="flex min-h-16 items-center justify-between gap-4 rounded-xl border border-white/15 bg-white/5 px-5 py-3.5 transition sm:py-5 hover:border-[#B5E61D]">
                  <span>
                    <span className="block font-bold">{title}</span>
                    <span className="mt-1 block text-sm text-slate-300">{note}</span>
                  </span>
                  <ArrowRight className="h-5 w-5 shrink-0 text-[#B5E61D]" aria-hidden="true" />
                </a>
              ))}
            </div>
            <p className="mt-6 text-sm text-slate-300">
              Our own practice and examples. Use them with your KICD curriculum designs and your school's guidance.
            </p>
          </div>
        </section>

        <section id="how-it-works" className="border-b border-slate-200 bg-white" aria-labelledby="workflow-heading">
          <div className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8 lg:py-20">
            <h2 id="workflow-heading" className="text-3xl font-bold tracking-tight sm:text-4xl">
              Start in three steps
            </h2>
            <ol className="mt-10 grid gap-6 md:grid-cols-3">
              {[
                ["Try a free sample", "Open a quiz, a sample scheme or the interview questions. No account needed."],
                ["Create your account", "Choose learner, teacher or trainee, then add your grades and subjects."],
                ["Do this week's work", "Practise a topic, draft a scheme or plan a lesson. Come back to it from any phone or computer."],
              ].map(([title, text], index) => (
                <li key={title} className="border-t-2 border-[#B5E61D] pt-4">
                  <h3 className="text-xl font-bold">{index + 1}. {title}</h3>
                  <p className="mt-3 leading-7 text-slate-600">{text}</p>
                </li>
              ))}
            </ol>
          </div>
        </section>

        <section id="pricing" className="scroll-mt-24 bg-[#eaf7bb]" aria-labelledby="pricing-heading">
          <div className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8 lg:py-20">
            <h2 id="pricing-heading" className="text-3xl font-bold tracking-tight sm:text-4xl">
              Simple prices, paid with M-Pesa
            </h2>
            <dl className="mt-8 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
              {[
                ["Learners", "KES 300 / month", "Full learner workspace."],
                ["Teachers", "KES 199 / 30 days", "For PDF and Word downloads. Creating and editing are free."],
                ["Teacher trainees", "Free", "Practice, portfolio, CV and interview tools."],
                ["Schools", "KES 200 / learner / year", "Setup help included. Contact us to start."],
              ].map(([who, cost, note]) => (
                <div key={who} className="rounded-2xl bg-white p-6">
                  <dt className="text-sm font-bold text-slate-600">{who}</dt>
                  <dd className="mt-2 text-xl font-bold">{cost}</dd>
                  <dd className="mt-2 text-sm leading-6 text-slate-600">{note}</dd>
                </div>
              ))}
            </dl>
          </div>
        </section>

        <section
          className="mx-auto max-w-4xl px-4 py-16 sm:px-6 lg:px-8 lg:py-20"
          aria-labelledby="faq-heading"
        >
          <h2
            id="faq-heading"
            className="text-3xl font-bold tracking-tight sm:text-4xl"
          >
            Frequently asked questions
          </h2>
          <div className="mt-8 divide-y divide-slate-200 border-y border-slate-200">
            {faqs.map((faq) => (
              <details key={faq.question} className="group py-5">
                <summary className="flex cursor-pointer list-none items-center justify-between gap-6 text-base font-bold marker:hidden">
                  {faq.question}
                  <span
                    className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-slate-100 text-xl font-normal transition group-open:rotate-45"
                    aria-hidden="true"
                  >
                    +
                  </span>
                </summary>
                <p className="max-w-2xl pt-4 leading-7 text-slate-600">
                  {faq.answer}
                </p>
              </details>
            ))}
          </div>
        </section>

        <section
          className="mx-auto max-w-7xl px-4 pb-16 sm:px-6 lg:px-8 lg:pb-24"
          aria-labelledby="cta-heading"
        >
          <div className="overflow-hidden rounded-[2rem] bg-[#101820] px-6 py-12 text-white sm:px-10 lg:flex lg:items-end lg:justify-between lg:gap-10 lg:px-14 lg:py-14">
            <div className="max-w-2xl">
              <h2
                id="cta-heading"
                className="mt-4 text-3xl font-bold tracking-tight sm:text-4xl"
              >
                Not sure where to start?
              </h2>
              <p className="mt-4 leading-7 text-slate-300">
                Tell us your grade, subject or school on WhatsApp and we will
                show you what fits.
              </p>
            </div>
            <div className="mt-8 flex flex-col gap-3 sm:flex-row lg:mt-0">
              <a
                href={WHATSAPP_CONTACT_URL}
                target="_blank"
                rel="noreferrer"
                className="inline-flex min-h-12 items-center justify-center rounded-xl bg-[#B5E61D] px-6 text-sm font-bold text-[#101820]"
              >
                <MessageCircle className="mr-2 h-4 w-4" aria-hidden="true" /> Talk to us on WhatsApp
              </a>
              <Link
                to="/register"
                className="inline-flex min-h-12 items-center justify-center rounded-xl border border-white/20 px-6 text-sm font-bold text-white"
              >
                Create an account
              </Link>
            </div>
          </div>
        </section>
      </main>

      <footer className="bg-[#0a1117] text-slate-300">
        <nav aria-label="Teachers and trainees" className="mx-auto max-w-6xl px-6 pt-8 text-sm"><h2 className="font-semibold text-white">For teachers and trainees</h2><ul className="mt-3 flex flex-wrap gap-x-6 gap-y-3">{[["/teachers/schemes-of-work/", "Schemes of work"], ["/teachers/lesson-plans/", "Lesson plans"], ["/trainees/teaching-practice/", "Teaching practice"], ["/trainees/interview-questions/", "Teacher interview questions"], ["/trainees/cv-and-cover-letter/", "Teacher CV and cover letter"]].map(([href, label]) => <li key={href}><a href={href} className="hover:text-white">{label}</a></li>)}</ul></nav>
        <nav aria-label="Popular Guides" className="mx-auto max-w-6xl px-6 py-6 text-sm"><h2 className="font-semibold text-white">Popular Guides</h2><ul className="mt-3 flex flex-wrap gap-x-6 gap-y-3">{popularGuides.map(guide=><li key={guide.href}><a href={guide.href} className="hover:text-white">{guide.label}</a></li>)}</ul></nav>
        <LegalLinks className="mx-auto max-w-6xl px-6 pb-6 text-sm hover:[&_a]:text-white" />
        <div className="border-t border-white/10 px-4 py-5 text-center text-xs text-slate-400">
          © 2026 Andolih EdTech Studios. All rights reserved.
        </div>
      </footer>
    </div>
  );
}
