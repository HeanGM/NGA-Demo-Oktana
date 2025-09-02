# Canvas Modification Feature Test Guide

## Overview
The assistant can now make changes to the @room-services.html canvas with visual diff highlighting and Accept/Decline functionality.

## How to Test

### Prerequisites
1. Start the server: `python3 server.py`
2. Open the application in a browser: `http://localhost:3003`
3. Navigate to the Room Services tab in the editor
4. Make sure the assistant panel is visible on the right side

### Test Scenario 1: Adding ID Verification for Alcohol
1. **Open the Room Services tab** - Click on "Room Services" in the editor tabs
2. **Send a request to the assistant**: Type in the assistant chat:
   ```
   Require guests to provide ID when ordering alcohol
   ```
3. **Expected behavior**:
   - Assistant detects this as a canvas modification request
   - Gets current canvas content from the iframe
   - Sends request to LLM with canvas context
   - LLM responds with modified blocks
   - Changes are applied to canvas with visual diff highlighting:
     - **Green background** with "ADDED" badge for new blocks
     - **Yellow background** with "MODIFIED" badge for changed blocks
     - **Red background** with "REMOVED" badge for deleted blocks
   - **Accept** and **Decline** buttons appear in the chat

### Test Scenario 2: Accept Changes
1. After seeing the suggested changes, **click "Accept Changes"**
2. **Expected behavior**:
   - Diff highlighting is cleared
   - Changes are applied permanently to the canvas
   - Buttons change to show "✓ Changes accepted"

### Test Scenario 3: Decline Changes
1. Before accepting, **click "Decline"**
2. **Expected behavior**:
   - Canvas reverts to original content
   - Diff highlighting is cleared
   - Buttons change to show "✗ Changes declined"

### Other Test Scenarios
Try these additional requests to test the functionality:

1. **Modification request**:
   ```
   Update the housekeeping section to include turndown service
   ```

2. **Addition request**:
   ```
   Add a section about room temperature control
   ```

3. **Complex request**:
   ```
   Make sure to mention that room service is available 24/7 and add information about dietary restrictions
   ```

## Technical Implementation

### Key Features Implemented
- ✅ Canvas modification detection using keywords
- ✅ Iframe communication to get/set canvas content
- ✅ LLM integration with canvas context
- ✅ Visual diff highlighting with colored backgrounds
- ✅ Accept/Decline buttons with SLDS styling
- ✅ Proper error handling and fallbacks

### Files Modified
- `assistant.js` - Added canvas modification detection and communication
- `server.py` - Enhanced to handle canvas modification requests and parse LLM responses
- `room-services.html` - Added diff visualization CSS and canvas communication methods

### How It Works
1. **Detection**: Assistant checks if user message contains modification keywords and if room-services canvas is active
2. **Context**: Gets current canvas blocks from iframe using `canvasMode.getContent()`
3. **LLM Request**: Sends user request + current canvas content to LLM with special prompt
4. **Response Parsing**: Server extracts modified blocks from LLM response using regex
5. **Diff Visualization**: Canvas applies new content with visual diff highlighting
6. **User Decision**: Accept applies changes permanently, Decline restores original content

### Troubleshooting
- **No changes visible**: Check browser console for errors, ensure room-services tab is active
- **Accept/Decline buttons not appearing**: Check that LLM response includes MODIFIED_BLOCKS section
- **Iframe communication errors**: Ensure iframe has loaded completely before testing
