import { spawn } from 'child_process';
import { promisify } from 'util';
import { SSHConfigManager } from './sshConfigManager';
import { GitProfile } from './types';

export class SSHAgent {
    private sshConfigManager: SSHConfigManager;

    constructor(sshConfigManager: SSHConfigManager) {
        this.sshConfigManager = sshConfigManager;
    }

    /**
     * Add SSH key to ssh-agent
     */
    public async addKeyToAgent(keyPath: string): Promise<{ success: boolean; message: string }> {
        return new Promise((resolve) => {
            const child = spawn('ssh-add', [keyPath]);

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
                    resolve({
                        success: true,
                        message: `Successfully added SSH key: ${keyPath}`
                    });
                } else {
                    resolve({
                        success: false,
                        message: `Failed to add SSH key: ${error || `Exit code ${code}`}`
                    });
                }
            });

            child.on('error', (err) => {
                resolve({
                    success: false,
                    message: `Error adding SSH key: ${err.message}`
                });
            });
        });
    }

    /**
     * Remove SSH key from ssh-agent
     */
    public async removeKeyFromAgent(keyPath: string): Promise<{ success: boolean; message: string }> {
        return new Promise((resolve) => {
            const child = spawn('ssh-add', ['-d', keyPath]);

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
                    resolve({
                        success: true,
                        message: `Successfully removed SSH key: ${keyPath}`
                    });
                } else {
                    resolve({
                        success: false,
                        message: `Failed to remove SSH key: ${error || `Exit code ${code}`}`
                    });
                }
            });

            child.on('error', (err) => {
                resolve({
                    success: false,
                    message: `Error removing SSH key: ${err.message}`
                });
            });
        });
    }

    /**
     * List SSH keys in ssh-agent
     */
    public async listKeysInAgent(): Promise<{ success: boolean; keys: string[]; message: string }> {
        return new Promise((resolve) => {
            const child = spawn('ssh-add', ['-l']);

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
                    // Parse the output to extract key paths
                    const keys = output
                        .split('\n')
                        .filter(line => line.trim() !== '')
                        .map(line => {
                            // Extract the key path from lines like: "2048 SHA256:..." /path/to/key (RSA)"
                            const match = line.match(/.*\s(\/\S+)\s+\(/);
                            return match ? match[1] : null;
                        })
                        .filter(Boolean) as string[];

                    resolve({
                        success: true,
                        keys,
                        message: 'Successfully retrieved SSH keys from agent'
                    });
                } else {
                    resolve({
                        success: false,
                        keys: [],
                        message: `Failed to list SSH keys: ${error || `Exit code ${code}`}`
                    });
                }
            });

            child.on('error', (err) => {
                resolve({
                    success: false,
                    keys: [],
                    message: `Error listing SSH keys: ${err.message}`
                });
            });
        });
    }

    /**
     * Test SSH connection to a host
     */
    public async testSSHConnection(hostAlias: string): Promise<{ success: boolean; message: string }> {
        return new Promise((resolve) => {
            // Use the host alias which should be configured in ~/.ssh/config
            const child = spawn('ssh', ['-T', '-o', 'BatchMode=yes', `git@${hostAlias}`], {
                timeout: 10000 // 10 seconds timeout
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
                    resolve({
                        success: true,
                        message: `SSH connection successful to ${hostAlias}`
                    });
                } else if (code === 1) {
                    // Exit code 1 usually means authentication succeeded but the server
                    // refused the connection because it's a git server that doesn't allow shell access
                    if (output.toLowerCase().includes('git') || error.toLowerCase().includes('git')) {
                        resolve({
                            success: true,
                            message: `SSH connection test successful to ${hostAlias} (authenticated as git user)`
                        });
                    } else {
                        resolve({
                            success: false,
                            message: `SSH connection failed to ${hostAlias}: ${error || `Exit code ${code}`}`
                        });
                    }
                } else {
                    resolve({
                        success: false,
                        message: `SSH connection failed to ${hostAlias}: ${error || `Exit code ${code}`}`
                    });
                }
            });

            child.on('error', (err) => {
                resolve({
                    success: false,
                    message: `Error testing SSH connection to ${hostAlias}: ${err.message}`
                });
            });

            // Handle timeout
            setTimeout(() => {
                child.kill();
                resolve({
                    success: false,
                    message: `SSH connection test to ${hostAlias} timed out`
                });
            }, 10000);
        });
    }

    /**
     * Check if ssh-agent is running
     */
    public async isSSHAgentRunning(): Promise<boolean> {
        return new Promise((resolve) => {
            const child = spawn('ssh-add', ['-l']);

            child.on('close', (code) => {
                // If ssh-agent is running, ssh-add -l will return 0 or 1
                // If it's not running, it will have a different error code or error event
                resolve(code !== 2); // 2 typically means agent is not available
            });

            child.on('error', () => {
                resolve(false);
            });
        });
    }

    /**
     * Start ssh-agent if not running
     */
    public async startSSHAgent(): Promise<{ success: boolean; message: string }> {
        return new Promise((resolve) => {
            // Check if agent is already running first
            this.isSSHAgentRunning().then((isRunning) => {
                if (isRunning) {
                    resolve({
                        success: true,
                        message: 'SSH agent is already running'
                    });
                    return;
                }

                // Start ssh-agent
                const child = spawn('ssh-agent', ['-s']);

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
                        // The output should contain environment variable settings
                        // Parse SSH_AUTH_SOCK and SSH_AGENT_PID from the output
                        // This would typically be used to set environment variables for subsequent commands
                        resolve({
                            success: true,
                            message: 'SSH agent started successfully'
                        });
                    } else {
                        resolve({
                            success: false,
                            message: `Failed to start SSH agent: ${error || `Exit code ${code}`}`
                        });
                    }
                });

                child.on('error', (err) => {
                    resolve({
                        success: false,
                        message: `Error starting SSH agent: ${err.message}`
                    });
                });
            });
        });
    }

    /**
     * Add a profile's SSH key to the agent and test the connection
     */
    public async setupProfileWithAgent(profile: GitProfile): Promise<{ success: boolean; message: string }> {
        if (!profile.sshKeyPath) {
            return {
                success: false,
                message: 'Profile does not have an SSH key path'
            };
        }

        if (!profile.sshHostAlias) {
            return {
                success: false,
                message: 'Profile does not have an SSH host alias'
            };
        }

        // First, validate the SSH key
        try {
            await this.sshConfigManager.validateSSHKey(profile.sshKeyPath);
        } catch (error) {
            return {
                success: false,
                message: `SSH key validation failed: ${(error as Error).message}`
            };
        }

        // Make sure ssh-agent is running
        const agentRunning = await this.isSSHAgentRunning();
        if (!agentRunning) {
            const startResult = await this.startSSHAgent();
            if (!startResult.success) {
                return startResult;
            }
        }

        // Add the key to the agent if the profile specifies to use it
        if (profile.useSshAgent !== false) { // Default to true if not specified
            const addResult = await this.addKeyToAgent(profile.sshKeyPath);
            if (!addResult.success) {
                return addResult;
            }
        }

        // Test the SSH connection
        const testResult = await this.testSSHConnection(profile.sshHostAlias);
        
        return {
            success: testResult.success,
            message: testResult.message
        };
    }
}