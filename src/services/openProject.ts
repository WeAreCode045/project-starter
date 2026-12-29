import * as vscode from "vscode";
import { windowStatus } from "./windowRegistry.js";

type OpenTarget = "this" | "new";

interface OpenPick extends vscode.QuickPickItem {
  target: OpenTarget;
}

async function openFolder(
  projectPath: string,
  options: { forceNewWindow?: boolean; forceReuseWindow?: boolean },
): Promise<void> {
  await vscode.commands.executeCommand(
    "vscode.openFolder",
    vscode.Uri.file(projectPath),
    options,
  );
}

/** Opens a listed project, focusing an existing window or asking where to open. */
export async function openProjectWorkspace(projectPath: string): Promise<void> {
  const status = windowStatus(projectPath);

  if (status === "this") {
    return;
  }

  if (status === "other") {
    await openFolder(projectPath, {});
    return;
  }

  const pick = await vscode.window.showQuickPick<OpenPick>(
    [
      {
        label: "This window",
        description: "Open the project in the current editor window",
        target: "this",
      },
      {
        label: "New window",
        description: "Open the project in a separate editor window",
        target: "new",
      },
    ],
    {
      title: "Open project",
      placeHolder: "Where should the project open?",
    },
  );
  if (!pick) {
    return;
  }
  await openFolder(projectPath, {
    forceNewWindow: pick.target === "new",
    forceReuseWindow: pick.target === "this",
  });
}
