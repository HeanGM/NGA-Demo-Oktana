# Canvas Modification Debug Guide

## Issues Fixed in This Update

### 1. **JSON Extraction Enhanced**
- Now handles multiple JSON formats:
  - Raw JSON: `MODIFIED_BLOCKS: {}`
  - Code blocks: `MODIFIED_BLOCKS: ```json {} ```  
  - Any JSON blocks: ``` ```json {} ``` ```

### 2. **Token Limit Increased**
- Canvas modifications now get 3000 tokens (vs 1024 for regular responses)
- Should prevent response truncation

### 3. **Better Error Handling**
- More detailed logging throughout the process
- Fallback methods for iframe access
- Better debugging output

### 4. **Improved System Prompt**
- Clearer instructions about JSON format
- Explicit warning against code blocks

## Critical Server Issue ⚠️

**Your terminal shows**: `python3 -m http.server 8000`  
**This is wrong for canvas modification!**

The canvas modification system needs the full `server.py` running on port 3003.

### Correct Setup:

1. **Stop the current server** (Ctrl+C)
2. **Run the correct server**: 
   ```bash
   python3 server.py
   ```
   This should show: `Serving on port 3003`
3. **Access the app**: `http://localhost:3003` (NOT 8000)

## Testing Steps

### Step 1: Verify Correct Server
```bash
cd "/Users/jonmoore/Desktop/NGA Demo"
python3 server.py
```
Should see: `[SERVER] Starting server on port 3003`

### Step 2: Test Canvas Modification
1. Open `http://localhost:3003`
2. Navigate to Room Services tab
3. Try: "I want the agent to require ID verification for alcohol orders"
4. Watch browser console (F12)

### Step 3: Expected Console Logs

**Detection Phase**:
```
[ASSISTANT] Canvas modification detection: {hasKeyword: true, matchedKeywords: ["i want the agent to", "require", "agent"]}
[ASSISTANT] Retrieved canvas content: {mode: "canvas", content: {...}}
```

**Server Processing**:
```
[SERVER] Canvas modification: true
[SERVER] Found JSON block with pattern: ...
[SERVER] Successfully parsed N blocks
```

**Canvas Application**:
```
[ASSISTANT] Found modified blocks in server response: {...}
[ASSISTANT] Handling canvas modification response with blocks: {...}
[ASSISTANT] About to apply canvas changes with diff, pendingChanges: {...}
[ASSISTANT] Applied canvas changes with diff visualization
```

## If Still Not Working

### Check These Issues:

1. **Server Port**: Must be 3003, not 8000
2. **Room Services Tab**: Must be active (click "Room Services")
3. **Console Errors**: Check for any red errors
4. **Network Tab**: Check if request reaches `/claude-api`

### Manual Test Commands

In browser console, test iframe access:
```javascript
// Test if iframe is accessible
const iframe = document.querySelector('iframe[src*="room-services"]');
console.log('Iframe found:', !!iframe);
console.log('Canvas mode:', !!iframe?.contentWindow?.canvasMode);
```

### Emergency Fallback

If canvas modification fails, the assistant should still show Accept/Decline buttons. Click "Accept" to apply whatever changes were detected.

## Expected Result

When working correctly:
1. ✅ Assistant detects intent
2. ✅ Gets current canvas blocks
3. ✅ Sends to LLM with full context
4. ✅ LLM returns complete JSON (not truncated)
5. ✅ Server extracts JSON successfully
6. ✅ Canvas shows visual diff (green/yellow highlighting)
7. ✅ Accept/Decline buttons appear
8. ✅ Clicking Accept applies changes permanently

## Quick Test Response

Try this exact message:
> "I want the agent to verify guest ID when alcohol is ordered"

Should result in a new list item being added to the room service section with ID verification requirement.
