import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { apiErrorMessage } from "../../api/axios";
import { mathematicsApi, mathematicsLabel } from "../../api/mathematics.api";
import { useAuthStore } from "../../store/auth.store";

/** Senior learners record which mathematics subject they take. Shows nothing for other grades. */
export function MathematicsChoice() {
  const user = useAuthStore((s) => s.user);
  const client = useQueryClient();
  const key = ["my-mathematics", user?.id, user?.schoolId];
  const current = useQuery({ queryKey: key, queryFn: mathematicsApi.mine, retry: false });
  const save = useMutation({
    mutationFn: (selection: "CORE_MATHEMATICS" | "ESSENTIAL_MATHEMATICS") =>
      mathematicsApi.choose(selection, current.data?.version ?? 0),
    onSuccess: () => void client.invalidateQueries(),
  });
  const data = current.data;
  if (!data?.required) return null;
  return (
    <div className="mt-4 border-t border-slate-100 pt-4">
      <h3 className="text-sm font-semibold">Mathematics</h3>
      {data.set_by_school ? (
        <p className="mt-1 text-xs text-slate-500">{mathematicsLabel[data.selection]} · set by your school</p>
      ) : (
        <>
          <p className="mt-1 text-xs text-slate-500">
            {data.selection === "PENDING_SELECTION"
              ? "Choose the mathematics subject you take. Ask your school if you are not sure."
              : "Your earlier work stays available if you change this."}
          </p>
          <div className="mt-2 flex flex-wrap gap-2">
            {data.options.map((option) => (
              <button
                key={option}
                type="button"
                aria-pressed={data.selection === option}
                disabled={save.isPending || data.selection === option}
                onClick={() => save.mutate(option as "CORE_MATHEMATICS" | "ESSENTIAL_MATHEMATICS")}
                className={`min-h-11 rounded-lg border px-3 py-2 text-sm ${data.selection === option ? "border-[#8ca42d] bg-[#f5f7ed] font-medium" : "border-slate-200 bg-white"}`}
              >
                {mathematicsLabel[option]}
              </button>
            ))}
          </div>
        </>
      )}
      {save.isError && (
        <p role="alert" className="mt-2 text-sm text-amber-900">
          {apiErrorMessage(save.error, "Your mathematics choice could not be saved.")}
        </p>
      )}
    </div>
  );
}
