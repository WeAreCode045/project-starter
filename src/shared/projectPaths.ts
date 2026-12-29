import { NAME_MESSAGES, type NameValidationCode } from "../protocol.js";

export const MAX_PROJECT_NAME_LENGTH = 36;

/** Folder slug from a display name: lowercase, hyphens, at most 36 characters. */
export function slugifyProjectFolderName(projectName: string): string {
  return projectName
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+/, "")
    .slice(0, MAX_PROJECT_NAME_LENGTH)
    .replace(/-+$/, "");
}

export function pathsEqual(left: string, right: string): boolean {
  return (
    left.replace(/\\/g, "/").replace(/\/$/, "") ===
    right.replace(/\\/g, "/").replace(/\/$/, "")
  );
}

function pathMeta(basePath: string): {
  parts: string[];
  drive?: string;
  absolute: boolean;
} {
  const normalized = basePath.replace(/\\/g, "/");
  const drive = /^([A-Za-z]:)/.exec(normalized)?.[1];
  const absolute = normalized.startsWith("/") || Boolean(drive);
  const parts = normalized
    .split("/")
    .filter((part) => part.length > 0 && part !== drive);
  return drive ? { parts, drive, absolute } : { parts, absolute };
}

function joinParts(
  meta: { parts: string[]; drive?: string; absolute: boolean },
  extra: string[] = [],
): string {
  const sep = meta.drive ? "\\" : "/";
  const joined = [
    ...meta.parts,
    ...extra.map((part) => part.replace(/\\/g, "/")),
  ].filter(Boolean);
  if (meta.drive) {
    return `${meta.drive}${sep}${joined.join(sep)}`;
  }
  if (meta.absolute) {
    return `/${joined.join(sep)}`;
  }
  return joined.join(sep);
}

export function classifyProjectName(
  projectName: string,
): Exclude<NameValidationCode, "exists" | "exists-empty" | "root-missing"> {
  const trimmed = projectName.trim();
  if (trimmed.length === 0) {
    return "empty";
  }
  if (
    trimmed.includes("..") ||
    trimmed.includes("/") ||
    trimmed.includes("\\")
  ) {
    return "format";
  }
  if (slugifyProjectFolderName(trimmed).length === 0) {
    return "format";
  }
  return "ok";
}

export function resolveProjectDirectory(
  rootFolder: string,
  projectName: string,
): string {
  const nameCode = classifyProjectName(projectName);
  if (nameCode !== "ok") {
    throw new Error(NAME_MESSAGES[nameCode]);
  }
  const meta = pathMeta(rootFolder.trim());
  const folderName = slugifyProjectFolderName(projectName);
  if (folderName.length === 0) {
    throw new Error(NAME_MESSAGES.format);
  }
  return joinParts(meta, [folderName]);
}

/** Folder inside `basePath` where appwrite.config.json should live (relative path or "."). */
export function resolveAppwriteLocalDirectory(
  basePath: string,
  localFolder: string,
): string {
  const trimmed = localFolder.trim() || ".";
  const parts = trimmed
    .replace(/\\/g, "/")
    .split("/")
    .filter((part) => part.length > 0);
  if (
    parts.some((part) => part === "..") ||
    /^[a-zA-Z]:/.test(trimmed) ||
    trimmed.startsWith("/")
  ) {
    throw new Error(
      "Use a folder inside the project, for example backend or apps/api.",
    );
  }
  const relative = parts.filter((part) => part !== ".");
  if (relative.length === 0) {
    return basePath.replace(/[\\/]+$/, "");
  }
  return joinParts(pathMeta(basePath.replace(/[\\/]+$/, "")), relative);
}

/** Relative path from `basePath` to a folder the user picked in a dialog. */
export function appwriteLocalFolderFromPick(
  basePath: string,
  pickedPath: string,
): string {
  const base = basePath.replace(/\\/g, "/").replace(/\/$/, "");
  const picked = pickedPath.replace(/\\/g, "/").replace(/\/$/, "");
  if (picked === base) {
    return ".";
  }
  const prefix = `${base}/`;
  if (!picked.startsWith(prefix)) {
    throw new Error("Choose a folder inside the project.");
  }
  return picked.slice(prefix.length);
}

/** Resolves a folder relative to `projectPath`; `..` may point to a parent directory. */
export function resolveGitDirectory(
  projectPath: string,
  gitFolder: string,
): string {
  const meta = pathMeta(projectPath);
  const parts = (gitFolder.trim() || ".")
    .replace(/\\/g, "/")
    .split("/")
    .filter((part) => part.length > 0);
  for (const part of parts) {
    if (part === ".") {
      continue;
    }
    if (part === "..") {
      const minParts = meta.drive ? 0 : 0;
      if (meta.parts.length <= minParts) {
        throw new Error("The repository folder is outside the filesystem.");
      }
      meta.parts.pop();
      continue;
    }
    if (/^[a-zA-Z]:/.test(part) || part.startsWith("/")) {
      throw new Error(
        "Use a folder relative to the project, for example . or ..",
      );
    }
    meta.parts.push(part);
  }
  return joinParts(meta);
}

export function assertGitRepositoryPick(
  projectPath: string,
  pickedPath: string,
): void {
  const project = projectPath.replace(/\\/g, "/").replace(/\/$/, "");
  const picked = pickedPath.replace(/\\/g, "/").replace(/\/$/, "");
  if (picked === project || project.startsWith(`${picked}/`)) {
    return;
  }
  throw new Error(
    "Choose the Git repository folder that contains this project (the project folder or a parent).",
  );
}

/** Relative path from `projectPath` to a picked repository folder (may use `..`). */
export function gitFolderFromPick(
  projectPath: string,
  pickedPath: string,
): string {
  assertGitRepositoryPick(projectPath, pickedPath);
  const from = pathMeta(projectPath).parts;
  const to = pathMeta(pickedPath).parts;
  let common = 0;
  while (
    common < from.length &&
    common < to.length &&
    from[common]!.toLowerCase() === to[common]!.toLowerCase()
  ) {
    common += 1;
  }
  const up = from.length - common;
  const down = to.slice(common);
  if (up === 0 && down.length === 0) {
    return ".";
  }
  return [...Array(up).fill(".."), ...down].join("/");
}
