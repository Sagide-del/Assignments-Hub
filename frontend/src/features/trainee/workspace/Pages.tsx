import { useNavigate } from "react-router-dom";
import { PageHeader } from "../../../components/ui/Saas";
import { Career } from "../Career";
import { MicroteachingStudio } from "../MicroteachingStudio";
import { PersonalDocuments } from "../PersonalDocuments";
import { PracticeJourney } from "../PracticeJourney";
import { TraineeCoach } from "../TraineeCoach";
import { Choices, MyDetails, Resources } from "../TraineeWorkspace";
import { useQueryClient } from "@tanstack/react-query";

const PAGES = { practice: ["Teaching practice", "Plan, teach, reflect and keep your evidence in one place."], studio: ["Microteaching Studio", "Practise one teaching skill at a time."], documents: ["My documents", "Your own private lesson plans, notes and journals."], resources: ["Study resources", "Reviewed notes, guides and practice for your learning areas."], coach: ["Learning coach", "Rate your topics, and get help with the ones you find hard."], career: ["Interview and career", "Prepare your CV, letters and interview answers."], details: ["My details", "Your college, learning areas and practice classes."] } as const;
/** The workspace pages around the topics. Each one opens from the menu. */
export function TraineePage({ page }: { page: keyof typeof PAGES }) {
  const go = useNavigate(), client = useQueryClient();
  return (
    <div className="space-y-6">
      <PageHeader title={PAGES[page][0]} meta={PAGES[page][1]} />
      {page === "practice" ? <><PracticeJourney onStudio={() => go("/trainee/studio")} /><Resources of="practice" /></> : page === "studio" ? <MicroteachingStudio /> : page === "documents" ? <PersonalDocuments /> : page === "resources" ? <Resources of="study" /> : page === "career" ? <Career /> : page === "details" ? <><MyDetails /><Choices /></>
        : <TraineeCoach onSaved={() => { void client.invalidateQueries({ queryKey: ["workspace-documents"] }); go("/trainee/documents"); }} />}
    </div>
  );
}
