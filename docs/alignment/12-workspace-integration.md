# 12. Workspace integration (Phase 3B)

The shared curriculum registry supplies the academic content; the workspaces stay as they were. Nothing here approves
an outcome, turns on AI, or publishes. The three flags stay off by default, and with them off every prompt, page and
response is what it was at `92c7a22`.

## How a resource reaches a workspace

1. A batch names its audience and, if wanted, the part of the workspace, the lab and the lab tool. Otherwise the usual
   place for that content type is used. The list of places is code: `backend/src/curriculum-registry/destinations.ts`.
2. The place is kept in the resource's provenance next to outcomes, curriculum version, AI model and cost.
3. After review, publishing creates one publication per place. One resource can have several.
4. The reader's profile, school, grade, subjects, subscription and dates are checked on every read. The place only decides
   where an allowed resource is shown. A learner sees lab activities only for the lab their grade and pathway give them.
5. A publication without a place (all made before this phase) stays in the document list.

A tool can be named only if it exists in that lab. Dance and aural practice in Music Studio are recorded as not built.
