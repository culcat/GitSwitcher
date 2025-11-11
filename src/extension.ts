import * as vscode from 'vscode';
import { ProfileManager } from './profileManager';
import { Commands } from './commands';

export async function activate(context: vscode.ExtensionContext) {
    console.log('GitSwitcher extension is now active!');

    const profileManager = new ProfileManager(context);
    const commands = new Commands(profileManager);

    // Register commands
    const switchProfileCommand = vscode.commands.registerCommand(
        'gitswitcher.switchProfile', 
        () => commands.switchProfile()
    );
    
    const manageProfilesCommand = vscode.commands.registerCommand(
        'gitswitcher.manageProfiles', 
        () => commands.manageProfiles()
    );
    
    const addProfileCommand = vscode.commands.registerCommand(
        'gitswitcher.addProfile', 
        () => commands.addProfile()
    );

    context.subscriptions.push(switchProfileCommand);
    context.subscriptions.push(manageProfilesCommand);
    context.subscriptions.push(addProfileCommand);

    // Initialize status bar
    const statusBarItem = vscode.window.createStatusBarItem(vscode.StatusBarAlignment.Left, 100);
    commands.updateStatusBar(statusBarItem);
    context.subscriptions.push(statusBarItem);
}

export function deactivate() {
    console.log('GitSwitcher extension is deactivated!');
}