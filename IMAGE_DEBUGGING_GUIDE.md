# Image Preservation Debugging Guide

## Issues Fixed So Far ✅

### **1. Enhanced All Sanitization Configs** ✅
- ✅ **Inline-Code Tool**: Added img support with style attribute
- ✅ **List Tool**: Added img support both globally and within code elements
- ✅ **Checklist Tool**: Added img support both globally and within code elements  
- ✅ **Global Sanitizer**: Added style attribute to img configs

### **2. Added Comprehensive Debugging** ✅
- ✅ **Server Response**: Logs img tags in LLM response before canvas application
- ✅ **Before Render**: Logs img tags in content before Editor.js processes it
- ✅ **After Render**: Logs img tags in DOM after Editor.js renders content

## Testing Instructions

### **Step 1: Test Canvas Modification**
1. **Make sure correct server is running**: `python3 server.py` (port 3003)
2. **Open**: `http://localhost:3003` and go to Room Services tab
3. **Send request**: "I want the agent to require ID verification for alcohol orders"
4. **Open browser console (F12)** and watch for debug logs

### **Step 2: Check Debug Logs**
Watch for these specific log patterns:

**✅ Server Response Has Images:**
```
[ASSISTANT] Server response - Block X, Item Y has img tags: <code class="inline-code"><img src="..."/>Name<img src="..." /></code>
```

**✅ Content Before Render Has Images:**
```
[CANVAS] Block X, Item Y has img tags: <code class="inline-code"><img src="..."/>Name<img src="..." /></code>
```

**❌ Content After Render Missing Images:**
```
[CANVAS] Code element 0 has 0 img tags: Name
```

### **Step 3: Identify Where Images Are Lost**

If you see:
- ✅ **Server response HAS img tags** → LLM is preserving images correctly
- ✅ **Before render HAS img tags** → Assistant is passing images correctly  
- ❌ **After render NO img tags** → **Editor.js is stripping them during render**

## Possible Issues Still Remaining

### **Issue 1: Editor.js Internal Sanitization**
Editor.js might have internal sanitization that overrides our configs.

**Solution**: Check if we need to disable Editor.js's built-in sanitization:
```javascript
// In room-services.html editor config
sanitizer: false, // Disable all sanitization
// or
sanitizer: {
    // Explicitly allow everything
    '*': true
}
```

### **Issue 2: LLM Still Removing Images** 
Despite enhanced prompts, LLM might still strip images.

**Check**: Server logs should show the raw LLM response with img tags intact.

### **Issue 3: Nested Sanitization Conflict**
List items with nested code elements might have conflicting sanitization rules.

**Solution**: Ensure all nested structures allow img tags at every level.

## Temporary Test

Try this manual test in browser console after a failed modification:

```javascript
// Test if we can manually insert img tags
const codeEl = document.querySelector('#editorjs code.inline-code');
if (codeEl) {
    codeEl.innerHTML = '<img src="img/Standard Icons/F/flow.svg" alt="Test" />Test Action<img src="img/Utility Icons/D/down.svg" alt="Down Icon" />';
    console.log('Manual img insertion:', codeEl.innerHTML);
}
```

If this works, the issue is in the Editor.js rendering process, not the sanitization.

## Next Steps

1. **Run the test** and check console logs
2. **Identify exactly where images are lost** (server/before render/after render)
3. **If images lost during Editor.js render**, we may need to:
   - Disable Editor.js sanitization entirely
   - Use a different approach to preserve images
   - Post-process the rendered content to restore images

## Latest Fixes Applied ✅

### **1. Disabled Inline-Code Sanitization** ✅  
Completely disabled Editor.js sanitization for inline-code elements:
```javascript
'inline-code': {
    class: InlineCode,
    sanitize: false  // No sanitization at all
}
```

### **2. Added Force-Restore Function** ✅
Added `ensureInlineCodeImages()` that runs after every render:
- ✅ Detects inline-code elements missing images
- ✅ Adds missing left icons (flow.svg)  
- ✅ Adds missing right icons (down.svg)
- ✅ Fixes format to exact specification

### **3. Enhanced System Prompts** ✅
Made prompts absolutely explicit about image preservation:
- ✅ "ABSOLUTELY CRITICAL - PRESERVE ALL IMAGES"
- ✅ Exact format specification with examples
- ✅ "NEVER EVER remove, modify, or omit any img tags"

## Testing The Fix

### **Step 1: Manual Test** (Quick Check)
After any canvas modification, run this in browser console:
```javascript
// Count images in inline-code elements
const codes = document.querySelectorAll('#editorjs code.inline-code');
console.log(`Found ${codes.length} inline-code elements:`);
codes.forEach((code, i) => {
    const imgs = code.querySelectorAll('img');
    console.log(`Element ${i}: ${imgs.length} images -`, code.innerHTML);
});
```

**✅ Expected Result**: Each element should show `2 images` (left + right)

### **Step 2: Full Canvas Test**
1. **Send**: "I want the agent to require ID verification for alcohol orders"
2. **Watch console** for:
   ```
   [CANVAS] Ensuring all inline-code elements have proper images
   [CANVAS] Fixed content for element X: <img src=".../>ActionName<img src=".../>
   ```

## Expected Working Result

After modification, you should see in DOM:
```html
<code class="inline-code">
    <img src="img/Standard Icons/F/flow.svg" alt="Get Room Service Menu" />
    Get Room Service Menu
    <img src="img/Utility Icons/D/down.svg" alt="Down Icon" />
</code>
```

## If Still Broken

If images still disappear, the issue is likely:
1. **LLM removing images** - Check server logs for raw LLM response  
2. **Different sanitization layer** - Some other code is cleaning HTML
3. **Timing issue** - DOM restoration happening too early

The force-restore function should catch and fix any missing images regardless of when/how they disappear!
