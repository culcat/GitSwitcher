import * as vscode from 'vscode';
import { GitProfile } from './types';

export class ProfileManager {
    private context: vscode.ExtensionContext;

    constructor(context: vscode.ExtensionContext) {
        this.context = context;
    }

    /**
     * Get all stored profiles
     */
    public getAllProfiles(): GitProfile[] {
        const profiles = this.context.globalState.get<GitProfile[]>('gitswitcher.profiles', []);
        return profiles || [];
    }

    /**
     * Get a profile by ID
     */
    public getProfileById(id: string): GitProfile | undefined {
        const profiles = this.getAllProfiles();
        return profiles.find(profile => profile.id === id);
    }

    /**
     * Add a new profile
     */
    public async addProfile(profile: GitProfile): Promise<void> {
        const profiles = this.getAllProfiles();
        // Check if profile with same ID already exists
        if (profiles.some(p => p.id === profile.id)) {
            throw new Error(`Profile with ID ${profile.id} already exists`);
        }
        profiles.push(profile);
        await this.context.globalState.update('gitswitcher.profiles', profiles);
    }

    /**
     * Update an existing profile
     */
    public async updateProfile(profile: GitProfile): Promise<void> {
        const profiles = this.getAllProfiles();
        const index = profiles.findIndex(p => p.id === profile.id);
        
        if (index === -1) {
            throw new Error(`Profile with ID ${profile.id} does not exist`);
        }
        
        profiles[index] = profile;
        await this.context.globalState.update('gitswitcher.profiles', profiles);
    }

    /**
     * Delete a profile by ID
     */
    public async deleteProfile(id: string): Promise<void> {
        const profiles = this.getAllProfiles();
        const filteredProfiles = profiles.filter(profile => profile.id !== id);
        
        if (filteredProfiles.length === profiles.length) {
            throw new Error(`Profile with ID ${id} does not exist`);
        }
        
        await this.context.globalState.update('gitswitcher.profiles', filteredProfiles);
    }

    /**
     * Find profiles by alias
     */
    public findProfilesByAlias(alias: string): GitProfile[] {
        const profiles = this.getAllProfiles();
        return profiles.filter(profile => profile.sshHostAlias === alias);
    }

    /**
     * Find profiles by email
     */
    public findProfilesByEmail(email: string): GitProfile[] {
        const profiles = this.getAllProfiles();
        return profiles.filter(profile => profile.email === email);
    }

    /**
     * Find profiles by host
     */
    public findProfilesByHost(host: string): GitProfile[] {
        const profiles = this.getAllProfiles();
        return profiles.filter(profile => profile.sshHostName === host);
    }

    /**
     * Find profiles by SSH key path
     */
    public findProfilesByKeyPath(keyPath: string): GitProfile[] {
        const profiles = this.getAllProfiles();
        return profiles.filter(profile => profile.sshKeyPath === keyPath);
    }

    /**
     * Validate a profile
     */
    public validateProfile(profile: GitProfile): { isValid: boolean; errors: string[] } {
        const errors: string[] = [];

        if (!profile.id || profile.id.trim() === '') {
            errors.push('Profile ID is required');
        }

        if (!profile.name || profile.name.trim() === '') {
            errors.push('Profile name is required');
        }

        if (!profile.email || profile.email.trim() === '') {
            errors.push('Profile email is required');
        } else if (!this.isValidEmail(profile.email)) {
            errors.push('Invalid email format');
        }

        if (!profile.transport || !['ssh', 'https'].includes(profile.transport)) {
            errors.push('Transport must be either "ssh" or "https"');
        }

        if (profile.transport === 'ssh' && (!profile.sshKeyPath || profile.sshKeyPath.trim() === '')) {
            errors.push('SSH key path is required for SSH transport');
        }

        if (profile.transport === 'ssh' && (!profile.sshHostAlias || profile.sshHostAlias.trim() === '')) {
            errors.push('SSH host alias is required for SSH transport');
        }

        if (profile.transport === 'ssh' && (!profile.sshHostName || profile.sshHostName.trim() === '')) {
            errors.push('SSH host name is required for SSH transport');
        }

        return {
            isValid: errors.length === 0,
            errors
        };
    }

    private isValidEmail(email: string): boolean {
        const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
        return emailRegex.test(email);
    }

    /**
     * Set a profile as default
     */
    public async setDefaultProfile(id: string): Promise<void> {
        const profiles = this.getAllProfiles();
        const updatedProfiles = profiles.map(profile => ({
            ...profile,
            isDefault: profile.id === id
        }));
        
        await this.context.globalState.update('gitswitcher.profiles', updatedProfiles);
    }

    /**
     * Get the default profile
     */
    public getDefaultProfile(): GitProfile | undefined {
        const profiles = this.getAllProfiles();
        return profiles.find(profile => profile.isDefault);
    }
}