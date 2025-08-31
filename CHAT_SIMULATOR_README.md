# Chat Simulator with Structured JSON Responses

This implementation provides a chat simulator that demonstrates how an AI agent processes customer inquiries and shows the "under the hood" interaction details in real-time.

## Features

### 🎯 **Structured JSON Responses**
The LLM returns comprehensive JSON responses containing:
- **Response**: The actual message sent to the customer
- **Interaction Details**: Step-by-step breakdown of what the agent did
- **Summary**: Natural language summary of the interaction

### 🔍 **Interaction Details Panel**
Shows real-time information about:
- **Topic Classification**: What type of inquiry (Order Management, Account Issues, etc.)
- **Actions Taken**: Specific steps the agent performed
- **Variables Used**: Data points collected or referenced
- **Retrieval Method**: How data was accessed (Database Query, API Call, etc.)
- **Output Format**: Response type (Text Response, Rich Link, Form, etc.)

**Step-by-Step Animation**: Each interaction detail appears one by one with smooth animations to simulate the agent's thinking process, making the "under the hood" experience more engaging and realistic.

**Empty State**: When no interaction has occurred, the panel displays a clean empty state with an illustration and helpful text to guide users on how to start a conversation.

### 💬 **Smart Conversation Handling**
- Maintains conversation history for context
- Provides appropriate responses based on inquiry type
- Handles various customer service scenarios

## Architecture

### Backend (server.py)
- **Port**: 3003 (changed from 3002 to avoid conflicts)
- **Endpoint**: `/simulator-api`
- **LLM Integration**: Uses OpenAI GPT-4o via Salesforce's AI gateway
- **Response Format**: Structured JSON with response, interaction_details, and summary

### Frontend (simulator.js)
- **Chat Interface**: Real-time messaging with typing indicators
- **Interaction Details**: Dynamic panel showing agent workflow with step-by-step animations
- **Empty State Management**: Clean initial state with helpful guidance
- **Markdown Support**: Rich text formatting in responses
- **Error Handling**: Graceful fallbacks for API failures
- **Animation System**: Smooth transitions and pulse effects for interaction steps

### Prompt Engineering (simulator_prompt.txt)
- **Structured Output**: Forces JSON responses with specific fields
- **Topic Classification**: Predefined categories for different inquiry types
- **Action Examples**: Templates for common customer service actions
- **Response Guidelines**: Formatting and tone requirements

## API Response Format

```json
{
  "response": "Your helpful response to the customer (with markdown formatting)",
  "interaction_details": {
    "topic": "Order Management",
    "actions": ["Fetch Order", "Get User", "Check Status"],
    "variables": ["order_number", "email"],
    "retrieval": "Database Query",
    "output": "Text Response"
  },
  "summary": "The agent requested the customer's email address to locate and provide the status of order #87163. This step is necessary to ensure accurate identification of the order in the database."
}
```

## Topic Classifications

- **Order Management**: Order status, tracking, modifications
- **Account Issues**: Password reset, account access, profile updates
- **Product Information**: Product details, specifications, availability
- **Technical Support**: System issues, troubleshooting, diagnostics
- **Billing**: Payment questions, invoices, refunds
- **Returns/Refunds**: Return policies, refund processing
- **General Inquiry**: General questions, policies, information

## Action Examples

- **Order Lookup**: `["Fetch Order", "Get User", "Check Status"]`
- **Account Help**: `["Validate Account", "Reset Password", "Update Profile"]`
- **Product Info**: `["Search Products", "Get Specifications", "Check Availability"]`
- **Technical Support**: `["Diagnose Issue", "Check System Status", "Create Ticket"]`

## Usage

### Starting the Server
```bash
python3 server.py
```
Server runs on `http://localhost:3003`

### Testing the API
```bash
curl -X POST http://localhost:3003/simulator-api \
  -H "Content-Type: application/json" \
  -d '{"message": "where is my order #87163", "conversation_history": []}'
```

### Using the Simulator
1. Open `index.html` in your browser
2. Click on the "Simulator" tab
3. Type a message in the chat input
4. Watch the interaction details update in real-time

### Test Page
For a standalone test, open `test_simulator.html` in your browser.

## Example Interactions

### Order Inquiry
**User**: "where is my order #87163"
**Agent Response**: Asks for email address for order lookup
**Interaction Details**:
- Topic: Order Management
- Actions: ["Fetch Order", "Get User", "Check Status"]
- Variables: ["order_number", "email"]
- Retrieval: Database Query
- Output: Text Response

### Password Reset
**User**: "I need help resetting my password"
**Agent Response**: Provides step-by-step instructions
**Interaction Details**:
- Topic: Account Issues
- Actions: ["Guide Password Reset", "Provide Instructions"]
- Variables: ["email"]
- Retrieval: None
- Output: Text Response

### Shipping Information
**User**: "What are your shipping options?"
**Agent Response**: Lists available shipping methods
**Interaction Details**:
- Topic: Product Information
- Actions: ["Search Products", "Get Specifications"]
- Variables: ["shipping_options"]
- Retrieval: Database Query
- Output: Text Response

## Technical Implementation

### Error Handling
- Graceful fallbacks for API failures
- JSON parsing error recovery
- Network timeout handling
- Invalid response format handling

### Empty State Management
- Clean initial state with custom SVG illustration
- Helpful guidance text for users
- Responsive design that works on all screen sizes
- Easy reset functionality to return to empty state

### Performance Optimizations
- Conversation history limited to last 5 messages
- Efficient DOM updates
- Debounced API calls
- Caching of interaction details
- Smooth animations with optimized timing

### Security Considerations
- Input sanitization for XSS prevention
- HTML escaping for user content
- CORS headers for cross-origin requests
- API key protection (use environment variables in production)

## Customization

### Adding New Topics
1. Update `simulator_prompt.txt` with new topic examples
2. Add corresponding action templates
3. Update the frontend to handle new topic types

### Modifying Response Format
1. Update the system prompt in `server.py`
2. Modify the JSON parsing logic
3. Update the frontend to display new fields

### Changing LLM Provider
1. Update the API endpoint in `server.py`
2. Modify the request format
3. Update the response parsing logic

## Future Enhancements

- **Multi-turn Conversations**: Better context handling for complex interactions
- **Rich Media Support**: Images, links, and interactive elements
- **Analytics Dashboard**: Track interaction patterns and performance
- **Custom Actions**: User-defined action templates
- **Integration APIs**: Connect to real customer service systems
- **Voice Support**: Speech-to-text and text-to-speech capabilities
- **Advanced Animations**: More sophisticated animation sequences and effects
- **Real-time Collaboration**: Multiple users watching the same interaction

## Troubleshooting

### Server Won't Start
- Check if port 3003 is available: `lsof -i :3003`
- Kill existing processes: `lsof -ti:3003 | xargs kill -9`

### API Errors
- Verify API key is set in `server.py`
- Check network connectivity to AI gateway
- Review server logs for detailed error messages

### Frontend Issues
- Ensure server is running on port 3003
- Check browser console for JavaScript errors
- Verify CORS headers are properly set

## Dependencies

- Python 3.9+
- OpenAI API access (via Salesforce gateway)
- Modern web browser with ES6+ support
- No additional Python packages required (uses standard library)

## License

This implementation is part of the Agentforce Builder demo project.
