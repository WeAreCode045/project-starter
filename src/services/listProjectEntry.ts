import type { ProjectScan } from "../protocol.js";
import { resolveAppwriteLocalDirectory } from "../shared/projectPaths.js";
import { discoverAppwriteLocalFolder } from "./appwriteRoot.js";
import { scanAppwriteConfig, scanProjectFolder } from "./projectScan.js";

export type ListedProjectMetadata = {
  name: string;
  path: string;
  projectId: string;
  endpoint: string;
  organizationId: string;
  appwriteLocalFolder: string;
  linkedAppwrite: boolean;
  linkedGit: boolean;
};

export type ListedProjectMetadataResult =
  | { ok: true; entry: ListedProjectMetadata }
  | { ok: false; message: string };

export function isLinkedAppwrite(appwrite: ProjectScan["appwrite"]): boolean {
  return appwrite.found && !appwrite.error;
}

/** Resolves list metadata for a folder (Appwrite and Git optional). */
export async function resolveListedProjectMetadata(
  folder: string,
): Promise<ListedProjectMetadataResult> {
  const scan = await scanProjectFolder(folder);
  if (!scan.exists) {
    return { ok: false, message: `The folder ${folder} does not exist.` };
  }
  if (scan.appwrite.error) {
    return { ok: false, message: `${folder}: ${scan.appwrite.error}` };
  }
  let appwriteLocalFolder = await discoverAppwriteLocalFolder(scan.path);
  let appwriteDir = scan.path;
  if (appwriteLocalFolder !== ".") {
    try {
      appwriteDir = resolveAppwriteLocalDirectory(
        scan.path,
        appwriteLocalFolder,
      );
    } catch {
      appwriteLocalFolder = ".";
      appwriteDir = scan.path;
    }
  }
  const appwrite =
    appwriteLocalFolder === "."
      ? scan.appwrite
      : await scanAppwriteConfig(appwriteDir);
  if (appwrite.error) {
    return { ok: false, message: `${folder}: ${appwrite.error}` };
  }
  return {
    ok: true,
    entry: {
      name: scan.name,
      path: scan.path,
      projectId: appwrite.projectId,
      endpoint: appwrite.endpoint,
      organizationId: appwrite.organizationId,
      appwriteLocalFolder,
      linkedAppwrite: isLinkedAppwrite(appwrite),
      linkedGit: scan.git.found,
    },
  };
}
