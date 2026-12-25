import { Link } from "react-router-dom";
import { PageHeader } from "../../components/ui/Saas";
import { allTools } from "./navigation";

/** Every administrator tool in one place, for what is not needed every day. */
export function AllTools() {
  return (
    <div className="space-y-6">
      <PageHeader title="All tools" />
      {allTools.map(([group, items]) => (
        <section key={group} aria-label={group}>
          <h2 className="mb-2 font-semibold">{group}</h2>
          <ul className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
            {items.map(([label, to]) => <li key={label}><Link to={to} className="flex min-h-11 items-center rounded-lg border bg-white px-4 text-sm hover:bg-slate-50">{label}</Link></li>)}
          </ul>
        </section>
      ))}
    </div>
  );
}
