# Kitaab: Local Password Manager

A secure, local-first password manager built as a browser extension. All encryption happens locally in your browser, ensuring your passwords are never sent to external servers.

## 🔐 Features

### Core Security
- **Local Encryption**: All data encrypted with AES-256-GCM
- **PBKDF2 Key Derivation**: Secure key generation from master password
- **IndexedDB Storage**: Encrypted data stored locally in browser
- **Auto-lock**: Automatic vault locking after inactivity
- **No Cloud Sync**: Your data stays on your device

### Password Management
- **Secure Storage**: Encrypted storage of usernames and passwords
- **Password Generator**: Advanced generator with customizable options
- **Password Strength**: Real-time strength indicators
- **Search & Filter**: Quick search through saved entries
- **Import/Export**: Support for major password managers

### Browser Integration
- **Auto-fill**: Smart form detection and credential filling
- **Auto-save**: Automatically detect and offer to save credentials as you type
- **Multiple Accounts**: Support for multiple accounts per site
- **Visual Indicators**: Clear UI for password strength and status
- **Cross-site**: Works on any website

### Import Support
- Bitwarden
- 1Password
- LastPass
- Chrome
- Firefox
- Kitaab (export/import)

## 🚀 Installation

1. Clone this repository
2. Open Chrome/Edge and go to `chrome://extensions/`
3. Enable "Developer mode"
4. Click "Load unpacked" and select the project folder
5. The extension will appear in your browser toolbar

## 📖 Usage

### First Time Setup
1. Click the Kitaab extension icon
2. Enter a strong master password (this is never stored)
3. Your vault is now ready to use

### Adding Passwords
1. Click the "+ Add" button in the popup
2. Enter the website URL, username, and password
3. Use the password generator for secure passwords
4. Click "Save"

### Auto-fill
1. Navigate to any login page
2. Look for the "🔐 Fill from Kitaab" button next to password fields
3. Click to automatically fill your credentials

### Auto-save
1. Type your username and password on any login form
2. Wait 2 seconds or submit the form
3. A prompt will appear asking if you want to save the credentials
4. Click "Save" to add them to your vault

### Password Generator
- Accessible in both the popup and add/edit dialogs
- Customizable length (8-64 characters)
- Character set options (uppercase, lowercase, digits, symbols)
- Advanced options (exclude similar/ambiguous characters)
- Real-time strength indicator

### Import from Other Managers
1. Go to the extension options page
2. Select your password manager format
3. Upload the export file
4. Review and confirm the import

## 🔧 Settings

Access settings by right-clicking the extension icon and selecting "Options":

- **Auto-lock**: Set idle timeout (1-120 minutes)
- **Auto-save**: Enable/disable automatic credential saving prompts
- **Import/Export**: Manage password data
- **Security**: View security information

## 🛡️ Security Features

- **Local-only**: No data leaves your device
- **Strong Encryption**: AES-256-GCM with PBKDF2 key derivation
- **Auto-lock**: Automatic security after inactivity
- **No Master Password Storage**: Your master password is never stored
- **Secure Random**: Uses `crypto.getRandomValues()` for all random generation

## 🔍 Password Strength

The extension provides real-time password strength analysis:
- **Very Weak**: Basic passwords
- **Weak**: Short or simple passwords
- **Fair**: Moderate complexity
- **Good**: Strong passwords
- **Strong**: Very strong passwords
- **Very Strong**: Maximum security

## 📱 Browser Support

- Chrome (Manifest V3)
- Edge (Chromium-based)
- Other Chromium-based browsers

## 🔒 Privacy

- **No Tracking**: No analytics or tracking
- **No Cloud**: All data stored locally
- **Open Source**: Fully auditable code
- **No Telemetry**: No data collection

## 🛠️ Development

### Project Structure
```
src/
├── background.js      # Service worker
├── content.js         # Content script for auto-fill
├── crypto.js          # Encryption utilities
├── db.js             # IndexedDB operations
├── popup/            # Extension popup UI
├── options/          # Settings page
└── icons/            # Extension icons
```

### Building
No build process required - the extension runs directly from source.

### Contributing
1. Fork the repository
2. Create a feature branch
3. Make your changes
4. Test thoroughly
5. Submit a pull request

## 📄 License

This project is open source. See the license file for details.

## ⚠️ Disclaimer

This software is provided as-is. Always backup your data and use strong, unique master passwords. The developers are not responsible for any data loss or security issues.

## 🆘 Support

For issues, feature requests, or questions:
1. Check the existing issues
2. Create a new issue with detailed information
3. Include browser version and extension version

---

**Remember**: Your master password is the key to your vault. Choose a strong, unique password and never share it with anyone.
