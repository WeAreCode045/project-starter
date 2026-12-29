import { readdir, stat } from "node:fs/promises";
import path from "node:path";
import { resolveAppwriteLocalDirectory } from "../shared/projectPaths.js";
import { isNonAppwrite } from "./projectFlags.js";
import { gitRepositoryDirectory } from "./gitRoot.js";
import { scanAppwriteConfig } from "./projectScan.js";

const MAX_SCAN_DEPTH = 3;
const SKIPPED_FOLDERS = new Set([
  "node_modules",
  "dist",
  "build",
  "out",
  "vendor",
  "target",
  "__pycache__",
]);

let readStoredAppwriteFolder: (projectPath: string) => string = () => ".";

export function setAppwriteFolderSource(
  reader: (projectPath: string) => string,
): void {
  readStoredAppwriteFolder = reader;
}

export function storedAppwriteFolder(projectPath: string): string {
  const value = readStoredAppwriteFolder(projectPath).trim();
  return value || ".";
}

async function hasAppwriteConfig(directory: string): Promise<boolean> {
  const info = await stat(path.join(directory, "appwrite.config.json")).catch(
    () => undefined,
  );
  return Boolean(info?.isFile());
}

/**
 * Folder inside `projectPath` where appwrite.config.json lives (relative path or ".").
 * Searches nested folders when nothing is stored and the project root has no config.
 */
export async function discoverAppwriteLocalFolder(
  projectPath: string,
): Promise<string> {
  if (await hasAppwriteConfig(projectPath)) {
    return ".";
  }
  const gitRoot = await gitRepositoryDirectory(projectPath);
  const searchRoots = [...new Set([projectPath, gitRoot].filter(Boolean))];

  const listChildDirectories = async (folder: string): Promise<string[]> => {
    const entries = await readdir(folder, { withFileTypes: true }).catch(
      () => [],
    );
    return entries
      .filter(
        (entry) =>
          entry.isDirectory() &&
          !entry.name.startsWith(".") &&
          !SKIPPED_FOLDERS.has(entry.name),
      )
      .sort((left, right) => left.name.localeCompare(right.name))
      .map((entry) => path.join(folder, entry.name));
  };

  const visit = async (
    folder: string,
    depth: number,
  ): Promise<string | undefined> => {
    if (depth > MAX_SCAN_DEPTH) {
      return undefined;
    }
    const nestedGit = await stat(path.join(folder, ".git")).then(
      () => true,
      () => false,
    );
    if (
      nestedGit &&
      !searchRoots.some((root) => path.resolve(folder) === path.resolve(root))
    ) {
      return undefined;
    }
    if (await hasAppwriteConfig(folder)) {
      const rel = path.relative(projectPath, folder).replace(/\\/g, "/");
      const candidate = rel.length > 0 ? rel : ".";
      if (
        candidate !== "." &&
        (candidate.includes("..") || path.isAbsolute(candidate))
      ) {
        return undefined;
      }
      try {
        resolveAppwriteLocalDirectory(projectPath, candidate);
        return candidate;
      } catch {
        return undefined;
      }
    }
    for (const child of await listChildDirectories(folder)) {
      const found = await visit(child, depth + 1);
      if (found) {
        return found;
      }
    }
    return undefined;
  };

  for (const root of searchRoots) {
    const found = await visit(root, 0);
    if (found) {
      return found;
    }
  }
  return ".";
}

/** Absolute path to the folder that holds (or will hold) appwrite.config.json for this listed project. */
function projectBasePath(projectPath: string): string {
  return projectPath.replace(/[\\/]+$/, "");
}

function resolveAppwriteDirectory(
  projectPath: string,
  localFolder: string,
): string {
  try {
    return resolveAppwriteLocalDirectory(projectPath, localFolder);
  } catch {
    return projectBasePath(projectPath);
  }
}

export async function appwriteDirectory(projectPath: string): Promise<string> {
  const base = projectBasePath(projectPath);
  const stored = storedAppwriteFolder(projectPath);
  if (stored !== ".") {
    return resolveAppwriteDirectory(projectPath, stored);
  }
  if (await hasAppwriteConfig(projectPath)) {
    return base;
  }
  const discovered = await discoverAppwriteLocalFolder(projectPath);
  if (discovered !== ".") {
    return resolveAppwriteDirectory(projectPath, discovered);
  }
  return base;
}

export async function detectAppwriteLinked(
  projectPath: string,
): Promise<boolean> {
  const directory = await appwriteDirectory(projectPath);
  const appwrite = await scanAppwriteConfig(directory);
  return appwrite.found && !appwrite.error;
}

export async function detectProjectKinds(
  projectPath: string,
): Promise<{ git: boolean; appwrite: boolean }> {
  const gitRoot = await gitRepositoryDirectory(projectPath);
  let appwrite = false;
  if (!isNonAppwrite(projectPath)) {
    try {
      appwrite = await detectAppwriteLinked(projectPath);
    } catch {
      appwrite = false;
    }
  }
  return {
    git: gitRoot.length > 0,
    appwrite,
  };
}
