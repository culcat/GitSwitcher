import * as assert from 'assert';
import { GitManager } from '../gitManager';
import { GitProfile } from '../types';

// Mock the VS Code workspace module
const mockWorkspace = {
    workspaceFolders: [
        {
            uri: {
                fsPath: '/mock/workspace/path'
            }
        }
    ]
};

suite('GitManager Tests', () => {
    let gitManager: GitManager;

    setup(() => {
        // We'll use a partial mock here since GitManager relies on actual git commands
        // In a real testing scenario, we'd want to properly mock the spawn function
        gitManager = new GitManager();
    });

    test('should convert HTTPS to SSH URL correctly', () => {
        const httpsUrl = 'https://github.com/user/repo.git';
        const sshUrl = gitManager.convertHttpsToSshUrl(httpsUrl, 'github.com');
        
        assert.strictEqual(sshUrl, 'git@github.com:user/repo.git');
    });

    test('should convert SSH to HTTPS URL correctly', () => {
        const sshUrl = 'git@github.com:user/repo.git';
        const httpsUrl = gitManager.convertSshToHttpsUrl(sshUrl);
        
        assert.strictEqual(httpsUrl, 'https://github.com/user/repo.git');
    });

    test('should handle different SSH to HTTPS conversion', () => {
        const sshUrl = 'git@gitlab.com:org/project.git';
        const httpsUrl = gitManager.convertSshToHttpsUrl(sshUrl);
        
        assert.strictEqual(httpsUrl, 'https://gitlab.com/org/project.git');
    });

    test('should handle different HTTPS to SSH conversion', () => {
        const httpsUrl = 'https://gitlab.com/org/project.git';
        const sshUrl = gitManager.convertHttpsToSshUrl(httpsUrl, 'gitlab.com');
        
        assert.strictEqual(sshUrl, 'git@gitlab.com:org/project.git');
    });
});