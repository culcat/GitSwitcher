import * as assert from 'assert';
import { ProfileManager } from '../profileManager';
import { GitProfile } from '../types';

// Mock VS Code Extension Context for testing
const createMockContext = () => {
    const storage: { [key: string]: any } = {};
    return {
        globalState: {
            get: (key: string, defaultValue?: any) => storage[key] || defaultValue || [],
            update: (key: string, value: any) => {
                storage[key] = value;
                return Promise.resolve();
            }
        },
        subscriptions: []
    };
};

suite('ProfileManager Tests', () => {
    let profileManager: ProfileManager;

    setup(() => {
        profileManager = new ProfileManager(createMockContext() as any);
    });

    test('should create a new profile', async () => {
        const profile: GitProfile = {
            id: 'test-profile',
            name: 'Test User',
            email: 'test@example.com',
            transport: 'https'
        };

        await profileManager.addProfile(profile);
        const profiles = profileManager.getAllProfiles();
        
        assert.strictEqual(profiles.length, 1);
        assert.strictEqual(profiles[0].id, 'test-profile');
    });

    test('should get a profile by ID', async () => {
        const profile: GitProfile = {
            id: 'test-profile-2',
            name: 'Test User 2',
            email: 'test2@example.com',
            transport: 'ssh',
            sshKeyPath: '~/.ssh/id_rsa',
            sshHostAlias: 'github-enterprise',
            sshHostName: 'github.company.com'
        };

        await profileManager.addProfile(profile);
        const retrievedProfile = profileManager.getProfileById('test-profile-2');
        
        assert.strictEqual(retrievedProfile?.name, 'Test User 2');
        assert.strictEqual(retrievedProfile?.email, 'test2@example.com');
    });

    test('should update an existing profile', async () => {
        const profile: GitProfile = {
            id: 'update-test',
            name: 'Original Name',
            email: 'original@example.com',
            transport: 'https'
        };

        await profileManager.addProfile(profile);
        
        const updatedProfile: GitProfile = {
            ...profile,
            name: 'Updated Name',
            email: 'updated@example.com'
        };
        
        await profileManager.updateProfile(updatedProfile);
        const retrievedProfile = profileManager.getProfileById('update-test');
        
        assert.strictEqual(retrievedProfile?.name, 'Updated Name');
        assert.strictEqual(retrievedProfile?.email, 'updated@example.com');
    });

    test('should delete a profile', async () => {
        const profile: GitProfile = {
            id: 'delete-test',
            name: 'Delete Test',
            email: 'delete@example.com',
            transport: 'https'
        };

        await profileManager.addProfile(profile);
        let profiles = profileManager.getAllProfiles();
        assert.strictEqual(profiles.length, 1);
        
        await profileManager.deleteProfile('delete-test');
        profiles = profileManager.getAllProfiles();
        assert.strictEqual(profiles.length, 0);
    });

    test('should validate a valid profile', () => {
        const profile: GitProfile = {
            id: 'valid-test',
            name: 'Valid User',
            email: 'valid@example.com',
            transport: 'https'
        };

        const validation = profileManager.validateProfile(profile);
        assert.strictEqual(validation.isValid, true);
        assert.strictEqual(validation.errors.length, 0);
    });

    test('should validate an invalid profile with missing fields', () => {
        const profile: GitProfile = {
            id: '', // Invalid: empty ID
            name: '', // Invalid: empty name
            email: 'invalid-email', // Invalid: invalid email format
            transport: 'ftp' as any // Invalid: not ssh or https
        };

        const validation = profileManager.validateProfile(profile);
        assert.strictEqual(validation.isValid, false);
        assert.strictEqual(validation.errors.length, 4); // All fields are invalid
    });

    test('should find profiles by email', async () => {
        const profile1: GitProfile = {
            id: 'find-1',
            name: 'Find Test 1',
            email: 'find@example.com',
            transport: 'https'
        };
        
        const profile2: GitProfile = {
            id: 'find-2',
            name: 'Find Test 2',
            email: 'find@example.com', // Same email as profile1
            transport: 'ssh',
            sshKeyPath: '~/.ssh/id_rsa',
            sshHostAlias: 'github',
            sshHostName: 'github.com'
        };

        await profileManager.addProfile(profile1);
        await profileManager.addProfile(profile2);
        
        const foundProfiles = profileManager.findProfilesByEmail('find@example.com');
        assert.strictEqual(foundProfiles.length, 2);
    });

    test('should set and get default profile', async () => {
        const profile: GitProfile = {
            id: 'default-test',
            name: 'Default User',
            email: 'default@example.com',
            transport: 'https',
            isDefault: false
        };

        await profileManager.addProfile(profile);
        await profileManager.setDefaultProfile('default-test');
        
        const defaultProfile = profileManager.getDefaultProfile();
        assert.strictEqual(defaultProfile?.id, 'default-test');
        assert.strictEqual(defaultProfile?.isDefault, true);
    });
});