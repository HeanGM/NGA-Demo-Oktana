# Agent Intent Classification Test Guide

## Enhanced Intent Detection

The assistant now properly detects agent-focused modification requests and acts immediately without follow-up questions.

## Test Phrases

### Agent-Focused Requests (Should Trigger Canvas Modification)

1. **"I want the agent to require ID verification for alcohol orders"**
   - ✅ Matches: "i want the agent to", "require", "agent"

2. **"The agent should ask for guest preferences before room service"** 
   - ✅ Matches: "the agent should", "agent", "room service"

3. **"Make it so that the agent checks ID when guests order wine"**
   - ✅ Matches: "make it so that the agent", "agent", "guest"

4. **"Have the agent confirm dietary restrictions"**
   - ✅ Matches: "have the agent", "agent"

5. **"Configure the agent to verify guest identity for alcohol"**
   - ✅ Matches: "configure the agent to", "agent", "guest"

6. **"Set the agent to always check room service hours"**
   - ✅ Matches: "set the agent to", "agent", "always", "room service"

7. **"Agent needs to ask for ID verification"**
   - ✅ Matches: "agent needs to", "agent"

8. **"The agent must verify guest age before serving alcohol"**
   - ✅ Matches: "agent must", "agent", "guest"

9. **"Make the agent more strict about ID checks"**
   - ✅ Matches: "make the agent", "agent"

10. **"Tell the agent to include dietary information"**
    - ✅ Matches: "tell the agent to", "agent"

## Expected Behavior

When any of these phrases are detected:

1. **Immediate Action**: Assistant makes canvas modifications without asking clarifying questions
2. **Canvas Retrieval**: Gets current room-services canvas content
3. **LLM Processing**: Sends modification request with canvas context
4. **Visual Diff**: Shows changes with colored highlighting
5. **Concise Summary**: Brief explanation like "I've updated the room services configuration to require ID verification for alcohol orders"
6. **Accept/Decline**: Shows buttons to confirm or reject changes

## Fallback Detection

If Room Services tab is not active, the system still works when the message contains:
- **Agent words**: agent, concierge, assistance, service
- **Context words**: room service, housekeeping, hotel, guest
- **Action words**: require, add, update, modify, etc.

## Testing Steps

1. **Open** `http://localhost:3003`
2. **Navigate** to Room Services tab (or skip if using fallback)
3. **Type** one of the test phrases above
4. **Expect** immediate canvas modification (no follow-up questions)
5. **Check** for visual diff highlighting
6. **Verify** concise summary in response

## Success Criteria

✅ **Intent Detected**: Console shows canvas modification detection
✅ **No Questions**: Assistant doesn't ask for clarification  
✅ **Canvas Modified**: Visual diff shows changes
✅ **Concise Response**: Brief summary of changes made
✅ **Accept/Decline**: Action buttons appear

## Common Patterns Now Supported

- "I want the agent to [action]"
- "The agent should [behavior]"
- "Make it so that the agent [requirement]"
- "Have the agent [action]"
- "Configure the agent to [behavior]"
- "Set the agent to [state/behavior]"
- "Agent needs to/must/will [action]"
- "Make the agent [characteristic]"
- "Tell/Instruct the agent to [action]"
