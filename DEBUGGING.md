# Kitaab Debugging Guide

## Issue: "Fill from Kitaab" shows "locked or unavailable" but vault is unlocked

### Quick Fix Steps

1. **Reload the Extension**
   - Go to `chrome://extensions/`
   - Find "Kitaab: Local Password Manager"
   - Click the refresh/reload button
   - Try the autofill again

2. **Check Console Logs**
   - Open Developer Tools (F12)
   - Go to Console tab
   - Look for messages starting with "Kitaab:"
   - Check for any error messages

3. **Test with Debug Page**
   - Open `test.html` in your browser
   - Click "Test Kitaab Connection"
   - Check the debug output

### Common Issues and Solutions

#### Issue 1: Extension Not Responding
**Symptoms:** No response from extension, console shows "No response from Kitaab extension"

**Solution:**
- Reload the extension
- Check if extension is enabled in `chrome://extensions/`
- Make sure you're on a supported page (not chrome:// pages)

#### Issue 2: Vault Appears Locked
**Symptoms:** Console shows "Kitaab error: LOCKED" or "Vault is locked"

**Solution:**
- Open the extension popup
- Unlock the vault with your master password
- Try autofill again

#### Issue 3: No Entries Found
**Symptoms:** "No saved credentials for this site"

**Solution:**
- Make sure you have entries saved for the current domain
- Check the URL format in your saved entries
- Try adding a test entry with the exact current URL

#### Issue 4: Content Script Not Loading
**Symptoms:** No "Fill from Kitaab" button appears

**Solution:**
- Refresh the page
- Check if content script is blocked by the site
- Try on a different website
- Check browser console for content script errors

### Debug Information

#### Console Messages to Look For

**Good Messages:**
```
Kitaab: Sending LOOKUP_FOR_TAB message for URL: https://example.com
Kitaab: LOOKUP_FOR_TAB request for URL: https://example.com
Kitaab: Current state - unlocked: true hasKey: true
Kitaab: Looking up entries for origin: https://example.com
Kitaab: Found entries: 1
Kitaab: Received response: {ok: true, entries: [...]}
```

**Error Messages:**
```
Kitaab: Error response: LOCKED
Kitaab: No response from Kitaab extension
Kitaab: Could not restore session state: [error]
```

#### Testing Steps

1. **Basic Extension Test**
   - Open extension popup
   - Unlock with master password
   - Add a test entry for `https://example.com`

2. **Content Script Test**
   - Go to `https://example.com`
   - Look for "🔐 Fill from Kitaab" button
   - Click it and check console

3. **Message Passing Test**
   - Use the `test.html` page
   - Click "Test Kitaab Connection"
   - Check debug output

### File Structure Check

Make sure these files exist and are correct:
- `src/background.js` - Service worker
- `src/content.js` - Content script
- `src/popup/popup.js` - Popup interface
- `manifest.json` - Extension manifest

### Browser Compatibility

- Chrome 88+ (Manifest V3)
- Edge 88+ (Chromium-based)
- Make sure you're not using an old browser version

### Still Having Issues?

1. Check the browser console for any error messages
2. Try reloading the extension
3. Test on a simple HTML page first
4. Make sure the extension has proper permissions
5. Check if any other extensions are interfering

### Contact

If you're still having issues, please provide:
1. Browser version
2. Console error messages
3. Steps to reproduce the issue
4. Screenshots if helpful
