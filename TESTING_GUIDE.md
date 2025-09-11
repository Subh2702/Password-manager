# Kitaab Testing Guide

## ✅ **The "Chrome extension API not available" message is NORMAL**

This message appears because regular web pages cannot directly access Chrome extension APIs for security reasons. The autofill functionality works through content scripts, not direct API access.

## 🔍 **How to Test Kitaab Autofill**

### **Step 1: Check Extension Installation**
1. Go to `chrome://extensions/`
2. Make sure "Kitaab: Local Password Manager" is enabled
3. If not, click the toggle to enable it

### **Step 2: Unlock the Vault**
1. Click the Kitaab extension icon in your browser toolbar
2. Enter your master password
3. Make sure the vault unlocks successfully

### **Step 3: Add a Test Entry**
1. In the unlocked vault, click "+ Add"
2. Enter:
   - **Site**: `https://example.com` (or the URL of your test page)
   - **Username**: `test@example.com`
   - **Password**: `testpassword123`
3. Click "Save"

### **Step 4: Test Autofill**
1. Go to `https://example.com` (or your test page)
2. Look for the **"🔐 Fill from Kitaab"** button next to password fields
3. Click the button to test autofill

## 🐛 **Debugging Steps**

### **Check Browser Console**
1. Open Developer Tools (F12)
2. Go to Console tab
3. Look for messages starting with "Kitaab:"
4. Check for any error messages

### **Expected Console Messages**
When you click "Fill from Kitaab", you should see:
```
Kitaab: Sending LOOKUP_FOR_TAB message for URL: https://example.com
Kitaab: LOOKUP_FOR_TAB request for URL: https://example.com
Kitaab: Current state - unlocked: true hasKey: true
Kitaab: Looking up entries for origin: https://example.com
Kitaab: Found entries: 1
Kitaab: Received response: {ok: true, entries: [...]}
```

### **Common Issues and Solutions**

#### **Issue 1: No "Fill from Kitaab" Button Appears**
**Cause**: Content script not loading
**Solution**:
- Refresh the page
- Check if content script is blocked
- Try on a different website
- Check console for content script errors

#### **Issue 2: Button Appears but Shows "Locked or Unavailable"**
**Cause**: Vault is locked or communication error
**Solution**:
- Unlock the vault in the popup
- Reload the extension
- Check console for error messages

#### **Issue 3: "No saved credentials for this site"**
**Cause**: No entries for current domain
**Solution**:
- Add an entry with the exact current URL
- Check URL format in saved entries
- Try adding entry for the exact domain

#### **Issue 4: Extension Not Responding**
**Cause**: Extension crashed or disabled
**Solution**:
- Reload the extension in `chrome://extensions/`
- Check if extension is enabled
- Restart browser if needed

## 🧪 **Test Scenarios**

### **Scenario 1: Basic Autofill Test**
1. Go to any login page (e.g., `https://example.com`)
2. Look for password field
3. Check if "🔐 Fill from Kitaab" button appears
4. Click button and verify autofill works

### **Scenario 2: Multiple Accounts Test**
1. Add multiple entries for the same domain
2. Go to that domain's login page
3. Click "Fill from Kitaab"
4. Verify account selection dialog appears

### **Scenario 3: Different Websites Test**
1. Add entries for different websites
2. Test autofill on each website
3. Verify correct credentials are filled

## 📋 **Checklist**

- [ ] Extension is installed and enabled
- [ ] Vault is unlocked
- [ ] Test entry is added
- [ ] "Fill from Kitaab" button appears
- [ ] Button click works without errors
- [ ] Credentials are filled correctly
- [ ] Console shows expected messages

## 🔧 **Advanced Debugging**

### **Check Extension State**
1. Open extension popup
2. Check if vault is unlocked
3. Verify entries are visible
4. Try adding a new entry

### **Check Content Script**
1. Open Developer Tools
2. Go to Sources tab
3. Look for "content.js" in the file tree
4. Check if it's loaded and running

### **Check Background Script**
1. Go to `chrome://extensions/`
2. Click "Inspect views: background page"
3. Check console for background script messages
4. Look for any errors

## 📞 **Still Having Issues?**

If you're still experiencing problems:

1. **Check the console** for specific error messages
2. **Try reloading the extension** completely
3. **Test on a simple HTML page** first
4. **Check browser version** (Chrome 88+ required)
5. **Disable other extensions** temporarily to rule out conflicts

The key thing to remember is that the "Chrome extension API not available" message from the test page is completely normal and expected behavior!
