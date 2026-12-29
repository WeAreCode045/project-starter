import path from "node:path";
import {
  NAME_MESSAGES,
  type NameValidation,
  type NameValidationCode,
} from "../protocol.js";
import {
  appwriteLocalFolderFromPick as appwriteLocalFolderFromPickShared,
  classifyProjectName,
  gitFolderFromPick as gitFolderFromPickShared,
  MAX_PROJECT_NAME_LENGTH,
  slugifyProjectFolderName,
  resolveAppwriteLocalDirectory as resolveAppwriteLocalDirectoryShared,
  resolveGitDirectory as resolveGitDirectoryShared,
  resolveProjectDirectory as resolveProjectDirectoryShared,
} from "../shared/projectPaths.js";

export {
  classifyProjectName,
  MAX_PROJECT_NAME_LENGTH,
  slugifyProjectFolderName,
};

const GITHUB_OWNER_PATTERN = /^[A-Za-z0-9](?:[A-Za-z0-9-]{0,37}[A-Za-z0-9])?$/;
const REPO_NAME_PATTERN = /^[A-Za-z0-9._-]+$/;
const UNSAFE_REMOTE_PATTERN = /[\s"'\\;|&$<>`]/;

export function validationResult(
  code: NameValidationCode,
  projectPath = "",
): NameValidation {
  return {
    code,
    message: NAME_MESSAGES[code],
    projectPath,
  };
}

export function resolveProjectDirectory(
  rootFolder: string,
  projectName: string,
): string {
  const target = resolveProjectDirectoryShared(rootFolder, projectName);
  const root = path.resolve(rootFolder);
  const resolved = path.resolve(target);
  const relative = path.relative(root, resolved);
  if (relative.startsWith("..") || path.isAbsolute(relative)) {
    throw new Error("The project path escapes the chosen folder.");
  }
  return resolved;
}

/** Folder inside `basePath` where appwrite.config.json should live (relative path or "."). */
export function resolveAppwriteLocalDirectory(
  basePath: string,
  localFolder: string,
): string {
  const target = resolveAppwriteLocalDirectoryShared(basePath, localFolder);
  const base = path.resolve(basePath);
  const resolved = path.resolve(target);
  const relative = path.relative(base, resolved);
  if (relative.startsWith("..") || path.isAbsolute(relative)) {
    throw new Error("The Appwrite folder must stay inside the project.");
  }
  return resolved;
}

/** Relative path from `basePath` to a folder the user picked in a dialog. */
export function appwriteLocalFolderFromPick(
  basePath: string,
  pickedPath: string,
): string {
  return appwriteLocalFolderFromPickShared(
    path.resolve(basePath),
    path.resolve(pickedPath),
  );
}

/** Git working tree relative to the project path; may use `..` for a parent repository. */
export function resolveGitDirectory(
  projectPath: string,
  gitFolder: string,
): string {
  return path.resolve(resolveGitDirectoryShared(projectPath, gitFolder));
}

export function gitFolderFromPick(
  projectPath: string,
  pickedPath: string,
): string {
  return gitFolderFromPickShared(
    path.resolve(projectPath),
    path.resolve(pickedPath),
  );
}

export function assertGithubOwner(owner: string): void {
  if (!GITHUB_OWNER_PATTERN.test(owner)) {
    throw new Error("Invalid GitHub owner.");
  }
}

export function assertRepoName(repoName: string): void {
  if (!REPO_NAME_PATTERN.test(repoName) || repoName.length > 100) {
    throw new Error("Invalid repository name.");
  }
}

export function assertSafeRemoteUrl(remoteUrl: string): string {
  const trimmed = remoteUrl.trim();
  if (trimmed.length === 0 || trimmed.length > 300) {
    throw new Error("Enter a remote URL.");
  }
  if (UNSAFE_REMOTE_PATTERN.test(trimmed)) {
    throw new Error("The remote URL contains invalid characters.");
  }
  const https = /^https:\/\/[^\s]+$/;
  const ssh = /^ssh:\/\/[^\s]+$/;
  const scp = /^git@[A-Za-z0-9.-]+:[A-Za-z0-9._/-]+$/;
  if (!https.test(trimmed) && !ssh.test(trimmed) && !scp.test(trimmed)) {
    throw new Error("Use an https://, ssh://, or git@ remote URL.");
  }
  return trimmed;
}

export function assertEndpoint(endpoint: string): string {
  let parsed: URL;
  try {
    parsed = new URL(endpoint);
  } catch {
    throw new Error("The Appwrite endpoint is invalid.");
  }
  if (parsed.protocol !== "https:" && parsed.protocol !== "http:") {
    throw new Error("The Appwrite endpoint must be http or https.");
  }
  return parsed.toString().replace(/\/$/, "");
}
