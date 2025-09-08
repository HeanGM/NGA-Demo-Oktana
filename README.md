# Agentforce Builder

> ⚠️ **IMPORTANT SECURITY NOTICE**: This project currently uses a personal API key for the LLM gateway. **You must replace this with your own API key** before using this application. See the [Configuration](#configuration) section below for setup instructions.

A modern, high-performance web-based interface for building and configuring AI agents with seamless Salesforce Lightning Design System (SLDS) integration. This tool provides an intuitive environment for creating, testing, and deploying AI agents with enterprise-grade architecture.

## 🚀 Quick Start

> 🔑 **API Key Required**: Before starting, you must configure your own OpenAI API key. The current configuration uses a personal API key that should not be used by others. See [Configuration](#configuration) for setup instructions.

### Prerequisites
- **Python 3.6 or higher** (Python 3.8+ recommended)
- **OpenAI API Key** (required for AI features)

### Step-by-Step Setup

1. **Download the GitHub repository**
   - Click the green "Code" button on GitHub
   - Select "Download ZIP"
   - Save the ZIP file to your computer

2. **Extract the ZIP file**
   - Right-click the downloaded ZIP file
   - Select "Extract All" (Windows) or "Extract" (Mac)
   - Choose a location (like Desktop)
   - Click "Extract"

3. **Open Terminal/Command Prompt**
   - **Windows**: Press `Win + R`, type `cmd`, press Enter
   - **Mac**: Press `Cmd + Space`, type "Terminal", press Enter
   - **Linux**: Press `Ctrl + Alt + T`

4. **Navigate to the project folder**
   ```bash
   cd Desktop
   cd "NGA Demo"
   ```

5. **Verify Python is installed**
   ```bash
   python --version
   ```
   If you see a version number (like "Python 3.9.5"), you're good to go!
   
   If you get an error, install Python from [python.org](https://python.org)

6. **Configure your API key** (REQUIRED)
   ```bash
   # Copy the environment template
   cp env.example .env
   
   # Edit the .env file and replace the API key
   # Set OPENAI_API_KEY=your_actual_api_key_here
   ```
   **Important**: Replace the default API key with your own OpenAI API key.

7. **Start the server**
   ```bash
   python server.py
   ```

8. **Open your web browser**
   - Go to: `http://localhost:3003`
   - You should see the Agentforce Builder interface!

9. **To stop the server**
   - Go back to your terminal
   - Press `Ctrl + C`
   - Type `Y` if prompted

### What You'll See
- A modern web interface for building AI agents
- Code editor with syntax highlighting
- Agent simulator for testing
- Debugging panel for troubleshooting
- File management system

### Troubleshooting
- **Port already in use**: The server runs on port 3003. If you get an error, make sure no other application is using this port.
- **Python not found**: Make sure Python is installed and in your PATH
- **Permission denied**: On macOS/Linux, you might need to use `python3` instead of `python`

---

## 🚀 Features

### Core Functionality
- **📁 File Tree Explorer**: Navigate and manage agent configuration files with real-time updates
- **💻 Monaco Code Editor**: Advanced code editing with syntax highlighting, autocomplete, and error detection
- **🤖 AI Assistant**: Built-in intelligent assistant for guidance, troubleshooting, and best practices
- **🧪 Agent Simulator**: Comprehensive testing environment for agent behavior simulation
- **🎨 SLDS Integration**: Native Salesforce Lightning Design System components and styling

### Advanced Capabilities
- **🔄 Real-time File Operations**: Save, load, and manage configuration files with instant feedback
- **📊 Structured Data Generation**: AI-powered generation of descriptions, subtitles, and metadata
- **🔧 Configuration Management**: Centralized configuration with environment variable support
- **🌐 API Integration**: Seamless integration with OpenAI API for enhanced AI capabilities
- **📱 Responsive Design**: Optimized for desktop and mobile devices

## 🏗️ Architecture

### Design Principles
This codebase follows enterprise-grade architectural best practices:

- **DRY (Don't Repeat Yourself)**: Shared values and logic are centralized in dedicated modules
- **Single Source of Truth**: Each piece of functionality has one authoritative location
- **Modular Design**: Components are self-contained with clear interfaces and responsibilities
- **Performance Optimized**: Minimal redundant calculations and efficient DOM updates
- **Extensible**: Easy to add new features without modifying existing code
- **Open/Closed Principle**: Open for extension, closed for modification

### System Architecture

```
┌─────────────────┐    ┌─────────────────┐    ┌─────────────────┐
│   Frontend      │    │   Backend       │    │   External      │
│   (index.html)  │◄──►│   (server.py)   │◄──►│   APIs          │
└─────────────────┘    └─────────────────┘    └─────────────────┘
         │                       │                       │
         ▼                       ▼                       ▼
┌─────────────────┐    ┌─────────────────┐    ┌─────────────────┐
│   Monaco Editor │    │   File Handler  │    │   OpenAI API    │
│   Simulator     │    │   AI Assistant  │    │   SLDS Assets   │
│   SLDS UI       │    │   Config Mgmt   │    │   Fonts/Icons   │
└─────────────────┘    └─────────────────┘    └─────────────────┘
```

## 🧪 Simulator Tab

The Simulator provides a dedicated testing environment for agent behavior validation:

### Features
- **Dual Panel Interface**: Left panel for controls, right panel for simulation output
- **Conversation History**: Maintains context across multiple interactions
- **Structured Responses**: JSON-formatted responses with detailed interaction metadata
- **Real-time Processing**: Instant feedback and response generation
- **Error Handling**: Graceful fallbacks and error recovery

### Usage
1. Click the **"Simulator"** tab to switch from the code editor view
2. The simulator interface displays with two side-by-side panels
3. Enter test messages to simulate agent interactions
4. View detailed interaction metadata and response analysis
5. Click **"Agent Summary"** tab to return to the code editor view

### API Endpoints
- `POST /simulator-api`: Process simulator requests with conversation context
- `POST /claude-api`: Handle general AI assistant interactions
- `POST /api/generate-description`: Generate detailed descriptions
- `POST /api/generate-subtitle`: Generate concise subtitles

## 🔍 Debugging Panel

The Debugging Panel provides comprehensive visibility into AI agent execution traces and debugging capabilities:

### Features
- **Expandable Interface**: Three states - collapsed, expanded (300px), and full-height (100vh)
- **Tab System**: Trace, Variables, and Data Sources tabs with Trace as default
- **Trace Waterfall**: Real-time execution flow visualization with expandable events
- **Dynamic Event Generation**: LLM-powered context-aware event generation
- **af-script.yaml Integration**: Uses actual agent configuration for realistic traces
- **Search & Filter**: Advanced filtering by event name, status, and type
- **Smooth Animations**: Professional transitions and staggered animations

### Trace Waterfall
The core debugging feature showing the complete execution flow:

#### Event Types
- **Interaction Started**: `play.svg` - Root conversation event
- **Topic Classification**: `topic2.svg` - Topic classification and evaluation
- **Actions**: `flow.svg` - Action execution (Get_Spa_Services, etc.)
- **Variables**: `variable.svg` - Variable updates and management
- **Generated Events**: `cogs.svg` - LLM-generated processing steps
- **Response Generation**: `live_chat.svg` - Final response generation

#### Real Interaction Data
Always includes actual interaction details:
- Topic classification with sub-events
- Selected topic from af-script.yaml
- All actions from interaction details
- All variables with individual events
- Retrieval and output operations

#### LLM-Generated Events
Context-aware additional events:
- Based on actual interaction details
- Uses available topics and actions from af-script.yaml
- Realistic timing and durations
- Some events include sub-events for depth

### Usage
1. **Basic Operation**: Send a message in the simulator to see trace updates
2. **Panel States**: 
   - Click chevron to expand to 300px
   - Click expand icon to go full-height
   - Click contract icon to return to 300px
3. **Event Interaction**: Click chevrons to expand/collapse sub-events
4. **Search & Filter**: Use controls to filter events by name, status, or type

### Technical Implementation
- **TraceWaterfall Class**: JavaScript class for managing trace events
- **Server Integration**: `/generate-trace-events` endpoint for LLM generation
- **Error Handling**: Graceful fallback to static events if API fails
- **Performance**: Efficient DOM updates and memory management

For detailed technical documentation, see [`docs/DEBUGGING_PANEL_README.md`](docs/DEBUGGING_PANEL_README.md).

## 📚 Documentation

All technical documentation and guides are organized in the `docs/` directory:

- **`docs/DEBUGGING_PANEL_README.md`** - Debugging panel implementation details
- **`docs/DEBUGGING_GUIDE.md`** - General debugging guidelines
- **`docs/IMAGE_DEBUGGING_GUIDE.md`** - Image debugging specific instructions
- **`docs/LAYOUT_CHANGELOG.md`** - Layout changes and version history
- **`docs/CHAT_SIMULATOR_README.md`** - Chat simulator functionality
- **`docs/CANVAS_FLOW_FIX.md`** - Canvas flow implementation fixes
- **`docs/PERFORMANCE_OPTIMIZATIONS.md`** - Performance optimization details
- **`docs/LAYOUT_DESIGN_GUIDE.md`** - Layout design principles and guidelines
- **`docs/EDITORJS_SANITIZE_FIX.md`** - Editor.js sanitization fixes
- **`docs/AGENT_INTENT_TEST_GUIDE.md`** - Agent intent testing guide
- **`docs/CANVAS_DEBUG_GUIDE.md`** - Canvas debugging instructions
- **`docs/CANVAS_MODIFICATION_TEST_GUIDE.md`** - Canvas modification testing

## 🛠️ Development

### Prerequisites
- **Python 3.6+**: Required for server functionality
- **Modern Browser**: Chrome, Firefox, Safari, or Edge with ES6+ support
- **Network Access**: For API integrations and external resources

### Installation

1. **Clone the repository**:
   ```bash
   git clone <repository-url>
   cd "NGA Demo"
   ```

2. **Install dependencies** (Python standard library only):
   ```bash
   # No external dependencies required
   # Python standard library modules are used
   ```

3. **Configure API keys** (recommended):
   ```bash
   # Option 1: Copy the example file and set your API key
   cp env.example .env
   # Edit .env and set your OPENAI_API_KEY
   
   # Option 2: Set environment variable directly
   export OPENAI_API_KEY="your-api-key-here"
   ```

### Running the Application

1. **Start the server**:
   ```bash
   python server.py
   ```

2. **Access the application**:
   ```
   http://localhost:3003
   ```

3. **Development mode**:
   - Server runs on port 3003 by default
   - Auto-reloads on file changes
   - CORS enabled for development

### Configuration

The application uses a centralized configuration system with environment variable support:

#### Configuration Files
- **`config.py`**: Server-side configuration with environment variable support
- **`config.js`**: Client-side configuration for HTML files
- **`env.example`**: Template file showing all available environment variables

#### Setting Up Configuration

1. **Copy the environment template**:
   ```bash
   cp env.example .env
   ```

2. **Edit the `.env` file** with your settings:
   ```bash
   # OpenAI API Configuration
   OPENAI_API_KEY=your_actual_api_key_here
   
   # Server Configuration
   PORT=3002
   HOST=
   
   # Model Configuration
   DEFAULT_MODEL=gpt-4o
   MAX_TOKENS=1024
   ```

3. **The application will automatically use environment variables** when available, falling back to defaults in the configuration files.

#### Environment Variables
- **`OPENAI_API_KEY`**: OpenAI API key for AI features (required for full functionality)
- **`PORT`**: Server port (default: 3002)
- **`HOST`**: Server host (default: empty for all interfaces)
- **`OPENAI_URL`**: OpenAI API endpoint (default: Salesforce internal gateway)
- **`DEFAULT_MODEL`**: AI model to use (default: gpt-4o)
- **`MAX_TOKENS`**: Maximum tokens for AI responses (default: 1024)
- **`DEFAULT_FILENAME`**: Default filename for agent scripts (default: af-script.yaml)
- **`CORS_ORIGIN`**: CORS origin setting (default: *)
- **`CORS_METHODS`**: Allowed CORS methods (default: POST, OPTIONS)
- **`CORS_HEADERS`**: Allowed CORS headers (default: Content-Type)

#### Configuration Priority
1. **Environment variables** (highest priority)
2. **Default values in config files** (fallback)
3. **Hardcoded values** (last resort)

#### Security Best Practices
- ✅ **Use environment variables** for production deployments
- ✅ **Never commit `.env` files** to version control
- ✅ **Use different API keys** for development and production
- ✅ **Rotate API keys** regularly

## 📁 File Structure

```
/
├── 📄 index.html              # Main application interface
├── 📄 server.py               # Python HTTP server with API endpoints
├── 📄 config.py               # Server-side configuration management
├── 📄 config.js               # Client-side configuration
├── 📄 env.example             # Environment variables template
├── 📄 README.md               # Main project documentation
├── 📄 requirements.txt        # Python dependencies (standard library only)
├── 📄 system_prompt.txt       # AI assistant system prompt
├── 📄 simulator_prompt.txt    # Simulator-specific AI prompt
├── 📄 af-script.yaml          # Agent configuration template
│
├── 📁 docs/                   # Technical documentation and guides
│   ├── DEBUGGING_PANEL_README.md
│   ├── DEBUGGING_GUIDE.md
│   ├── IMAGE_DEBUGGING_GUIDE.md
│   ├── LAYOUT_CHANGELOG.md
│   ├── CHAT_SIMULATOR_README.md
│   ├── CANVAS_FLOW_FIX.md
│   ├── PERFORMANCE_OPTIMIZATIONS.md
│   ├── LAYOUT_DESIGN_GUIDE.md
│   ├── EDITORJS_SANITIZE_FIX.md
│   ├── AGENT_INTENT_TEST_GUIDE.md
│   ├── CANVAS_DEBUG_GUIDE.md
│   ├── CANVAS_MODIFICATION_TEST_GUIDE.md
│   └── system_prompt_examples.md
│
├── 📁 img/                    # Visual assets
│   ├── 📁 Avatar/            # User and assistant avatars
│   ├── 📁 Standard Icons/    # SLDS standard icons
│   ├── 📁 Utility Icons/     # Utility and action icons
│   └── 📁 Action Icons/      # Action-specific icons
│
├── 📁 fonts/                  # Typography assets
│   └── 📁 Avant Garde/       # Custom fonts
│
└── 📁 slds-icons/            # Salesforce Lightning Design System icons
    ├── 📁 action/            # Action icons
    ├── 📁 standard/          # Standard icons
    ├── 📁 utility/           # Utility icons
    └── 📁 doctype/           # Document type icons
```

## 🔧 API Reference

### File Operations
- `POST /save-file`: Save configuration files with validation
- `GET /`: Serve static files and application interface

### AI Integration
- `POST /claude-api`: General AI assistant interactions
- `POST /simulator-api`: Agent simulation with conversation context
- `POST /api/generate-description`: Generate detailed descriptions
- `POST /api/generate-subtitle`: Generate concise subtitles
- `POST /generate-trace-events`: Generate debugging trace events using LLM

### Response Format
```json
{
  "status": "success",
  "content": "AI response content",
  "interaction_details": {
    "topic": "Order Management",
    "actions": ["Fetch Order", "Get User"],
    "variables": ["order_number", "email"],
    "retrieval": "Database Query",
    "output": "Text Response"
  }
}
```

## 🎨 Design System

### SLDS Integration
- **Native Components**: Built with Salesforce Lightning Design System
- **Consistent Styling**: Unified design language across all interfaces
- **Accessibility**: WCAG 2.1 AA compliant components
- **Responsive**: Mobile-first responsive design

### Custom Styling
- **slds-plus.css**: Extended SLDS styles for custom components
- **Typography**: Avant Garde font family for enhanced readability
- **Icons**: Comprehensive icon library with multiple formats

## 🚀 Performance Optimizations

### Frontend
- **Lazy Loading**: Icons and assets loaded on demand
- **Efficient DOM Updates**: Minimal re-renders and optimized event handling
- **Caching**: Browser caching for static assets
- **Code Splitting**: Modular JavaScript architecture

### Backend
- **Connection Pooling**: Efficient HTTP connection management
- **Error Handling**: Graceful error recovery and user feedback
- **CORS Management**: Proper cross-origin resource sharing
- **Memory Management**: Optimized for low memory footprint

## 🔒 Security

### API Security
- **CORS Configuration**: Proper cross-origin request handling
- **Input Validation**: Server-side validation for all inputs
- **Error Sanitization**: Safe error messages without sensitive data
- **API Key Management**: Secure API key handling with environment variables

### Data Protection
- **Local Storage**: No sensitive data stored in browser
- **Secure Communication**: HTTPS-ready server configuration
- **Input Sanitization**: XSS protection for user inputs

## 🤝 Contributing

### Development Guidelines
1. **Follow Architectural Principles**: Maintain DRY, single source of truth, and modular design
2. **Use SLDS Components**: Leverage existing Salesforce Lightning Design System
3. **Test Thoroughly**: Ensure tab switching and responsive behavior work correctly
4. **Document Changes**: Add inline comments and update documentation
5. **Performance First**: Optimize for speed and efficiency

### Code Standards
- **JavaScript**: ES6+ with modular architecture
- **Python**: PEP 8 compliant with type hints
- **HTML/CSS**: Semantic HTML with SLDS classes
- **Documentation**: Clear inline comments and README updates

### Testing
- **Manual Testing**: Test all tabs and responsive behavior
- **API Testing**: Verify all endpoints return expected responses
- **Cross-browser**: Test in Chrome, Firefox, Safari, and Edge
- **Mobile Testing**: Verify responsive design on mobile devices

## 📝 Changelog

### Recent Updates
- **🔧 Centralized Configuration**: Consolidated all API keys into centralized config files with environment variable support
- **📝 Enhanced Documentation**: Added comprehensive environment variable setup guide and configuration best practices
- **🔒 Security Improvements**: Implemented proper API key management with environment variable fallbacks
- **📁 Configuration Files**: Added `config.py`, `config.js`, and `env.example` for better configuration management
- **Documentation Reorganization**: Moved all technical docs to `docs/` directory for better organization
- **Repository Cleanup**: Removed 27 unused SVG files and 1 PNG file to reduce repository size
- **Enhanced README**: Added comprehensive Quick Start section and documentation navigation
- **Debugging Panel**: Added comprehensive trace waterfall with LLM-powered event generation
- **Enhanced Simulator**: Added conversation history and structured responses
- **Performance Optimizations**: Reduced redundant calculations and API calls
- **Better Error Handling**: Graceful fallbacks and user feedback

## 📄 License

This project is proprietary software. All rights reserved.

## 🆘 Support

For technical support or questions:
- Check the documentation in this README
- Review the technical guides in the `docs/` directory
- Test the simulator for behavior validation
- Verify API key configuration for AI features

## 🔄 Project Status

This project is **actively maintained** and regularly updated with:
- Performance improvements and optimizations
- Enhanced documentation and user guides
- Bug fixes and security updates
- New features and capabilities

---

**Built with ❤️ using Salesforce Lightning Design System and modern web technologies**
