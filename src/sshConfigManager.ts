import * as fs from 'fs/promises';
import * as path from 'path';
import { GitProfile } from './types';

export class SSHConfigManager {
    private sshConfigPath: string;

    constructor() {
        const homeDir = require('os').homedir();
        this.sshConfigPath = path.join(homeDir, '.ssh', 'config');
    }

    /**
     * Read the SSH config file
     */
    public async readSSHConfig(): Promise<string> {
        try {
            await fs.access(this.sshConfigPath);
            return await fs.readFile(this.sshConfigPath, 'utf8');
        } catch (error) {
            // If file doesn't exist, return empty string
            return '';
        }
    }

    /**
     * Write to the SSH config file with backup
     */
    public async writeSSHConfig(content: string): Promise<void> {
        // Create backup of existing config
        try {
            await fs.access(this.sshConfigPath);
            const backupPath = this.sshConfigPath + '.backup';
            await fs.copyFile(this.sshConfigPath, backupPath);
        } catch (error) {
            // If original file doesn't exist, no backup needed
        }

        // Write new content
        await fs.writeFile(this.sshConfigPath, content, 'utf8');
    }

    /**
     * Parse SSH config and find existing Host blocks
     */
    public parseSSHConfig(configContent: string): Array<{start: number, end: number, host: string}> {
        const hostBlocks: Array<{start: number, end: number, host: string}> = [];
        const lines = configContent.split('\n');
        let i = 0;

        while (i < lines.length) {
            const line = lines[i].trim();
            
            if (line.toLowerCase().startsWith('host ')) {
                const hostName = line.substring(5).trim();
                const blockStart = i;
                
                // Find the end of this host block by looking for the next top-level directive
                i++;
                while (i < lines.length) {
                    const currentLine = lines[i].trim();
                    
                    // If we find another top-level directive (not indented), this block ends
                    if (currentLine && 
                        !currentLine.startsWith(' ') && 
                        !currentLine.startsWith('\t') && 
                        currentLine.toLowerCase().startsWith('host ')) {
                        break;
                    }
                    i++;
                }
                
                hostBlocks.push({
                    start: blockStart,
                    end: i,
                    host: hostName
                });
                
                continue; // Don't increment i again
            }
            
            i++;
        }

        return hostBlocks;
    }

    /**
     * Generate a Host block for a GitProfile
     */
    private generateHostBlock(profile: GitProfile): string {
        if (!profile.sshHostAlias || !profile.sshHostName || !profile.sshKeyPath) {
            throw new Error('Profile must have sshHostAlias, sshHostName, and sshKeyPath to generate Host block');
        }

        return `Host ${profile.sshHostAlias}
    HostName ${profile.sshHostName}
    User git
    IdentityFile ${profile.sshKeyPath}
    IdentitiesOnly yes
`;
    }

    /**
     * Add or update a Host block for a profile
     */
    public async addOrUpdateHostBlock(profile: GitProfile): Promise<void> {
        if (!profile.sshHostAlias || !profile.sshHostName || !profile.sshKeyPath) {
            throw new Error('Profile must have sshHostAlias, sshHostName, and sshKeyPath to add Host block');
        }

        // Validate that the SSH key exists and has proper permissions
        await this.validateSSHKey(profile.sshKeyPath);

        let configContent = await this.readSSHConfig();
        const hostBlocks = this.parseSSHConfig(configContent);
        const lines = configContent.split('\n');
        const newHostBlock = this.generateHostBlock(profile);

        // Check if host already exists
        const existingBlockIndex = hostBlocks.findIndex(block => block.host === profile.sshHostAlias);

        if (existingBlockIndex !== -1) {
            // Update existing block
            const block = hostBlocks[existingBlockIndex];
            
            // Replace the existing block with the new one
            const newLines = [
                ...lines.slice(0, block.start),
                ...newHostBlock.split('\n'),
                ...lines.slice(block.end)
            ];
            
            configContent = newLines.join('\n');
        } else {
            // Add new block to the end
            if (configContent && !configContent.endsWith('\n')) {
                configContent += '\n';
            }
            configContent += newHostBlock;
        }

        await this.writeSSHConfig(configContent);
    }

    /**
     * Remove a Host block for a profile
     */
    public async removeHostBlock(hostAlias: string): Promise<void> {
        let configContent = await this.readSSHConfig();
        const hostBlocks = this.parseSSHConfig(configContent);
        const lines = configContent.split('\n');

        const blockToRemove = hostBlocks.find(block => block.host === hostAlias);
        
        if (!blockToRemove) {
            return; // Host block doesn't exist, nothing to remove
        }

        // Remove the block
        const newLines = [
            ...lines.slice(0, blockToRemove.start),
            ...lines.slice(blockToRemove.end)
        ];
        
        configContent = newLines.join('\n');
        await this.writeSSHConfig(configContent);
    }

    /**
     * Validate SSH key exists and has proper permissions
     */
    public async validateSSHKey(keyPath: string): Promise<void> {
        try {
            // Check if the file exists
            await fs.access(keyPath);
        } catch (error) {
            throw new Error(`SSH key does not exist at path: ${keyPath}`);
        }

        try {
            // Check file permissions (should be 600 for private keys)
            const stats = await fs.stat(keyPath);
            const mode = stats.mode;
            
            // Check if permissions are too permissive (not 600 or 644)
            // Note: We allow 644 for public keys, but 600 is recommended for private keys
            const permissions = mode & 0o777;
            if (permissions !== 0o600) {
                console.warn(`SSH key permissions for ${keyPath} are ${permissions.toString(8)}, recommended is 600`);
            }
        } catch (error) {
            throw new Error(`Could not check permissions for SSH key at path: ${keyPath}`);
        }
    }

    /**
     * Get all host aliases from the SSH config
     */
    public async getAllHostAliases(): Promise<string[]> {
        const configContent = await this.readSSHConfig();
        const hostBlocks = this.parseSSHConfig(configContent);
        return hostBlocks.map(block => block.host);
    }

    /**
     * Check if a host alias exists in the config
     */
    public async hostAliasExists(hostAlias: string): Promise<boolean> {
        const allAliases = await this.getAllHostAliases();
        return allAliases.includes(hostAlias);
    }
}