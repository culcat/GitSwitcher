import * as vscode from 'vscode';
import { ProfileManager } from './profileManager';
import { SSHConfigManager } from './sshConfigManager';
import { SSHAgent } from './sshAgent';
import { GitManager } from './gitManager';
import { GitProfile } from './types';

export class Commands {
    private profileManager: ProfileManager;
    private sshConfigManager: SSHConfigManager;
    private sshAgent: SSHAgent;
    private gitManager: GitManager;

    constructor(profileManager: ProfileManager) {
        this.profileManager = profileManager;
        this.sshConfigManager = new SSHConfigManager();
        this.sshAgent = new SSHAgent(this.sshConfigManager);
        this.gitManager = new GitManager();
    }

    /**
     * Command to switch profile
     */
    public async switchProfile(): Promise<void> {
        try {
            const profiles = this.profileManager.getAllProfiles();
            
            if (profiles.length === 0) {
                const result = await vscode.window.showInformationMessage(
                    'No Git profiles configured. Would you like to create one now?',
                    'Yes', 'No'
                );
                
                if (result === 'Yes') {
                    await this.addProfile();
                }
                return;
            }

            const profilePicks = profiles.map(profile => ({
                label: profile.name,
                description: profile.email,
                detail: profile.transport === 'ssh' ? `SSH: ${profile.sshHostAlias || profile.sshHostName}` : 'HTTPS',
                profile: profile
            }));

            const selected = await vscode.window.showQuickPick(profilePicks, {
                placeHolder: 'Select a Git profile to switch to'
            });

            if (!selected) {
                return;
            }

            // Apply the selected profile
            const result = await this.applyProfile(selected.profile);
            
            if (result.success) {
                vscode.window.showInformationMessage(result.message);
            } else {
                vscode.window.showErrorMessage(result.message);
            }
        } catch (error) {
            vscode.window.showErrorMessage(`Error switching profile: ${(error as Error).message}`);
        }
    }

    /**
     * Command to manage profiles
     */
    public async manageProfiles(): Promise<void> {
        try {
            const profiles = this.profileManager.getAllProfiles();
            
            if (profiles.length === 0) {
                const result = await vscode.window.showInformationMessage(
                    'No Git profiles configured. Would you like to create one?',
                    'Yes', 'No'
                );
                
                if (result === 'Yes') {
                    await this.addProfile();
                }
                return;
            }

            const profilePicks = profiles.map(profile => ({
                label: profile.name,
                description: profile.email,
                detail: profile.transport === 'ssh' ? `SSH: ${profile.sshHostAlias || profile.sshHostName}` : 'HTTPS',
                profile: profile
            }));

            const actionPicks = [
                { label: '$(plus) Add New Profile', action: 'add' },
                { label: '$(edit) Edit Profile', action: 'edit' },
                { label: '$(trash) Delete Profile', action: 'delete' },
                { label: '$(check) Set as Default', action: 'default' }
            ];

            const action = await vscode.window.showQuickPick(
                [...actionPicks],
                { placeHolder: 'Select an action' }
            );

            if (!action) {
                return;
            }

            switch (action.action) {
                case 'add':
                    await this.addProfile();
                    break;
                case 'edit':
                    await this.editProfile();
                    break;
                case 'delete':
                    await this.deleteProfile();
                    break;
                case 'default':
                    await this.setDefaultProfile();
                    break;
            }
        } catch (error) {
            vscode.window.showErrorMessage(`Error managing profiles: ${(error as Error).message}`);
        }
    }

    /**
     * Command to add a new profile
     */
    public async addProfile(): Promise<void> {
        try {
            // Get profile name
            const name = await vscode.window.showInputBox({
                prompt: 'Enter profile name',
                placeHolder: 'e.g., Work Profile'
            });
            
            if (!name) return;

            // Get email
            const email = await vscode.window.showInputBox({
                prompt: 'Enter email',
                placeHolder: 'e.g., user@company.com',
                validateInput: (value) => {
                    if (!value || !value.includes('@')) {
                        return 'Please enter a valid email';
                    }
                    return null;
                }
            });
            
            if (!email) return;

            // Choose transport
            const transport = await vscode.window.showQuickPick(
                [
                    { label: 'SSH', description: 'Secure Shell protocol' },
                    { label: 'HTTPS', description: 'HTTP Secure protocol' }
                ],
                { placeHolder: 'Select transport method' }
            );

            if (!transport) return;

            let profile: GitProfile = {
                id: `profile_${Date.now()}`,
                name,
                email,
                transport: transport.label.toLowerCase() as 'ssh' | 'https',
                useSshAgent: true // Default to true
            };

            if (transport.label === 'SSH') {
                // Scan for SSH keys
                const sshKeys = await this.scanSSHKeys();
                
                if (sshKeys.length === 0) {
                    vscode.window.showWarningMessage('No SSH keys found in ~/.ssh directory');
                    return;
                }

                const keySelection = await vscode.window.showQuickPick(
                    sshKeys.map(key => ({ label: key, description: key })),
                    { placeHolder: 'Select SSH key' }
                );

                if (!keySelection) return;

                // Get host alias
                const hostAlias = await vscode.window.showInputBox({
                    prompt: 'Enter SSH host alias (used in ~/.ssh/config)',
                    placeHolder: 'e.g., github-work',
                    validateInput: (value) => {
                        if (!value) {
                            return 'Host alias is required for SSH transport';
                        }
                        return null;
                    }
                });

                if (!hostAlias) return;

                // Get host name
                const hostName = await vscode.window.showInputBox({
                    prompt: 'Enter SSH host name',
                    placeHolder: 'e.g., github.com',
                    validateInput: (value) => {
                        if (!value) {
                            return 'Host name is required for SSH transport';
                        }
                        return null;
                    }
                });

                if (!hostName) return;

                profile = {
                    ...profile,
                    sshKeyPath: keySelection.label,
                    sshHostAlias: hostAlias,
                    sshHostName: hostName
                };
            }

            // Validate the profile
            const validation = this.profileManager.validateProfile(profile);
            if (!validation.isValid) {
                vscode.window.showErrorMessage(`Profile validation failed: ${validation.errors.join(', ')}`);
                return;
            }

            // Add the profile
            await this.profileManager.addProfile(profile);

            // If SSH, also add to SSH config
            if (profile.transport === 'ssh' && profile.sshKeyPath && profile.sshHostAlias && profile.sshHostName) {
                await this.sshConfigManager.addOrUpdateHostBlock(profile);
            }

            vscode.window.showInformationMessage(`Profile ${name} added successfully`);
        } catch (error) {
            vscode.window.showErrorMessage(`Error adding profile: ${(error as Error).message}`);
        }
    }

    /**
     * Edit an existing profile
     */
    private async editProfile(): Promise<void> {
        try {
            const profiles = this.profileManager.getAllProfiles();
            
            if (profiles.length === 0) {
                vscode.window.showInformationMessage('No profiles to edit');
                return;
            }

            const profilePicks = profiles.map(profile => ({
                label: profile.name,
                description: profile.email,
                detail: profile.transport === 'ssh' ? `SSH: ${profile.sshHostAlias || profile.sshHostName}` : 'HTTPS',
                profile: profile
            }));

            const selected = await vscode.window.showQuickPick(profilePicks, {
                placeHolder: 'Select a profile to edit'
            });

            if (!selected) {
                return;
            }

            // For now, we'll just delete and re-add the profile
            // In a real implementation, you might want more sophisticated editing
            await this.profileManager.deleteProfile(selected.profile.id);
            await this.sshConfigManager.removeHostBlock(selected.profile.sshHostAlias || selected.profile.id);
            
            // Add back with potential modifications
            await this.addProfile();
        } catch (error) {
            vscode.window.showErrorMessage(`Error editing profile: ${(error as Error).message}`);
        }
    }

    /**
     * Delete a profile
     */
    private async deleteProfile(): Promise<void> {
        try {
            const profiles = this.profileManager.getAllProfiles();
            
            if (profiles.length === 0) {
                vscode.window.showInformationMessage('No profiles to delete');
                return;
            }

            const profilePicks = profiles.map(profile => ({
                label: profile.name,
                description: profile.email,
                detail: profile.transport === 'ssh' ? `SSH: ${profile.sshHostAlias || profile.sshHostName}` : 'HTTPS',
                profile: profile
            }));

            const selected = await vscode.window.showQuickPick(profilePicks, {
                placeHolder: 'Select a profile to delete'
            });

            if (!selected) {
                return;
            }

            const result = await vscode.window.showWarningMessage(
                `Are you sure you want to delete profile "${selected.profile.name}"?`,
                { modal: true },
                'Yes', 'No'
            );

            if (result !== 'Yes') {
                return;
            }

            await this.profileManager.deleteProfile(selected.profile.id);
            
            // Remove SSH config if it was an SSH profile
            if (selected.profile.transport === 'ssh' && selected.profile.sshHostAlias) {
                await this.sshConfigManager.removeHostBlock(selected.profile.sshHostAlias);
            }

            vscode.window.showInformationMessage(`Profile ${selected.profile.name} deleted successfully`);
        } catch (error) {
            vscode.window.showErrorMessage(`Error deleting profile: ${(error as Error).message}`);
        }
    }

    /**
     * Set a profile as default
     */
    private async setDefaultProfile(): Promise<void> {
        try {
            const profiles = this.profileManager.getAllProfiles();
            
            if (profiles.length === 0) {
                vscode.window.showInformationMessage('No profiles available');
                return;
            }

            const profilePicks = profiles.map(profile => ({
                label: profile.name,
                description: profile.email,
                detail: profile.transport === 'ssh' ? `SSH: ${profile.sshHostAlias || profile.sshHostName}` : 'HTTPS',
                profile: profile
            }));

            const selected = await vscode.window.showQuickPick(profilePicks, {
                placeHolder: 'Select a profile to set as default'
            });

            if (!selected) {
                return;
            }

            await this.profileManager.setDefaultProfile(selected.profile.id);
            vscode.window.showInformationMessage(`Profile ${selected.profile.name} set as default`);
        } catch (error) {
            vscode.window.showErrorMessage(`Error setting default profile: ${(error as Error).message}`);
        }
    }

    /**
     * Apply a profile to the current repository
     */
    private async applyProfile(profile: GitProfile): Promise<{ success: boolean; message: string }> {
        try {
            // Apply git settings
            const gitResult = await this.gitManager.applyProfile(profile);
            if (!gitResult.success) {
                return gitResult;
            }

            // If SSH profile, handle SSH agent and connection test
            if (profile.transport === 'ssh' && profile.sshKeyPath) {
                const sshResult = await this.sshAgent.setupProfileWithAgent(profile);
                if (!sshResult.success) {
                    return sshResult;
                }
            }

            return {
                success: true,
                message: `Profile ${profile.name} applied successfully`
            };
        } catch (error) {
            return {
                success: false,
                message: `Error applying profile: ${(error as Error).message}`
            };
        }
    }

    /**
     * Scan for SSH keys in ~/.ssh directory
     */
    private async scanSSHKeys(): Promise<string[]> {
        const fs = await import('fs');
        const path = await import('path');
        const os = await import('os');

        const homeDir = os.homedir();
        const sshDir = path.join(homeDir, '.ssh');
        const keyFiles: string[] = [];

        try {
            const files = await fs.promises.readdir(sshDir);
            
            // Look for private keys (don't include public keys which end in .pub)
            const privateKeyFiles = files.filter(file => 
                (file.startsWith('id_') || file.startsWith('key_')) && 
                !file.endsWith('.pub') &&
                !file.endsWith('.ppk') // Skip PuTTY keys
            );

            for (const file of privateKeyFiles) {
                keyFiles.push(path.join(sshDir, file));
            }
        } catch (error) {
            // If .ssh directory doesn't exist, return empty array
            console.warn(`Could not scan SSH directory: ${(error as Error).message}`);
        }

        return keyFiles;
    }

    /**
     * Update the status bar with current profile information
     */
    public async updateStatusBar(statusBarItem: vscode.StatusBarEntry): Promise<void> {
        try {
            // Get current git info
            const userName = await this.gitManager.getGitUserName();
            const userEmail = await this.gitManager.getGitUserEmail();
            
            let statusText = `$(git-branch) Git: ${userName || 'Unknown'}`;
            
            // Try to get the current profile that matches these settings
            const profiles = this.profileManager.getAllProfiles();
            const matchingProfile = profiles.find(profile => 
                profile.name === userName && profile.email === userEmail
            );
            
            if (matchingProfile) {
                statusText = `$(git-branch) ${matchingProfile.name}`;
                
                // Add transport indicator
                if (matchingProfile.transport === 'ssh') {
                    statusText += ` $(lock) SSH`;
                } else {
                    statusText += ` $(globe) HTTPS`;
                }
            } else {
                statusText = `$(git-branch) ${userName || 'No Profile'}`;
            }

            statusBarItem.text = statusText;
            statusBarItem.tooltip = `Current Git Profile: ${userName || 'Unknown'} <${userEmail || 'No Email'}>`;
            statusBarItem.command = 'gitswitcher.switchProfile';
            
            statusBarItem.show();
        } catch (error) {
            statusBarItem.text = '$(git-branch) Git: Error';
            statusBarItem.tooltip = `Error getting git status: ${(error as Error).message}`;
            statusBarItem.show();
        }
    }
}