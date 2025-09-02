# Debugging Panel Documentation

## Overview
The debugging panel is a comprehensive tool for visualizing and debugging AI agent execution traces. It provides real-time insights into how the agent processes customer interactions, showing both actual interaction details and dynamically generated processing steps.

## Features

### 1. Expandable Panel Interface
- **Collapsed State**: Hidden by default, shows only tab bar
- **Expanded State**: 300px height, shows full content
- **Full-Height State**: 100% viewport height, hides other panels
- **Smooth Animations**: Transitions between states with CSS animations

### 2. Tab System
- **Trace Tab**: Waterfall diagram of execution events (default active)
- **Variables Tab**: Variable inspection and management (placeholder)
- **Data Sources Tab**: Data source connections and queries (placeholder)

### 3. Trace Waterfall Diagram
The core feature showing the complete execution flow of the AI agent.

#### Event Types and Icons:
- **Interaction Started**: `play.svg` - Root event indicating conversation start
- **Topic Classification**: `topic2.svg` - Topic classification and evaluation
- **Topic Selection**: `topic2.svg` - Selected topic from af-script.yaml
- **Actions**: `flow.svg` - Action execution (Get_Spa_Services, etc.)
- **Variables**: `variable.svg` - Variable updates and management
- **Retrieval**: `cogs.svg` - Data retrieval operations
- **Output**: `cogs.svg` - Response formatting and output
- **Generated Events**: `cogs.svg` - LLM-generated processing steps
- **Response Generation**: `live_chat.svg` - Final response generation

#### Event Structure:
```javascript
{
    id: 'event-id',
    name: 'Event Name',
    duration: 45, // milliseconds
    startTime: 30, // milliseconds from start
    children: [] // sub-events
}
```

### 4. Trace Controls
- **Search Input**: Filter events by name (styled like agent-summary.html form inputs)
- **Status Filter**: Filter by event status (Any Status, Success, Error, Warning)
- **Type Filter**: Filter by event type (Any Type, Intent Recognition, Topic Classification, etc.)

### 5. Dynamic Event Generation
The trace includes both real interaction data and dynamically generated events:

#### Real Interaction Data (Always Included):
- **Topic Classification**: `classifyTopic` with `evaluateTopicFilter` sub-event
- **Selected Topic**: Actual topic from interaction details (e.g., "spa wellness")
- **All Actions**: Every action from interaction details
- **All Variables**: Every variable update with individual variable events
- **Retrieval Events**: Data retrieval operations when present
- **Output Events**: Response formatting when present

#### LLM-Generated Events:
- **Context-Aware**: Generated based on actual interaction details
- **af-script.yaml Compliant**: Uses available topics and actions
- **Realistic Timing**: Varied durations and start times
- **Sub-events**: Some events include child events for depth

### 6. Interaction Details Integration
The trace automatically uses data from the simulator's `currentInteractionDetails`:

```javascript
{
    topic: "spa_wellness",
    actions: ["Get_Spa_Services", "Book_Spa_Appointment"],
    variables: ["guest_preferences", "spa_bookings"],
    retrieval: "Spa Services Database",
    output: "Structured Response"
}
```

### 7. af-script.yaml Integration
The trace generation uses the actual agent configuration:

#### Available Topics:
- `room_services` - Room service and housekeeping
- `dining_reservations` - Dining and restaurant services
- `spa_wellness` - Spa and wellness activities
- `transportation_services` - Transportation and travel
- `local_attractions` - Local attractions and entertainment
- `hotel_amenities` - Hotel facilities and amenities
- `billing_questions` - Billing and payment inquiries
- `general_inquiries` - General hotel information
- `emergency_assistance` - Emergency situations
- `Off_Topic` - Off-topic redirection

#### Available Actions by Topic:
- **spa_wellness**: `Get_Spa_Services`, `Book_Spa_Appointment`, `Get_Wellness_Activities`
- **dining_reservations**: `Get_Restaurant_Availability`, `Get_Restaurant_Recommendations`, `Cancel_Dining_Reservation`
- **room_services**: `Get_Room_Service_Menu`, `Request_Housekeeping`, `Update_Guest_Preferences`
- And more for each topic...

## Technical Implementation

### 1. CSS Classes and States
```css
.debugging-panel.collapsed - Hidden state
.debugging-panel.expanded - 300px height
.debugging-panel.full-expanded - 100vh height
.simulator-panels.fade-out - Hidden when panel is full-expanded
```

### 2. JavaScript Classes
- **TraceWaterfall**: Main class for managing trace events
- **Methods**:
  - `generateNewTrace()`: Creates new trace from interaction details
  - `generateLLMEvents()`: Calls server for additional events
  - `render()`: Renders the waterfall diagram
  - `renderEvent()`: Renders individual events with icons
  - `getEventIcon()`: Determines appropriate icon for event type

### 3. Server Integration
- **Endpoint**: `/generate-trace-events`
- **Method**: POST
- **Input**: JSON with prompt containing interaction context
- **Output**: JSON array of events with timing data
- **Fallback**: Static events if API fails

### 4. Event Timing
- **Sequential Flow**: Each event builds on previous timing
- **Realistic Durations**: 10-200ms for individual events
- **Sub-event Timing**: Child events have shorter durations
- **Animation Delays**: Staggered animations based on event level

## Usage

### 1. Basic Operation
1. Send a message in the chat simulator
2. The trace automatically updates with new interaction data
3. View the complete execution flow in the waterfall diagram
4. Use controls to filter and search events

### 2. Panel States
- **Collapsed**: Click chevron to expand to 300px
- **Expanded**: Click expand icon to go full-height
- **Full-Height**: Click contract icon to return to 300px
- **Full-Height**: Click chevron to collapse completely

### 3. Event Interaction
- **Expandable Events**: Click chevron to expand/collapse sub-events
- **Hover Effects**: Events highlight on hover
- **Search**: Use search input to filter events by name
- **Filters**: Use dropdowns to filter by status or type

## Error Handling

### 1. API Failures
- **Graceful Fallback**: Uses static events if LLM API fails
- **Error Logging**: Server logs errors for debugging
- **User Experience**: Trace still shows real interaction data

### 2. Missing Data
- **Empty State**: Shows helpful message when no trace data
- **Default Values**: Uses sensible defaults for missing fields
- **Validation**: Ensures all events have required properties

### 3. Network Issues
- **Timeout Handling**: Prevents hanging on slow API calls
- **Retry Logic**: Automatic fallback to static events
- **User Feedback**: Clear indication of fallback mode

## Performance Considerations

### 1. Caching
- **Response Cache**: Simulator caches responses for 5 minutes
- **Event Generation**: LLM events are generated per interaction
- **Rendering**: Efficient DOM updates with minimal reflows

### 2. Animation Performance
- **CSS Transitions**: Hardware-accelerated animations
- **Staggered Delays**: Smooth visual flow without blocking
- **Optimized Rendering**: Efficient event list updates

### 3. Memory Management
- **Event Cleanup**: Old events are cleared on new trace
- **DOM Recycling**: Efficient event element reuse
- **Garbage Collection**: Proper cleanup of event listeners

## Future Enhancements

### 1. Planned Features
- **Variables Tab**: Real-time variable inspection
- **Data Sources Tab**: Database query visualization
- **Performance Metrics**: Timing analysis and optimization
- **Export Functionality**: Save traces for analysis

### 2. Potential Improvements
- **Real-time Updates**: Live event streaming
- **Advanced Filtering**: Complex query filters
- **Custom Events**: User-defined event types
- **Collaboration**: Share traces with team members

## Troubleshooting

### 1. Common Issues
- **500 Errors**: Check server logs for API key issues
- **Missing Events**: Verify interaction details are being set
- **Slow Performance**: Check for large event lists or network issues
- **Icon Issues**: Ensure icon files are in correct paths

### 2. Debug Steps
1. Check browser console for JavaScript errors
2. Verify server is running on port 3003
3. Check network tab for failed API calls
4. Validate interaction details structure
5. Test with simple messages first

## API Reference

### TraceWaterfall Class
```javascript
class TraceWaterfall {
    constructor()
    generateNewTrace()
    generateLLMEvents(interactionDetails)
    render()
    renderEvent(event, level, parentContainer)
    getEventIcon(eventName)
}
```

### Server Endpoints
```python
POST /generate-trace-events
{
    "prompt": "Generate events for spa wellness interaction..."
}

Response:
{
    "events": [
        {
            "name": "validateSpaAvailability",
            "duration": 45,
            "startTime": 30,
            "children": []
        }
    ]
}
```

This debugging panel provides comprehensive visibility into AI agent execution, making it an essential tool for development, testing, and optimization of customer service AI systems.
