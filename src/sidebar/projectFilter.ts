export type ProjectFilter = "all" | "git" | "appwrite";

export const FILTER_LABELS: Record<ProjectFilter, string> = {
  all: "All projects",
  git: "Git repositories",
  appwrite: "Appwrite projects",
};

export interface ProjectKinds {
  git: boolean;
  appwrite: boolean;
}

export function matchesFilter(
  kinds: ProjectKinds,
  filter: ProjectFilter,
): boolean {
  return filter === "all" || (filter === "git" ? kinds.git : kinds.appwrite);
}