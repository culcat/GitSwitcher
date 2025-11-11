import { spawn } from 'child_process';
import * as path from 'path';
import { workspace } from 'vscode';
import { GitProfile } from './types';

export class GitManager {
    private workspacePath: string | undefined;

    constructor() {
        // Get the current workspace path
        if (workspace.workspaceFolders && workspace.workspaceFolders.length > 0) {
            this.workspacePath = workspace.workspaceFolders[0].uri.fsPath;
        }
    }

    /**
     * Get the current git configuration value
     */
    public async getGitConfig(key: string): Promise<string | null> {
        if (!this.workspacePath) {
            throw new Error('No workspace path available');
        }

        return new Promise((resolve, reject) => {
            const child = spawn('git', ['config', key], { 
                cwd: this.workspacePath 
            });

            let output = '';
            let error = '';

            child.stdout.on('data', (data) => {
                output += data.toString();
            });

            child.stderr.on('data', (data) => {
                error += data.toString();
            });

            child.on('close', (code) => {
                if (code === 0) {
                    resolve(output.trim());
                } else {
                    if (error.includes('No such key')) {
                        resolve(null); // Key doesn't exist
                    } else {
                        reject(new Error(`Git config get failed: ${error}`));
                    }
                }
            });
        });
    }

    /**
     * Set a git configuration value
     */
    public async setGitConfig(key: string, value: string): Promise<void> {
        if (!this.workspacePath) {
            throw new Error('No workspace path available');
        }

        return new Promise((resolve, reject) => {
            const child = spawn('git', ['config', '--local', key, value], { 
                cwd: this.workspacePath 
            });

            let error = '';

            child.stderr.on('data', (data) => {
                error += data.toString();
            });

            child.on('close', (code) => {
                if (code === 0) {
                    resolve();
                } else {
                    reject(new Error(`Git config set failed: ${error}`));
                }
            });
        });
    }

    /**
     * Remove a git configuration value
     */
    public async unsetGitConfig(key: string): Promise<void> {
        if (!this.workspacePath) {
            throw new Error('No workspace path available');
        }

        return new Promise((resolve, reject) => {
            const child = spawn('git', ['config', '--unset', key], { 
                cwd: this.workspacePath 
            });

            let error = '';

            child.stderr.on('data', (data) => {
                error += data.toString();
            });

            child.on('close', (code) => {
                if (code === 0) {
                    resolve();
                } else {
                    reject(new Error(`Git config unset failed: ${error}`));
                }
            });
        });
    }

    /**
     * Get the current remote URL for origin
     */
    public async getRemoteUrl(remoteName: string = 'origin'): Promise<string | null> {
        if (!this.workspacePath) {
            throw new Error('No workspace path available');
        }

        return new Promise((resolve, reject) => {
            const child = spawn('git', ['remote', 'get-url', remoteName], { 
                cwd: this.workspacePath 
            });

            let output = '';
            let error = '';

            child.stdout.on('data', (data) => {
                output += data.toString();
            });

            child.stderr.on('data', (data) => {
                error += data.toString();
            });

            child.on('close', (code) => {
                if (code === 0) {
                    resolve(output.trim());
                } else {
                    if (error.includes('No such remote')) {
                        resolve(null); // Remote doesn't exist
                    } else {
                        reject(new Error(`Get remote URL failed: ${error}`));
                    }
                }
            });
        });
    }

    /**
     * Set the remote URL for origin
     */
    public async setRemoteUrl(url: string, remoteName: string = 'origin'): Promise<void> {
        if (!this.workspacePath) {
            throw new Error('No workspace path available');
        }

        // Check if remote exists
        const currentUrl = await this.getRemoteUrl(remoteName);
        
        return new Promise((resolve, reject) => {
            let args: string[];
            
            if (currentUrl === null) {
                // Remote doesn't exist, add it
                args = ['remote', 'add', remoteName, url];
            } else {
                // Remote exists, set new URL
                args = ['remote', 'set-url', remoteName, url];
            }

            const child = spawn('git', args, { 
                cwd: this.workspacePath 
            });

            let error = '';

            child.stderr.on('data', (data) => {
                error += data.toString();
            });

            child.on('close', (code) => {
                if (code === 0) {
                    resolve();
                } else {
                    reject(new Error(`Set remote URL failed: ${error}`));
                }
            });
        });
    }

    /**
     * Convert HTTPS URL to SSH URL
     */
    public convertHttpsToSshUrl(httpsUrl: string, hostAlias: string): string {
        // Handle common Git hosting services
        const patterns = [
            // GitHub: https://github.com/username/repo.git -> git@github.com:username/repo.git
            /^https:\/\/([^\/]+)\/(.+)$/,
            // Alternative form: https://gitlab.com/username/repo.git
            /^https:\/\/([^\/]+)\/(.+)$/
        ];

        for (const pattern of patterns) {
            const match = httpsUrl.match(pattern);
            if (match) {
                const host = match[1];
                const path = match[2];
                // Use the hostAlias for SSH if provided, otherwise use the original host
                const sshHost = hostAlias || host;
                return `git@${sshHost}:${path}`;
            }
        }

        // If no pattern matches, try a more general approach
        if (httpsUrl.startsWith('https://')) {
            const stripped = httpsUrl.substring(8); // Remove 'https://'
            return `git@${hostAlias || 'example.com'}:${stripped}`;
        }

        return httpsUrl; // Return original if no conversion possible
    }

    /**
     * Convert SSH URL to HTTPS URL
     */
    public convertSshToHttpsUrl(sshUrl: string): string {
        const match = sshUrl.match(/^git@([^:]+):(.+)$/);
        if (match) {
            const host = match[1];
            const path = match[2];
            return `https://${host}/${path}`;
        }
        
        return sshUrl; // Return original if no conversion possible
    }

    /**
     * Apply a profile's git settings to the current repository
     */
    public async applyProfile(profile: GitProfile): Promise<{ success: boolean; message: string }> {
        if (!this.workspacePath) {
            return {
                success: false,
                message: 'No workspace path available'
            };
        }

        try {
            // Set git user name and email
            await this.setGitConfig('user.name', profile.name);
            await this.setGitConfig('user.email', profile.email);

            // Handle remote URL based on transport type
            if (profile.transport === 'ssh' && profile.sshHostAlias) {
                // Convert current HTTPS URL to SSH URL if needed
                const currentUrl = await this.getRemoteUrl('origin');
                if (currentUrl) {
                    let newUrl: string;
                    
                    if (currentUrl.startsWith('https://')) {
                        // Convert HTTPS to SSH using the profile's host alias
                        newUrl = this.convertHttpsToSshUrl(currentUrl, profile.sshHostAlias);
                    } else {
                        // If already SSH but with a different host, update it
                        newUrl = this.convertHttpsToSshUrl(currentUrl, profile.sshHostAlias);
                    }
                    
                    await this.setRemoteUrl(newUrl, 'origin');
                }
            } else if (profile.transport === 'https') {
                // Convert current SSH URL to HTTPS URL if needed
                const currentUrl = await this.getRemoteUrl('origin');
                if (currentUrl) {
                    let newUrl: string;
                    
                    if (currentUrl.startsWith('git@')) {
                        // Convert SSH to HTTPS
                        newUrl = this.convertSshToHttpsUrl(currentUrl);
                    } else {
                        // Already HTTPS, no conversion needed
                        newUrl = currentUrl;
                    }
                    
                    await this.setRemoteUrl(newUrl, 'origin');
                }
            }

            return {
                success: true,
                message: `Profile ${profile.name} applied successfully`
            };
        } catch (error) {
            return {
                success: false,
                message: `Failed to apply profile: ${(error as Error).message}`
            };
        }
    }

    /**
     * Get the current git user name
     */
    public async getGitUserName(): Promise<string | null> {
        return await this.getGitConfig('user.name');
    }

    /**
     * Get the current git user email
     */
    public async getGitUserEmail(): Promise<string | null> {
        return await this.getGitConfig('user.email');
    }

    /**
     * Check if the current directory is a git repository
     */
    public async isGitRepository(): Promise<boolean> {
        if (!this.workspacePath) {
            return false;
        }

        return new Promise((resolve) => {
            const child = spawn('git', ['rev-parse', '--is-inside-work-tree'], { 
                cwd: this.workspacePath 
            });

            child.on('close', (code) => {
                resolve(code === 0);
            });
        });
    }

    /**
     * Get the current repository name
     */
    public async getRepositoryName(): Promise<string | null> {
        if (!this.workspacePath) {
            return null;
        }

        return new Promise((resolve, reject) => {
            const child = spawn('git', ['rev-parse', '--show-toplevel'], { 
                cwd: this.workspacePath 
            });

            let output = '';
            let error = '';

            child.stdout.on('data', (data) => {
                output += data.toString();
            });

            child.stderr.on('data', (data) => {
                error += data.toString();
            });

            child.on('close', (code) => {
                if (code === 0) {
                    const repoPath = output.trim();
                    const repoName = path.basename(repoPath);
                    resolve(repoName);
                } else {
                    reject(new Error(`Get repository name failed: ${error}`));
                }
            });
        });
    }
}