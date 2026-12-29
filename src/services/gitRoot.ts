import { stat } from "node:fs/promises";
import path from "node:path";
import { resolveGitDirectory } from "../shared/projectPaths.js";
import { scanProjectFolder } from "./projectScan.js";
import { runCommand } from "./cliEnv.js";

let readStoredGitFolder: (projectPath: string) => string = () => ".";

export function setGitFolderSource(reader: (projectPath: string) => string): void {
  readStoredGitFolder = reader;
}

export function storedGitFolder(projectPath: string): string {
  const value = readStoredGitFolder(projectPath).trim();
  return value || ".";
}

async function hasGitMarker(directory: string): Promise<boolean> {
  const marker = path.join(directory, ".git");
  const info = await stat(marker).catch(() => undefined);
  return Boolean(info && (info.isDirectory() || info.isFile()));
}

/** Git working tree for a project, honouring a stored repository folder and parent lookup. */
export async function gitRepositoryDirectory(
  projectPath: string,
  gitFolder?: string,
): Promise<string> {
  const stored = gitFolder ?? storedGitFolder(projectPath);
  if (stored !== ".") {
    const resolved = resolveGitDirectory(projectPath, stored);
    if (await hasGitMarker(resolved)) {
      return gitTopLevel(resolved);
    }
    return "";
  }
  const scan = await scanProjectFolder(projectPath);
  if (scan.git.found && scan.git.root) {
    return scan.git.root;
  }
  if (await hasGitMarker(projectPath)) {
    return gitTopLevel(projectPath);
  }
  return "";
}

async function gitTopLevel(directory: string): Promise<string> {
  try {
    const result = await runCommand("git", ["rev-parse", "--show-toplevel"], {
      cwd: directory,
      env: { ...process.env, GIT_TERMINAL_PROMPT: "0" },
    });
    const top = result.stdout.trim();
    return top.length > 0 ? top : directory;
  } catch {
    return directory;
  }
}

export async function readGitRemoteForProject(projectPath: string): Promise<string> {
  const root = await gitRepositoryDirectory(projectPath);
  if (!root) {
    return "";
  }
  try {
    const { readFile } = await import("node:fs/promises");
    const config = await readFile(path.join(root, ".git", "config"), "utf8");
    return config.match(/\[remote "origin"\][^[]*url\s*=\s*(\S+)/)?.[1] ?? "";
  } catch {
    return "";
  }
}

export async function assertGitRepository(projectPath: string, gitFolder: string): Promise<string> {
  const resolved = resolveGitDirectory(projectPath, gitFolder);
  if (!(await hasGitMarker(resolved))) {
    throw new Error(`No Git repository in ${resolved}. Choose a folder that contains .git.`);
  }
  return gitTopLevel(resolved);
}

export async function detectProjectKinds(
  projectPath: string,
): Promise<{ git: boolean; appwrite: boolean }> {
  const scan = await scanProjectFolder(projectPath);
  const gitRoot = await gitRepositoryDirectory(projectPath);
  return {
    git: gitRoot.length > 0,
    appwrite: scan.appwrite.found && !scan.appwrite.error,
  };
}