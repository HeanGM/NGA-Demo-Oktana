# Canvas Modification Debugging Guide

## Issues Fixed

### 1. Canvas Modification Not Being Detected
**Problem**: Assistant was giving standard responses instead of canvas modifications.

**Solution**: Enhanced detection logic with multiple fallbacks:
- Check for active tab classes
- Check for display style
- Manual override when user mentions room services, hotel, guest, etc.
- Added extensive logging for debugging

### 2. Editor.js Sanitize Configuration Error
**Problem**: `Cannot read properties of undefined (reading 'sanitizeConfig')`

**Solution**: Added comprehensive sanitize configurations for all Editor.js tools:
- Header, List, Checklist, Quote, Code, Delimiter, Embed, Table, Warning, Image
- Each tool now has proper sanitize settings to prevent the error

## How to Debug Canvas Modification

### 1. Check Browser Console
Look for these log messages:
```
[ASSISTANT] Room services active check: {contentHasActive: false, tabHasActive: true, ...}
[ASSISTANT] Canvas modification detection: {userMessage: "...", hasKeyword: true, matchedKeywords: [...]}
[ASSISTANT] Retrieved canvas content: {mode: "canvas", content: {...}}
```

### 2. Test Detection
Try these messages to test canvas modification detection:
- **"Require guests to provide ID when ordering alcohol"** (should match: require, guests, alcohol)
- **"Add a policy about room service hours"** (should match: add, policy, room service)
- **"Update housekeeping procedures"** (should match: update, housekeeping)

### 3. Manual Testing Steps
1. **Open Room Services tab** - Click on "Room Services" in the editor
2. **Check console** - Look for active tab detection logs
3. **Send test message** - Try one of the test messages above
4. **Watch for detection** - Should see canvas modification detection logs
5. **Check iframe communication** - Should see canvas content retrieval

### 4. Common Issues

**Issue**: Canvas content is null
- Check if iframe is loaded: `document.querySelector('iframe[src*="room-services"]')`
- Check if canvasMode exists: Look in iframe's contentWindow
- Wait for initialization: Canvas mode might not be ready immediately

**Issue**: Detection fails
- Check tab active state: `document.getElementById('room-services-tab').classList.contains('active')`
- Check manual override: Message should contain room service context words
- Check keywords: Message should contain modification keywords

**Issue**: LLM response doesn't have MODIFIED_BLOCKS
- Check server logs for extraction attempts
- Verify LLM response format
- Check regex pattern in server.py: `MODIFIED_BLOCKS:\s*(\{[\s\S]*?\})`

### 5. Testing URLs

**Test with these requests**:
1. `http://localhost:3003` - Open the main app
2. Navigate to Room Services tab
3. Try these messages in assistant:
   - "Require ID verification for alcohol orders"
   - "Add a note about dietary restrictions in room service"
   - "Update the housekeeping section to mention turndown service"

## Server-side Debugging

Check server.py logs for:
- `[SERVER] Canvas modification: True`
- `[SERVER] Found JSON block: {...`
- `[SERVER] Extracted modified blocks: N blocks`

## Success Indicators

When working correctly, you should see:
1. ✅ Canvas modification detected
2. ✅ Canvas content retrieved from iframe
3. ✅ LLM request sent with canvas context
4. ✅ Modified blocks extracted from response
5. ✅ Visual diff applied to canvas
6. ✅ Accept/Decline buttons shown

## Fallback Behavior

If canvas modification fails, the assistant will:
1. Fall back to standard LLM response
2. Log the failure reason
3. Continue normal conversation flow
