# Kitaab Troubleshooting Guide

## 🚨 **"Cannot read properties of undefined (reading 'sendMessage')" Error**

This error occurs when the Chrome extension APIs are not available. Here's how to fix it:

### **Quick Fix Steps:**

1. **Reload the Extension**
   - Go to `chrome://extensions/`
   - Find "Kitaab: Local Password Manager"
   - Click the refresh/reload button
   - Refresh the webpage

2. **Check Extension Status**
   - Make sure the extension is **enabled**
   - Check that it has permission to run on all sites
   - Verify it's not disabled or blocked

3. **Test with Extension Test Page**
   - Open `extension-test.html` in your browser
   - Click "Test Extension" to diagnose the issue

### **Common Causes & Solutions:**

#### **Cause 1: Extension Not Loaded**
**Symptoms:** `chrome` is undefined
**Solution:**
- Reload the extension in `chrome://extensions/`
- Check if extension is enabled
- Try restarting the browser

#### **Cause 2: Wrong Browser**
**Symptoms:** Extension APIs not available
**Solution:**
- Use Chrome 88+ or Edge 88+ (Chromium-based)
- Don't use Safari, Firefox, or other browsers
- Make sure you're not in incognito mode without permission

#### **Cause 3: Content Script Blocked**
**Symptoms:** Script loads but APIs don't work
**Solution:**
- Check if the site blocks content scripts
- Try on a different website
- Check browser console for errors

#### **Cause 4: Extension Permissions**
**Symptoms:** Extension loads but can't access sites
**Solution:**
- Go to `chrome://extensions/`
- Click "Details" on Kitaab
- Ensure "Site access" is set to "On all sites"

## 🔧 **Step-by-Step Debugging**

### **Step 1: Check Extension Installation**
1. Go to `chrome://extensions/`
2. Look for "Kitaab: Local Password Manager"
3. Make sure it's **enabled** (toggle is blue)
4. If not there, reload the extension folder

### **Step 2: Test Extension Communication**
1. Open `extension-test.html`
2. Click "Test Extension"
3. Check the status message:
   - ✅ Green = Working
   - ⚠️ Yellow = Working but locked
   - ❌ Red = Not working

### **Step 3: Check Browser Console**
1. Open Developer Tools (F12)
2. Go to Console tab
3. Look for messages starting with "Kitaab:"
4. Check for any error messages

### **Step 4: Test on Different Sites**
1. Try on `https://example.com`
2. Try on `https://google.com`
3. Check if the issue is site-specific

## 🐛 **Debug Information**

### **Expected Console Messages:**
```
Kitaab: Chrome extension API not available. Content script may not work properly.
Kitaab: Extension APIs not available. Auto-fill and auto-save features disabled.
```

### **Error Messages to Look For:**
```
TypeError: Cannot read properties of undefined (reading 'sendMessage')
chrome.runtime is undefined
Extension not available
```

### **Good Messages:**
```
Kitaab: Sending LOOKUP_FOR_TAB message for URL: https://example.com
Kitaab: LOOKUP_FOR_TAB request for URL: https://example.com
Kitaab: Current state - unlocked: true hasKey: true
```

## 🛠️ **Manual Testing**

### **Test 1: Extension Popup**
1. Click the Kitaab extension icon
2. Should open the popup interface
3. Try unlocking with your master password

### **Test 2: Content Script**
1. Go to any website with a login form
2. Look for "🔐 Fill from Kitaab" button
3. Check browser console for content script messages

### **Test 3: Background Script**
1. Go to `chrome://extensions/`
2. Click "Inspect views: background page" for Kitaab
3. Check console for background script messages

## 🔄 **Reset and Reinstall**

If nothing else works:

1. **Disable Extension**
   - Go to `chrome://extensions/`
   - Turn off Kitaab

2. **Remove Extension**
   - Click "Remove" on Kitaab
   - Confirm removal

3. **Reinstall Extension**
   - Click "Load unpacked"
   - Select the project folder
   - Enable the extension

4. **Test Again**
   - Use `extension-test.html`
   - Check all functionality

## 📋 **Checklist**

- [ ] Using Chrome/Edge (not Safari/Firefox)
- [ ] Extension is enabled in `chrome://extensions/`
- [ ] Extension has "On all sites" permission
- [ ] Vault is unlocked in popup
- [ ] No console errors
- [ ] Content script is loading
- [ ] Background script is running

## 🆘 **Still Having Issues?**

If you're still experiencing problems:

1. **Check Browser Version**
   - Chrome 88+ required
   - Update browser if needed

2. **Check Extension Version**
   - Make sure you have the latest code
   - Reload the extension

3. **Check Site Compatibility**
   - Try on different websites
   - Some sites may block extensions

4. **Check Other Extensions**
   - Disable other extensions temporarily
   - Check for conflicts

5. **Check Browser Settings**
   - Make sure extensions are allowed
   - Check security settings

## 📞 **Getting Help**

When reporting issues, please include:
1. Browser version (Chrome/Edge version)
2. Extension version
3. Console error messages
4. Steps to reproduce
5. Screenshots if helpful

The most common fix is simply reloading the extension and refreshing the page!
