# Git Account & SSH Switcher

A VS Code extension that allows you to manage multiple Git profiles and SSH keys, and quickly switch between them for different projects.

## Features

- **Manage Git profiles**: Store multiple Git configurations (name, email, SSH keys)
- **Switch profiles**: Quickly switch between different Git accounts per repository
- **SSH key management**: Handle SSH key configuration and integration with ssh-agent
- **Remote URL switching**: Automatically convert between SSH and HTTPS URLs
- **SSH Config management**: Automatically update ~/.ssh/config with host aliases
- **Status bar indicator**: See your current Git profile in the status bar

## Requirements

- Git must be installed and available in your PATH
- For SSH features, ssh-agent and ssh-add must be available
- Node.js for extension development

## Installation

1. Install the extension from the VS Code marketplace
2. Or build from source:
   - Clone the repository
   - Run `npm install`
   - Run `npm run compile`
   - Use VS Code's "Install from VSIX" option

## Usage

### Switching Git Profiles

1. Use the command `Git Switcher: Switch Git Profile` or click on the status bar indicator
2. Select the profile you want to switch to
3. The extension will update your Git configuration with the selected profile's details

### Managing Profiles

1. Use the command `Git Switcher: Manage Git Profiles`
2. Choose to add, edit, or delete profiles
3. For SSH profiles, specify the SSH key path, host alias, and host name

### Adding a New Profile

1. Use the command `Git Switcher: Add New Git Profile`
2. Follow the prompts to enter your profile information:
   - Profile name
   - Email address
   - Transport method (SSH or HTTPS)
   - For SSH profiles: key path, host alias, and host name

## Configuration

Profiles are stored in VS Code's global state and persist between sessions.

## Key Features Explained

### SSH Configuration Management
When you add an SSH profile, the extension automatically:
- Adds a Host block to your ~/.ssh/config file
- Validates that the SSH key exists and has proper permissions
- Optionally adds the key to ssh-agent

### Transport Switching
The extension can automatically:
- Convert remote URLs from HTTPS to SSH (and vice versa) when switching profiles
- Update your origin remote to match your selected profile

### Status Bar Integration
The status bar shows:
- Current Git profile name
- Transport method (SSH or HTTPS icon)
- Allows quick switching when clicked

## Troubleshooting

### SSH Connection Issues
- Make sure your SSH keys have proper permissions (600)
- Verify that your SSH key is loaded in ssh-agent
- Check that your ~/.ssh/config has the correct Host entries

### Remote URL Issues
- If the extension fails to update remote URLs, you may need to manually update them
- Make sure you have the necessary permissions for the repository

## Security Notes

- SSH private keys are never stored by this extension
- Only references to existing SSH keys are stored
- All Git profile information is stored in VS Code's secure global state

## Contributing

1. Fork the repository
2. Create a feature branch
3. Make your changes
4. Add tests if applicable
5. Submit a pull request

## License

MIT