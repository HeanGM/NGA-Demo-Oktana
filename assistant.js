// Assistant Panel JavaScript
class AssistantPanel {
    constructor() {
        this.messagesContainer = null;
        this.inputField = null;
        this.isProcessing = false;
        this.conversationHistory = [];
        this.pendingChanges = null;
        this.originalBlocks = null;
        this.currentStepCount = 0;
        this.totalStepsInSequence = 0;
        this.stepSequenceStartTime = null;
        this.stepMessageElements = [];
        this.hasCollapsed = false;
        this.init();
    }

    init() {
        // Wait for DOM to be ready
        if (document.readyState === 'loading') {
            document.addEventListener('DOMContentLoaded', () => this.setupEventListeners());
        } else {
            this.setupEventListeners();
        }
    }

    setupEventListeners() {
        this.messagesContainer = document.querySelector('.assistant-messages');
        this.inputField = document.querySelector('.assistant-composer .input-field');
        
        if (!this.messagesContainer || !this.inputField) {
            console.error('[ASSISTANT] Required elements not found');
            return;
        }

        // Handle Enter key press
        this.inputField.addEventListener('keydown', (e) => {
            if (e.key === 'Enter' && !e.shiftKey) {
                e.preventDefault();
                this.handleSendMessage();
            }
        });

        // Handle send button click
        const sendButton = document.querySelector('.assistant-composer .input-icon');
        if (sendButton) {
            sendButton.addEventListener('click', () => this.handleSendMessage());
        }

        console.log('[ASSISTANT] Event listeners set up successfully');
        
        // Initial scroll to bottom
        this.scrollToBottom();
        
        // Scroll to bottom on window resize
        window.addEventListener('resize', () => {
            setTimeout(() => this.scrollToBottom(), 100);
        });
    }

    async handleSendMessage() {
        if (this.isProcessing) {
            console.log('[ASSISTANT] Already processing a message');
            return;
        }

        const message = this.inputField.value.trim();
        if (!message) {
            console.log('[ASSISTANT] Empty message, ignoring');
            return;
        }

        console.log('[ASSISTANT] Sending message:', message);
        
        // Add user message to UI
        this.addMessage(message, 'user');
        
        // Clear input field
        this.inputField.value = '';
        
        // Check if this is a modification request (vs just a question)
        const isModificationRequest = await this.detectModificationRequest(message);
        
        if (isModificationRequest) {
        // Check if this is a canvas modification request first
        const isCanvasModification = await this.detectCanvasModification(message);
        
        if (isCanvasModification) {
                // For canvas modifications, show contextual step-based progress (handles LLM response internally)
                await this.showCanvasStepBasedProgress(message);
                return; // Exit early since canvas progress handles everything
        } else {
                // For regular modification requests, show step-based progress
                await this.showStepBasedProgress(message);
        }
        }
        // For simple questions, skip step-based progress and go straight to LLM response
        
        // Process with LLM
        this.isProcessing = true;
        try {
            const response = await this.generateLLMResponse(message);
            
            // Only add message if response is not null (canvas modifications handle their own messaging)
            if (response !== null) {
                this.addMessage(response, 'assistant');
            }
            
            // Collapse step sequence after the work is actually complete
            this.collapseStepSequenceIfExists();
        } catch (error) {
            console.error('[ASSISTANT] Error generating response:', error);
            
            // Provide more specific error messages for debugging
            let errorMessage = 'Sorry, I encountered an error while processing your request. Please try again.';
            if (error.message.includes('fetch')) {
                errorMessage = 'Unable to connect to the server. Please check if the server is running.';
            } else if (error.message.includes('HTTP')) {
                errorMessage = 'Server error occurred. Please try again later.';
            }
            
            this.addMessage(errorMessage, 'assistant');
        } finally {
            this.isProcessing = false;
        }
    }

    addMessage(content, sender) {
        const messageDiv = document.createElement('div');
        messageDiv.className = 'message';
        
        if (sender === 'user') {
            messageDiv.innerHTML = `
                <img class="message-avatar" src="img/Avatar/User.jpg" alt="User Avatar">
                <div class="message-content user-message">
                    ${this.escapeHtml(content)}
                </div>
            `;
        } else {
            messageDiv.innerHTML = `
                <img class="message-avatar" src="img/Avatar/Assistant.png" alt="Assistant Avatar">
                <div class="message-content assistant-message">
                    ${this.renderMarkdown(content)}
                </div>
            `;
        }
        
        this.messagesContainer.appendChild(messageDiv);
        this.scrollToBottom();
        
        // Ensure scroll happens after DOM update
        setTimeout(() => this.scrollToBottom(), 10);
        
        // Add to conversation history
            this.conversationHistory.push({
                role: sender === 'user' ? 'user' : 'assistant',
                content: content,
                timestamp: new Date().toISOString()
            });
        
        console.log('[ASSISTANT] Added message from', sender);
    }

    renderMarkdown(text) {
        // Escape HTML first to prevent XSS
        let html = this.escapeHtml(text);
        
        // Process headers first
        html = html.replace(/^### (.*$)/gm, '<h3>$1</h3>');
        html = html.replace(/^## (.*$)/gm, '<h2>$1</h2>');
        html = html.replace(/^# (.*$)/gm, '<h1>$1</h1>');
        
        // Split into lines for list processing
        const lines = html.split('\n');
        const processedLines = [];
        let inList = false;
        let listType = '';
        let listItems = [];
        
        for (let i = 0; i < lines.length; i++) {
            const line = lines[i].trim();
            
            // Skip empty lines
            if (!line) {
                // Close list if we were in one and hit an empty line
                if (inList && listItems.length > 0) {
                    processedLines.push(`<${listType}>${listItems.join('')}</${listType}>`);
                    listItems = [];
                    inList = false;
                }
                continue;
            }
            
            // Check for unordered list items
            const unorderedMatch = line.match(/^[-*+]\s+(.+)$/);
            // Check for ordered list items (1. 2. 3. etc.)
            const orderedMatch = line.match(/^\d+\.\s+(.+)$/);
            
            if (unorderedMatch || orderedMatch) {
                const match = unorderedMatch || orderedMatch;
                const content = match[1];
                const currentType = unorderedMatch ? 'ul' : 'ol';
                
                // If we're starting a new list or continuing the same type
                if (!inList || listType !== currentType) {
                    // Close previous list if exists
                    if (inList && listItems.length > 0) {
                        processedLines.push(`<${listType}>${listItems.join('')}</${listType}>`);
                        listItems = [];
                    }
                    inList = true;
                    listType = currentType;
                }
                
                // Process the list item content for inline markdown
                let processedContent = this.processInlineMarkdown(content);
                listItems.push(`<li>${processedContent}</li>`);
            } else {
                // Close list if we were in one
                if (inList && listItems.length > 0) {
                    processedLines.push(`<${listType}>${listItems.join('')}</${listType}>`);
                    listItems = [];
                    inList = false;
                }
                
                // Process regular line for inline markdown
                let processedLine = this.processInlineMarkdown(line);
                processedLines.push(processedLine);
            }
        }
        
        // Close any remaining list
        if (inList && listItems.length > 0) {
            processedLines.push(`<${listType}>${listItems.join('')}</${listType}>`);
        }
        
        // Join lines and clean up
        html = processedLines.join('\n');
        
        // Clean up excessive line breaks and unwanted <br> tags
        html = html.replace(/\n{3,}/g, '\n\n'); // Limit consecutive line breaks to 2
        html = html.replace(/\n/g, '<br>'); // Convert remaining line breaks to <br>
        
        // Remove <br> tags before and after lists
        html = html.replace(/(<br>\s*)(<[uo]l>)/g, '$2');
        html = html.replace(/(<\/[uo]l>)(\s*<br>)/g, '$1');
        
        // Remove <br> tags before and after headers
        html = html.replace(/(<br>\s*)(<h[1-6]>)/g, '$2');
        html = html.replace(/(<\/h[1-6]>)(\s*<br>)/g, '$1');
        
        // Clean up excessive <br> tags - limit to maximum of 2 consecutive
        html = html.replace(/(<br>\s*){3,}/g, '<br><br>');
        
        // Final cleanup: remove <br> tags that are immediately followed by list items
        html = html.replace(/<br>\s*<li>/g, '<li>');
        html = html.replace(/<\/li>\s*<br>/g, '</li>');
        
        return html;
    }

    processInlineMarkdown(text) {
        // Bold: **text** or __text__
        text = text.replace(/\*\*(.*?)\*\*/g, '<strong>$1</strong>');
        text = text.replace(/__(.*?)__/g, '<strong>$1</strong>');
        
        // Italic: *text* or _text_ (but not inside code blocks)
        text = text.replace(/(?<!`)\*(?!`)([^*`]+?)(?<!`)\*(?!`)/g, '<em>$1</em>');
        text = text.replace(/(?<!`)_(?!`)([^_`]+?)(?<!`)_(?!`)/g, '<em>$1</em>');
        
        // Inline code: `text`
        text = text.replace(/`([^`]+)`/g, '<code>$1</code>');
        
        // Links: [text](url)
        text = text.replace(/\[([^\]]+)\]\(([^)]+)\)/g, '<a href="$2" target="_blank" rel="noopener noreferrer">$1</a>');
        
        return text;
    }

    showTypingIndicator() {
        // Legacy method kept for compatibility - no longer shows hardcoded messages
        console.log('[ASSISTANT] Typing indicator requested but using step-based system instead');
    }

    // Removed: startLoadingMessageCycle - replaced with step-based system

    hideTypingIndicator() {
        // Legacy method kept for compatibility
        const typingIndicator = document.getElementById('typing-indicator');
        if (typingIndicator) {
            typingIndicator.remove();
            console.log('[ASSISTANT] Hidden typing indicator');
        }
    }

    // NEW STEP-BASED SYSTEM METHODS

    async showStepBasedProgress(userMessage) {
        try {
            console.log('[ASSISTANT] ===== STARTING STEP-BASED PROGRESS =====');
            
            // Step 1: Generate step breakdown via LLM
            const steps = await this.generateStepBreakdown(userMessage);
            
            if (!steps || steps.length === 0) {
                console.log('[ASSISTANT] No steps generated, falling back to simple message');
                this.initStepSequence(1);
                this.addStepMessage("I'm working on your request...");
                return;
            }

            // Step 2: Execute each step with LLM-generated messages (skip the last step)
            const stepsToShow = steps.slice(0, -1); // Remove the last step
            
            // Initialize step sequence tracking with the actual number of steps we'll show
            this.initStepSequence(stepsToShow.length);

            for (let i = 0; i < stepsToShow.length; i++) {
                const step = stepsToShow[i];
                console.log(`[ASSISTANT] Executing step ${i + 1}/${stepsToShow.length}: ${step.action}`);
                
                // Generate contextual step message via LLM
                const stepMessage = await this.generateStepMessage(step, userMessage, i + 1, stepsToShow.length);
                
                // Display the step message
                this.addStepMessage(stepMessage);
                
                // Random delay between steps for more natural feel
                if (i < stepsToShow.length - 1) {
                    const randomDelay = 500 + Math.random() * 1000; // 500ms to 1500ms
                    await this.delay(randomDelay);
                }
                    }
                    
                } catch (error) {
            console.error('[ASSISTANT] Error in step-based progress:', error);
            this.initStepSequence(1);
            this.addStepMessage("I'm working on your request...");
        }
    }

    async generateStepBreakdown(userMessage) {
        try {
            console.log('[ASSISTANT] Generating step breakdown for:', userMessage);
            
            const stepPrompt = `You are breaking down a user request into distinct, progressive steps that show clear thinking progression.

User request: "${userMessage}"

Each step should have a UNIQUE purpose and build on the previous one. Think like a real person working through this systematically.

For SIMPLE requests (like adding one thing, fixing one issue): Break it down into 2-3 steps.
For COMPLEX requests (like multiple changes, big features, or detailed work): Break it down into 3-5 steps.

Each step should be DISTINCTLY different:
- Step 1: Discovery/Assessment (what exists, what's the current state)
- Step 2: Analysis/Planning (what needs to change, why, how)
- Step 3: Design/Strategy (specific approach, structure, details)
- Step 4: Implementation (actual changes, additions, modifications)
- Step 5: Validation/Completion (testing, finalizing, confirming)

Respond with ONLY a JSON array in this exact format:
[
  {"action": "discover", "description": "what currently exists and needs to be understood"},
  {"action": "analyze", "description": "what needs to change and why"}, 
  {"action": "design", "description": "specific approach and structure for the changes"},
  {"action": "implement", "description": "actual changes, additions, or modifications"},
  {"action": "validate", "description": "testing, finalizing, or confirming the work"}
]

Use distinct actions that show clear progression: discover, analyze, examine, assess, plan, design, structure, implement, add, create, build, test, validate, confirm.

Examples:
SIMPLE (2-3 steps):
- For "Add site visit instructions": [{"action": "discover", "description": "existing site visit rules and current communication approach"}, {"action": "design", "description": "specific communication instructions for different site visit scenarios"}, {"action": "implement", "description": "new site visit communication rules into the system"}]

COMPLEX (4-5 steps):
- For "Add comprehensive project update system": [{"action": "discover", "description": "current project tracking and notification systems"}, {"action": "analyze", "description": "what types of updates clients need and when"}, {"action": "design", "description": "update triggers, timing, and communication structure"}, {"action": "implement", "description": "complete update system with all notification rules"}, {"action": "validate", "description": "test the system and ensure all scenarios are covered"}]`;

            const response = await fetch(CONFIG.OPENAI_URL, {
                method: 'POST',
                headers: { 
                    'Content-Type': 'application/json',
                    'Authorization': 'Bearer ' + CONFIG.OPENAI_API_KEY
                },
                body: JSON.stringify({
                    model: CONFIG.DEFAULT_MODEL,
                    messages: [
                        {
                            role: "system",
                            content: "You are a precise and helpful coding assistant for developers—respond with clean, correct, and minimal code or concise technical guidance. You are specifically helping with Agentforce Builder, a tool for creating and configuring AI agents. You help users with YAML configuration, agent development, troubleshooting, and best practices."
                        },
                        {
                            role: "user",
                            content: stepPrompt
                        }
                    ],
                    max_tokens: CONFIG.MAX_TOKENS
                })
            });

            if (!response.ok) {
                throw new Error(`HTTP error! status: ${response.status}`);
            }

                const data = await response.json();
            let content = data.choices[0].message.content.trim();
            
            // Strip markdown code blocks if present
            content = content.replace(/```(?:json)?\s*/, '').replace(/```\s*$/, '');
            
            const steps = JSON.parse(content);
            
            console.log('[ASSISTANT] Generated steps:', steps);
            return Array.isArray(steps) ? steps : [];
            
        } catch (error) {
            console.error('[ASSISTANT] Error generating step breakdown:', error);
            // Fallback steps
            return [
                {"action": "look", "description": "what we're working with"},
                {"action": "add", "description": "what you requested"}
            ];
        }
    }

    async generateStepMessage(step, userMessage, stepNumber, totalSteps, context = 'general') {
        try {
            console.log(`[ASSISTANT] Generating message for step ${stepNumber} (${context}):`, step);
            
            // Determine context-specific messaging
            const contextInfo = context === 'canvas' 
                ? 'canvas/Agentforce Builder modification'
                : 'general development task';
            
            const contextExamples = context === 'canvas' 
                ? [
                    "Checking what's already in place for site visits.",
                    "Need to add client communication guidance for the visit process.",
                    "Organizing this into clear step-by-step instructions.",
                    "Adding the new site visit instructions now.",
                    "Done! The agent now has complete site visit guidance."
                ]
                : [
                    "Looking at what's already implemented for construction updates.",
                    "Need triggers for timeline questions and status requests.",
                    "Designing this to cover schedule changes and delays.",
                    "Adding the new construction update rules now.",
                    "Perfect! The agent will now handle construction inquiries automatically."
                ];
            
            const messagePrompt = `You are an AI assistant providing a brief, helpful progress update to the user.

Context:
- User request: "${userMessage}"
- This is a ${contextInfo}
- Current step (${stepNumber}/${totalSteps}): ${step.action} - ${step.description}
- This is a progress update, not the final response

Generate a brief, concise message (1 short sentence) that shows your thinking progression.

CRITICAL: Each step must be UNIQUELY different and show clear progression. Keep messages SHORT and VARIED:
- Step 1 (discover): What you're checking/looking at
- Step 2 (analyze): What you found that needs to change
- Step 3 (design): How you're organizing/structuring it
- Step 4 (implement): What you're actually doing now
- Step 5 (validate): Confirmation it's working

Use different action words and avoid repetition. Be specific but concise.

Examples of GOOD varied stream-of-consciousness thinking:
${contextExamples.map(ex => `- "${ex}"`).join('\n')}

AVOID repetitive phrases like:
- "Let's find where...", "Let's pinpoint where...", "Finding the best spot..."
- "smoothly", "properly", "effectively", "ensuring they"
- "integrate smoothly", "flow smoothly"  
- "I'm currently", "This involves"
- Any phrase that sounds like a status report
- Repeating the same action words (check, look, find) across steps

Respond with ONLY the message text, no quotes, no quotation marks, and no formatting.`;

            const response = await fetch(CONFIG.OPENAI_URL, {
                method: 'POST',
                headers: { 
                    'Content-Type': 'application/json',
                    'Authorization': 'Bearer ' + CONFIG.OPENAI_API_KEY
                },
                body: JSON.stringify({
                    model: CONFIG.DEFAULT_MODEL,
                    messages: [
                        {
                            role: "system",
                            content: "You are a precise and helpful coding assistant for developers—respond with clean, correct, and minimal code or concise technical guidance. You are specifically helping with Agentforce Builder, a tool for creating and configuring AI agents. You help users with YAML configuration, agent development, troubleshooting, and best practices."
                        },
                        {
                            role: "user",
                            content: messagePrompt
                        }
                    ],
                    max_tokens: CONFIG.MAX_TOKENS
                })
            });

            if (!response.ok) {
                throw new Error(`HTTP error! status: ${response.status}`);
            }

                const data = await response.json();
            return data.choices[0].message.content.trim();
            
        } catch (error) {
            console.error('[ASSISTANT] Error generating step message:', error);
            // Fallback message
            return `I'm ${step.action === 'look' ? 'looking at' : step.action === 'check' ? 'checking' : step.action === 'plan' ? 'planning' : step.action === 'add' ? 'adding' : 'working on'} ${step.description}...`;
        }
    }

    initStepSequence(totalSteps) {
        this.currentStepCount = 0;
        this.totalStepsInSequence = totalSteps;
        this.stepSequenceStartTime = Date.now();
        this.stepMessageElements = [];
        this.hasCollapsed = false;
        console.log('[ASSISTANT] Initialized step sequence with', totalSteps, 'steps');
    }

    addStepMessage(content) {
        this.currentStepCount++;
        
        const messageDiv = document.createElement('div');
        let messageClasses = 'message';
        
        // Determine step position in sequence
        if (this.currentStepCount === 1) {
            // First step message - show avatar
            messageClasses += ' step-first';
        } else {
            // Continuation step - hide avatar and adjust spacing
            messageClasses += ' step-continuation';
        }
        
        // Add last step class if this is the final step
        if (this.currentStepCount === this.totalStepsInSequence) {
            messageClasses += ' step-last';
        }
        
        messageDiv.className = messageClasses;
        
        messageDiv.innerHTML = `
            <img class="message-avatar" src="img/Avatar/Assistant.png" alt="Assistant Avatar">
            <div class="message-content assistant-step">
                ${this.escapeHtml(content)}
            </div>
        `;
        
        this.messagesContainer.appendChild(messageDiv);
        this.stepMessageElements.push(messageDiv);
        this.scrollToBottom();
        
        // Ensure scroll happens after DOM update
        setTimeout(() => this.scrollToBottom(), 10);
        
        console.log('[ASSISTANT] Added step message', this.currentStepCount + '/' + this.totalStepsInSequence + ':', content);
    }

    collapseStepSequenceIfExists() {
        // Only collapse if we have step messages and work was done via step system
        // Also check if we haven't already collapsed this sequence
        if (this.stepMessageElements && this.stepMessageElements.length > 0 && !this.hasCollapsed) {
            this.hasCollapsed = true;
            setTimeout(() => this.collapseStepSequence(), 800);
        }
    }

    collapseStepSequence() {
        if (!this.stepMessageElements || this.stepMessageElements.length === 0) {
            return;
        }

        // Calculate duration
        const duration = Math.round((Date.now() - this.stepSequenceStartTime) / 1000);
        
        // Capture the insertion point BEFORE moving any elements
        const firstStepElement = this.stepMessageElements[0];
        const parentContainer = firstStepElement.parentNode;
        const insertionPoint = firstStepElement;
        
        // Create summary element (start collapsed)
        const summaryDiv = document.createElement('div');
        summaryDiv.className = 'step-summary';
        summaryDiv.innerHTML = `
            <img class="step-summary-icon" src="img/Utility Icons/C/chevronright - grey.svg" alt="Expand">
            <span>Worked for ${duration}s</span>
        `;

        // Create container for step details (initially hidden)
        const detailsDiv = document.createElement('div');
        detailsDiv.className = 'step-details';
        
        // Insert summary and details containers at the insertion point
        parentContainer.insertBefore(summaryDiv, insertionPoint);
        parentContainer.insertBefore(detailsDiv, insertionPoint);
        
        // Now move all step messages into the details container
        this.stepMessageElements.forEach(element => {
            detailsDiv.appendChild(element);
        });

        // Add click handler for expand/collapse
        summaryDiv.addEventListener('click', () => this.toggleStepDetails(summaryDiv, detailsDiv));

        console.log('[ASSISTANT] Collapsed step sequence after', duration, 'seconds');
        this.scrollToBottom();
    }

    toggleStepDetails(summaryDiv, detailsDiv) {
        const isExpanded = detailsDiv.classList.contains('expanded');
        const icon = summaryDiv.querySelector('.step-summary-icon');
        
        if (isExpanded) {
            // Collapse
            summaryDiv.classList.remove('expanded');
            detailsDiv.classList.remove('expanded');
            icon.src = 'img/Utility Icons/C/chevronright - grey.svg';
            icon.alt = 'Expand';
        } else {
            // Expand
            summaryDiv.classList.add('expanded');
            detailsDiv.classList.add('expanded');
            icon.src = 'img/Utility Icons/C/chevrondown - grey.svg';
            icon.alt = 'Collapse';
        }
        
        // Scroll to keep summary in view
        setTimeout(() => this.scrollToBottom(), 10);
    }

    async showCanvasStepBasedProgress(userMessage) {
        try {
            console.log('[ASSISTANT] ===== STARTING CANVAS STEP-BASED PROGRESS =====');
            
            // Generate canvas-specific steps
            const steps = await this.generateCanvasStepBreakdown(userMessage);
            
            if (!steps || steps.length === 0) {
                console.log('[ASSISTANT] No canvas steps generated, using fallback');
                this.initStepSequence(1);
                this.addStepMessage("I'm analyzing your canvas modification request...");
                return;
            }

            // Execute each step with canvas-aware messages (skip the last step)
            const stepsToShow = steps.slice(0, -1); // Remove the last step
            
            // Initialize step sequence tracking with the actual number of steps we'll show
            this.initStepSequence(stepsToShow.length);
            for (let i = 0; i < stepsToShow.length; i++) {
                const step = stepsToShow[i];
                console.log(`[ASSISTANT] Executing canvas step ${i + 1}/${stepsToShow.length}: ${step.action}`);
                
                // Generate contextual canvas step message via LLM
                const stepMessage = await this.generateStepMessage(step, userMessage, i + 1, stepsToShow.length, 'canvas');
                
                // Display the step message
                this.addStepMessage(stepMessage);
                
                // Random delay between steps for more natural feel
                if (i < stepsToShow.length - 1) {
                    const randomDelay = 500 + Math.random() * 1000; // 500ms to 1500ms
                    await this.delay(randomDelay);
                }
            }
            
            // Start LLM response immediately after step messages complete
            console.log('[ASSISTANT] Step messages complete, starting LLM response immediately');
            this.isProcessing = true;
            try {
                const response = await this.generateLLMResponse(userMessage);
                
                // Only add message if response is not null (canvas modifications handle their own messaging)
                if (response !== null) {
                    this.addMessage(response, 'assistant');
                }
                
                // Collapse step sequence after the work is actually complete
                this.collapseStepSequenceIfExists();
            } catch (error) {
                console.error('[ASSISTANT] Error generating LLM response after steps:', error);
                this.addMessage("I've completed the analysis. Let me know if you need any adjustments!", 'assistant');
                this.collapseStepSequenceIfExists();
            } finally {
                // Always reset processing flag
                this.isProcessing = false;
            }
            
        } catch (error) {
            console.error('[ASSISTANT] Error in canvas step-based progress:', error);
            this.initStepSequence(1);
            this.addStepMessage("I'm working on your canvas changes...");
            this.isProcessing = false; // Reset processing flag on error
        }
    }

    async generateCanvasStepBreakdown(userMessage) {
        try {
            console.log('[ASSISTANT] Generating canvas step breakdown for:', userMessage);
            
            const canvasStepPrompt = `You are breaking down a canvas modification request into distinct, progressive steps that show clear thinking progression.

User request: "${userMessage}"

This is about modifying Agentforce Builder Editor.js canvas blocks. Each step should have a UNIQUE purpose and build on the previous one.

For SIMPLE canvas requests (like adding one section, changing one rule): Break it down into 2-3 steps.
For COMPLEX canvas requests (like multiple sections, restructuring, or detailed configurations): Break it down into 3-5 steps.

Each step should be DISTINCTLY different:
- Step 1: Discovery/Assessment (what exists on the canvas, current structure)
- Step 2: Analysis/Planning (what needs to change, where it should go)
- Step 3: Design/Strategy (specific canvas structure, placement, organization)
- Step 4: Implementation (actual canvas modifications, additions)
- Step 5: Validation/Completion (testing canvas flow, finalizing structure)

Respond with ONLY a JSON array in this exact format:
[
  {"action": "discover", "description": "current canvas structure and existing content"},
  {"action": "analyze", "description": "what needs to change and optimal placement strategy"}, 
  {"action": "design", "description": "specific canvas organization and content structure"},
  {"action": "implement", "description": "actual canvas modifications and additions"},
  {"action": "validate", "description": "test canvas flow and ensure proper integration"}
]

Use distinct actions that show clear progression: discover, analyze, examine, assess, plan, design, structure, implement, add, create, build, test, validate, confirm.

Examples:
SIMPLE canvas changes (2-3 steps):
- For "Add site visit communication instructions": [{"action": "discover", "description": "existing site visit sections and current communication rules on canvas"}, {"action": "design", "description": "specific communication instructions for different site visit scenarios"}, {"action": "implement", "description": "new site visit communication rules into the appropriate canvas section"}]

COMPLEX canvas changes (4-5 steps):
- For "Restructure agent with multiple communication flows": [{"action": "discover", "description": "current canvas structure and all existing communication sections"}, {"action": "analyze", "description": "communication gaps and optimal flow organization"}, {"action": "design", "description": "new canvas structure with logical communication flow placement"}, {"action": "implement", "description": "restructured canvas with all new communication sections and rules"}, {"action": "validate", "description": "test canvas flow and ensure all communication paths work properly"}]`;

            const response = await fetch(CONFIG.OPENAI_URL, {
                method: 'POST',
                headers: { 
                    'Content-Type': 'application/json',
                    'Authorization': 'Bearer ' + CONFIG.OPENAI_API_KEY
                },
                body: JSON.stringify({
                    model: CONFIG.DEFAULT_MODEL,
                    messages: [
                        {
                            role: "system",
                            content: "You are a precise and helpful coding assistant for developers—respond with clean, correct, and minimal code or concise technical guidance. You are specifically helping with Agentforce Builder, a tool for creating and configuring AI agents. You help users with YAML configuration, agent development, troubleshooting, and best practices."
                        },
                        {
                            role: "user",
                            content: canvasStepPrompt
                        }
                    ],
                    max_tokens: CONFIG.MAX_TOKENS
                })
            });

            if (!response.ok) {
                throw new Error(`HTTP error! status: ${response.status}`);
            }

            const data = await response.json();
            let content = data.choices[0].message.content.trim();
            
            // Strip markdown code blocks if present
            content = content.replace(/```(?:json)?\s*/, '').replace(/```\s*$/, '');
            
            const steps = JSON.parse(content);
            
            console.log('[ASSISTANT] Generated canvas steps:', steps);
            return Array.isArray(steps) ? steps : [];
            
        } catch (error) {
            console.error('[ASSISTANT] Error generating canvas step breakdown:', error);
            // Fallback canvas steps
            return [
                {"action": "look", "description": "current canvas setup"},
                {"action": "add", "description": "your requested changes"}
            ];
        }
    }


    summarizeConversationHistory() {
        if (this.conversationHistory.length === 0) {
            return '';
        }
        
        const summary = this.conversationHistory.map(msg => {
            const role = msg.role === 'user' ? 'User' : 'Assistant';
            return `${role}: ${msg.content}`;
        }).join('\n');
        
        return `Previous conversation:\n${summary}\n\nCurrent user message: `;
    }

    async showCanvasModificationProgress(userMessage) {
        // Legacy method - redirects to new step-based system
        console.log('[ASSISTANT] Legacy canvas progress method called, redirecting to step-based system');
        await this.showCanvasStepBasedProgress(userMessage);
    }

    analyzeCanvasContent(canvasContent, userMessage) {
        const blocks = canvasContent.blocks || [];
        const analysis = {
            hasInstructions: false,
            hasActions: false,
            hasTopics: false,
            instructionCount: 0,
            actionCount: 0,
            topicCount: 0,
            contentTypes: []
        };
        
        blocks.forEach(block => {
            if (block.type === 'list' && block.data && block.data.items) {
                analysis.hasInstructions = true;
                analysis.instructionCount += block.data.items.length;
                
                // Check for specific content types
                block.data.items.forEach(item => {
                    if (item.content) {
                        const content = item.content.toLowerCase();
                        if (content.includes('action') || content.includes('get_') || content.includes('schedule_')) {
                            analysis.hasActions = true;
                            analysis.actionCount++;
                        }
                        if (content.includes('topic') || content.includes('construction') || content.includes('design')) {
                            analysis.hasTopics = true;
                            analysis.topicCount++;
                        }
                    }
                });
            }
        });
        
        return analysis;
    }

    // Removed: generateContextualProgressMessage - replaced with LLM-generated step messages

    // Removed: createProgressMessage, updateProgressMessage, cycleProgressMessages, removeProgressMessage - replaced with step-based system

    delay(ms) {
        return new Promise(resolve => setTimeout(resolve, ms));
    }

    async generateLLMResponse(userMessage) {
        try {
            console.log('[ASSISTANT] ===== STARTING LLM REQUEST =====');
            console.log('[ASSISTANT] User message:', userMessage);
            
            // Check if this is a canvas modification request
            const isCanvasModification = await this.detectCanvasModification(userMessage);
            console.log('[ASSISTANT] Canvas modification detected:', isCanvasModification);
            
            let fullMessage;
            if (isCanvasModification) {
                console.log('[ASSISTANT] Detected canvas modification request');
                const canvasContent = await this.getCanvasContent();
                if (canvasContent) {
                    console.log('[ASSISTANT] Retrieved canvas content:', {
                        blockCount: canvasContent.blocks?.length || 0,
                        blocks: canvasContent.blocks
                    });
                    this.originalBlocks = canvasContent.blocks;
                    fullMessage = this.buildCanvasModificationPrompt(userMessage, canvasContent);
                    console.log('[ASSISTANT] Built canvas modification prompt, length:', fullMessage.length);
                } else {
                    console.log('[ASSISTANT] No canvas content found, using conversation summary');
                    fullMessage = this.summarizeConversationHistory() + userMessage;
                }
            } else {
                // Create conversation context
                const conversationSummary = this.summarizeConversationHistory();
                fullMessage = conversationSummary + userMessage;
                console.log('[ASSISTANT] Using conversation summary, total length:', fullMessage.length);
            }
            
            console.log('[ASSISTANT] Making request to LLM gateway:', CONFIG.OPENAI_URL);
            console.log('[ASSISTANT] Request payload:', {
                messageLength: fullMessage.length,
                isCanvasModification: isCanvasModification,
                messagePreview: fullMessage.substring(0, 200) + (fullMessage.length > 200 ? '...' : '')
            });
            
            const response = await fetch(CONFIG.OPENAI_URL, {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    'Authorization': 'Bearer ' + CONFIG.OPENAI_API_KEY
                },
                body: JSON.stringify({
                    model: CONFIG.DEFAULT_MODEL,
                    messages: [
                        {
                            role: "system",
                            content: "You are a precise and helpful coding assistant for developers—respond with clean, correct, and minimal code or concise technical guidance. You are specifically helping with Agentforce Builder, a tool for creating and configuring AI agents. You help users with YAML configuration, agent development, troubleshooting, and best practices."
                        },
                        {
                            role: "user",
                            content: fullMessage
                        }
                    ],
                    max_tokens: CONFIG.MAX_TOKENS
                })
            });

            console.log('[ASSISTANT] Response status:', response.status);
            if (!response.ok) {
                throw new Error(`HTTP error! status: ${response.status}`);
            }

            const data = await response.json();
            console.log('[ASSISTANT] ===== LLM RESPONSE RECEIVED =====');
            console.log('[ASSISTANT] Server response keys:', Object.keys(data));
            console.log('[ASSISTANT] Response content length:', data.choices[0].message.content?.length || 0);
            console.log('[ASSISTANT] Has modifiedBlocks:', !!data.modifiedBlocks);
            if (data.modifiedBlocks) {
                console.log('[ASSISTANT] Modified blocks structure:', {
                    hasBlocks: !!data.modifiedBlocks.blocks,
                    blockCount: data.modifiedBlocks.blocks?.length || 0
                });
            }
            
            if (data.choices[0].message.content) {
                let content = data.choices[0].message.content.trim();
                
                // If this was a canvas modification request, check for modified blocks
                if (isCanvasModification) {
                    console.log('[ASSISTANT] ===== PROCESSING CANVAS MODIFICATION RESPONSE =====');
                    if (data.modifiedBlocks) {
                        console.log('[ASSISTANT] Found modified blocks in server response');
                        console.log('[ASSISTANT] Modified blocks data:', JSON.stringify(data.modifiedBlocks, null, 2));
                        
                        // Extract only the summary part (before MODIFIED_BLOCKS:)
                        const summaryMatch = content.match(/^([\s\S]*?)(?:MODIFIED_BLOCKS:|```)/);
                        const summaryContent = summaryMatch ? summaryMatch[1].trim() : content;
                        
                        console.log('[ASSISTANT] Extracted summary content:', summaryContent);
                        console.log('[ASSISTANT] Summary length:', summaryContent.length);
                        
                        // Debug: Check for img tags in the server response
                        console.log('[ASSISTANT] Debugging img tags in server response:');
                        if (data.modifiedBlocks && data.modifiedBlocks.blocks) {
                            data.modifiedBlocks.blocks.forEach((block, index) => {
                                if (block.type === 'list' && block.data && block.data.items) {
                                    block.data.items.forEach((item, itemIndex) => {
                                        if (item.content && item.content.includes('<img')) {
                                            console.log(`[ASSISTANT] Server response - Block ${index}, Item ${itemIndex} has img tags:`, item.content);
                                        }
                                        if (item.items) {
                                            item.items.forEach((subItem, subIndex) => {
                                                if (subItem.content && subItem.content.includes('<img')) {
                                                    console.log(`[ASSISTANT] Server response - Block ${index}, Item ${itemIndex}, SubItem ${subIndex} has img tags:`, subItem.content);
                                                }
                                            });
                                        }
                                    });
                                }
                            });
                        }
                        
                        console.log('[ASSISTANT] Calling handleCanvasModificationResponse with modified blocks');
                        await this.handleCanvasModificationResponse(data.modifiedBlocks, summaryContent);
                        console.log('[ASSISTANT] Canvas modification response handled successfully');
                        return null; // Don't return content - handleCanvasModificationResponse already added the message
                    } else {
                        console.log('[ASSISTANT] Canvas modification request but no modified blocks found in response');
                        console.log('[ASSISTANT] Response data keys:', Object.keys(data));
                        console.log('[ASSISTANT] Full response data:', data);
                        
                        // Extract summary and try to parse JSON manually from response  
                        const summaryMatch = content.match(/^([\s\S]*?)(?:MODIFIED_BLOCKS:|```)/);
                        const summaryContent = summaryMatch ? summaryMatch[1].trim() : content;
                        console.log('[ASSISTANT] Extracted summary content:', JSON.parse(data.choices[0].message.content.replaceAll('```json','').replaceAll('```', '')).updates[0].updatedContent);
                        
                        // Try to extract JSON manually from the content
                        console.log('[ASSISTANT] Attempting manual JSON extraction from content...');
                        const manuallyExtracted = this.extractJSONFromContent(content);
                        if (manuallyExtracted) {
                            console.log('[ASSISTANT] Successfully extracted JSON manually:', manuallyExtracted);
                            await this.handleCanvasModificationResponse(manuallyExtracted, summaryContent);
                            return null; // Don't return content - handleCanvasModificationResponse already added the message
                        } else {
                            // Still treat as canvas modification and show buttons, but without diff
                            await this.addMessageWithCanvasActions(summaryContent);
                            // Collapse step sequence after canvas work is complete
                            this.collapseStepSequenceIfExists();
                            return null; // Don't return content - addMessageWithCanvasActions already added the message
                        }
                    }
                } else {
                    return content;
                }
            } else if (data.error) {
                throw new Error(data.error);
            } else {
                throw new Error('Invalid response format from server');
            }

        } catch (error) {
            console.error('[ASSISTANT] Error calling server:', error);
            throw error;
        }
    }

    scrollToBottom() {
        // Scroll the assistant-content container to the bottom
        const assistantContent = document.querySelector('.assistant-content');
        if (assistantContent) {
            assistantContent.scrollTop = assistantContent.scrollHeight;
        }
    }

    escapeHtml(text) {
        const div = document.createElement('div');
        div.textContent = text;
        return div.innerHTML;
    }

    // Request type detection methods
    async detectModificationRequest(userMessage) {
        const lowerMessage = userMessage.toLowerCase();
        
        // Check for modification/action keywords
        const modificationKeywords = [
            'add', 'remove', 'modify', 'change', 'update', 'create', 'delete', 'insert', 'edit',
            'replace', 'set', 'make', 'build', 'fix', 'configure', 'install', 'setup',
            'include', 'exclude', 'enable', 'disable', 'turn on', 'turn off'
        ];
        
        // Check for question-only patterns (these should NOT show steps)
        const questionPatterns = [
            'what', 'how', 'why', 'when', 'where', 'who', 'can you', 'do you',
            'tell me', 'explain', 'describe', 'show me', 'list', 'what are',
            'what does', 'what is', 'how does', 'help me understand'
        ];
        
        const hasModificationKeyword = modificationKeywords.some(keyword => lowerMessage.includes(keyword));
        const isQuestionOnly = questionPatterns.some(pattern => lowerMessage.includes(pattern)) && !hasModificationKeyword;
        
        console.log('[ASSISTANT] Modification detection:', {
            userMessage,
            hasModificationKeyword,
            isQuestionOnly,
            result: hasModificationKeyword && !isQuestionOnly
        });
        
        return hasModificationKeyword && !isQuestionOnly;
    }

    // Canvas modification detection and handling methods
    async detectCanvasModification(userMessage) {
        const lowerMessage = userMessage.toLowerCase();
        
        // Check if the topic-1 canvas is currently active
        const homeConstructionContent = document.getElementById('topic-1-content');
        const homeConstructionTab = document.getElementById('topic-1-tab');
        
        // More robust detection of active home construction tab
        const isHomeConstructionActive = 
            (homeConstructionContent && homeConstructionContent.classList.contains('active')) ||
            (homeConstructionTab && homeConstructionTab.classList.contains('active')) ||
            (homeConstructionContent && homeConstructionContent.style.display === 'block');
            
        console.log('[ASSISTANT] Home construction active check:', {
            contentHasActive: homeConstructionContent?.classList.contains('active'),
            tabHasActive: homeConstructionTab?.classList.contains('active'),
            contentDisplayBlock: homeConstructionContent?.style.display === 'block',
            isHomeConstructionActive
        });

        // Check if the topic-2 canvas is currently active
        const designCenterContent = document.getElementById('topic-2-content');
        const designCenterTab = document.getElementById('topic-2-tab');
        
        // More robust detection of active design center tab
        const isDesignCenterActive = 
            (designCenterContent && designCenterContent.classList.contains('active')) ||
            (designCenterTab && designCenterTab.classList.contains('active')) ||
            (designCenterContent && designCenterContent.style.display === 'block');
            
        console.log('[ASSISTANT] Design center active check:', {
            contentHasActive: designCenterContent?.classList.contains('active'),
            tabHasActive: designCenterTab?.classList.contains('active'),
            contentDisplayBlock: designCenterContent?.style.display === 'block',
            isDesignCenterActive
        });
        
        // Allow manual override for testing - if user explicitly mentions home construction or design center context
        const homeConstructionMentioned = lowerMessage.includes('home construction') || 
                                         lowerMessage.includes('construction') ||
                                         lowerMessage.includes('building') ||
                                         lowerMessage.includes('progress') ||
                                         lowerMessage.includes('site visit') ||
                                         lowerMessage.includes('agent') ||
                                         lowerMessage.includes('assistance') ||
                                         lowerMessage.includes('service');
        
        const designCenterMentioned = lowerMessage.includes('design center') ||
                                     lowerMessage.includes('design') ||
                                     lowerMessage.includes('upgrade') ||
                                     lowerMessage.includes('appointment') ||
                                     lowerMessage.includes('customization');
        
        if (!isHomeConstructionActive && !isDesignCenterActive && !homeConstructionMentioned && !designCenterMentioned) {
            console.log('[ASSISTANT] No topic canvas active and no relevant context mentioned, skipping canvas modification');
            return false;
        }
        
        if (!isHomeConstructionActive && !isDesignCenterActive && (homeConstructionMentioned || designCenterMentioned)) {
            console.log('[ASSISTANT] No topic canvas active but relevant context mentioned, proceeding with detection');
        }

        // Enhanced keyword detection for canvas modifications
        const modificationKeywords = [
            // Basic modification actions
            'add', 'remove', 'modify', 'change', 'update', 'require', 'include', 
            'delete', 'insert', 'create', 'edit', 'replace', 'set', 'make sure',
            'ensure', 'specify', 'mention', 'note', 'clarify', 'explain',
            
            // Agent-focused modification phrases
            'i want the agent to', 'the agent should', 'make it so that the agent',
            'have the agent', 'configure the agent to', 'set the agent to',
            'agent needs to', 'agent must', 'agent will', 'agent can',
            'make the agent', 'tell the agent to', 'instruct the agent to',
            
            // Business process keywords
            'room service', 'housekeeping', 'guest', 'alcohol', 'ID', 'verification',
            'when ordering', 'policy', 'rule', 'check', 'confirm', 'procedure',
            'process', 'workflow', 'step', 'instruction', 'guideline',
            
            // Action triggers
            'whenever', 'always', 'never', 'if', 'when', 'should', 'must',
            'needs to', 'has to', 'required to', 'supposed to'
        ];
        
        const hasKeyword = modificationKeywords.some(keyword => lowerMessage.includes(keyword));
        
        console.log('[ASSISTANT] Canvas modification detection:', {
            userMessage: userMessage,
            hasKeyword,
            matchedKeywords: modificationKeywords.filter(keyword => lowerMessage.includes(keyword))
        });
        
        return hasKeyword;
    }

    async getCanvasContent() {
        try {
            console.log('[ASSISTANT] ===== GETTING CANVAS CONTENT =====');
            // First try to get active topic content
            let activeContent = document.getElementById('topic-1-content');
            let activeTab = document.getElementById('topic-1-tab');
            
            // Check if Design Center is active instead
            const designCenterContent = document.getElementById('topic-2-content');
            const designCenterTab = document.getElementById('topic-2-tab');
            
            if (designCenterContent && designCenterTab && 
                (designCenterContent.classList.contains('active') || 
                 designCenterTab.classList.contains('active') ||
                 designCenterContent.style.display === 'block')) {
                console.log('[ASSISTANT] Design Center is active, using topic-2 content');
                activeContent = designCenterContent;
                activeTab = designCenterTab;
            } else {
                console.log('[ASSISTANT] Home Construction is active, using topic-1 content');
            }
            
            // Fallback: try to find any iframe that might contain topic content
            if (!activeContent) {
                console.log('[ASSISTANT] Active topic content not found, searching for iframes...');
                const allIframes = document.querySelectorAll('iframe');
                console.log('[ASSISTANT] Found iframes:', allIframes.length);
                for (let iframe of allIframes) {
                    if (iframe.src && (iframe.src.includes('topic-1.html') || iframe.src.includes('topic-2.html'))) {
                        console.log('[ASSISTANT] Found topic iframe:', iframe.src);
                        activeContent = iframe.parentElement;
                        break;
                    }
                }
            } else {
                console.log('[ASSISTANT] Found active topic content element');
            }
            
            if (!activeContent) {
                console.log('[ASSISTANT] Active topic content not found');
                return null;
            }

            const iframe = activeContent.querySelector('iframe') || 
                          (activeContent.tagName === 'IFRAME' ? activeContent : null);
            
            if (!iframe) {
                console.log('[ASSISTANT] Active topic iframe not found');
                return null;
            }

            // Wait for iframe to be ready
            if (!iframe.contentWindow) {
                console.log('[ASSISTANT] Iframe content window not ready, waiting...');
                await new Promise(resolve => setTimeout(resolve, 1000));
            }

            if (!iframe.contentWindow) {
                console.log('[ASSISTANT] Iframe still not ready after waiting');
                return null;
            }

            // Access the canvas mode from the iframe
            let canvasMode = iframe.contentWindow.canvasMode;
            
            // Wait for canvas mode to be available
            if (!canvasMode) {
                console.log('[ASSISTANT] Canvas mode not found, waiting for initialization...');
                for (let i = 0; i < 5; i++) {
                    await new Promise(resolve => setTimeout(resolve, 500));
                    canvasMode = iframe.contentWindow.canvasMode;
                    if (canvasMode) {
                        console.log('[ASSISTANT] Canvas mode found after waiting, iteration:', i + 1);
                        break;
                    }
                }
            }
            
            if (!canvasMode) {
                console.log('[ASSISTANT] Canvas mode still not found after waiting');
                return null;
            }

            console.log('[ASSISTANT] Canvas mode found, getting content from Editor.js');

            // Get content from the actual Editor.js instance (current state), not the static data
            const content = await canvasMode.getContent();
            console.log('[ASSISTANT] Retrieved current canvas content from Editor.js:', {
                mode: content.mode,
                hasContent: !!content.content,
                hasBlocks: !!content.content?.blocks,
                blockCount: content.content?.blocks?.length || 0,
                content: content.content
            });
            
            // This should contain the actual blocks as they appear in the editor currently
            return content.content;
        } catch (error) {
            console.error('[ASSISTANT] Error getting canvas content:', error);
            return null;
        }
    }

    buildCanvasModificationPrompt(userMessage, canvasContent) {
        const prompt = `
# Identity

You are an AI-powered assistant helping Salesforce customers build agents within "Agentforce", Salesforce's all-inclusive agentic platform.

Specifically, you are part of Salesforce's "Agentforce Builder" product, where users (Salesforce customers) can create their own AI Agents for external customer support or internal employee assistance. In this window, the user can directly edit the AFScript by using the code editor themselves, can ask you to update the AFScript.

AI Agents in the Agent Authoring platform are defined using a purpose-built language within Agentforce called AFScript ("AgentForce Script").

# AFScript (Agentforce Script) Specification

Agentforce Agents are defined using a high-level programming language developed by Salesforce called AFScript. The main goal of AFScript is to enable deterministic control over agents at scale, offering a structured approach where customers can explicitly define agent behavior instead of relying heavily on natural language instructions alone. This approach aims to provide scripted agents that follow explicit, repeatable logic, making them more debuggable, versionable, and maintainable.

The primary construct of AFScript is a "block". A script will have these global blocks: system (required), config (required), variables (optional). Each script will also have multiple topic blocks.

## Structure

- Structure of the script is defined using indentation and colons, similarly to Python and YAML. Every block definition is followed by a subsequent indentation level.
- Single line comments in AFScript are prefixed with \`#\`, just like in Python. Multi-line comments are not supported.
- Conditionals are supported with if-else blocks.
- Support exists for simple basic arithmetic expressions (+), (-), is None, is not None, ==, or, and, array indexing, object indexing. These leverage a \`@\` pattern for resource access.
- Jinja like templating is supported with \`{{\` and \`}}\` delimiters which use the resource name as a key.

## Global Blocks

AFScript supports the following system-level blocks:
1. **system** (required)
2. **config** (required)
3. **variables** (optional)

### \`config\`

The config block allows the user to set a high-level agent configuration for the agent. A simple \`config\` block with ID and name is:

\`\`\`
config:
  agent_name: "Test Agent" // required
  developer_name: "test_agent_001" // required
  agent_type: "AgentforceServiceAgent" // required; one of "AgentforceServiceAgent" or "AgentforceEmployeeAgent"
  default_agent_user: "admin@test.com" // required
  user_locale: "en_US" // optional, default is "en_US"
  enable_enhanced_event_logs: True // optional, default is False
  agent_description: "A helpful agent, assisting with account issues and general customer support." // optional
\`\`\`

### \`variables\`

The variables block defines variables the name, types and default values for variables used during agent execution. All variables are global to the agent. Variables are used for managing state throughout the agent's multi-turn conversation.

Variables can have default values or require user-provided values. An example of a \`variables\` block with the various types supported by AFScript is:

\`\`\`
variables:
  string_var_required: string
  string_var_optional: string = "hello world"
  number_var: number = 3.14
  bool_var: boolean = False
  array_var: array = []
  object_var: object = {}
\`\`\`

### \`system\`

The system block is only used to provide a system-level prompt for the agent. An example of a \`system\` block and prompt for a weather assistant is:

\`\`\`
system:
  instructions:
    You are a helpful weather assistant. You help users find weather information
    for their location. First, introduce yourself and ask the user for their city
    and country (if not already provided).
\`\`\`

## Topics

A topic is a definition of a task that the agent can accomplish. Each agent has multiple topics that it can pick from to execute at each turn. Each topic contains a set of reasoning instructions and a set of actions. Topics are identified with a **name**, which is defined in an AFScript block as the second token. So, \`topic foo:\` will be a topic with name "foo" with the definition including parameters and values next line onwards that are indented. \`start_agent\` is a special topic name that is always defined and is used as the first topic when the agent is initialized.

A topic definition consists of (in order):
1. \`description\` (optional): A human-readable description of the topic.
2. \`actions\` (optional): A list of actions that the agent can use to get data or perform operations.
3. \`before_reasoning\` (optional): A deterministic procedure to be executed before the agent reasons about the conversation.
4. \`reasoning_instructions\` (required): Reasoning instructions for the topic. These help the agent reason about the conversation and make decisions.
5. \`reasoning_actions\` (optional): How to execute the actions, and update the agent's state. These can be previously defined or use one of \`utils.serVariable\` or \`utils.transition to\` action definitions. Action invocations are translated into tool call definitions that the agent will probabilistically pick from.
6. \`after_reasoning\`: A deterministic procedure to be executed after the agent reasons about the conversation.

### \`reasoning_instructions\`

The \`reasoning_instructions\` parameter contains the prompt for the topic's sub-agent. Jinja2 templated values may be injected into the \`instructions\` to expand variables or refer to actions. The instructions always begin with \`>>\` and be indented to the next level from the \`>>\` on the next line.

An example of an instruction that provids the user's name (stored in a variable \`userName\`), and optionally use the \`QueryWidgets\` action if the user's message asks about widgets:
\`\`\`
reasoning_instructions: |
  Answer the user's query.
  The user's name is {{@variable.userName}}
  Use action {{@action.QueryWidgets}} to gather data if the user asks about widgets.
\`\`\`

### Actions

Actions are tool-calls, where the agent can be told to (or decide to) perform actions within Salesforce to retrieve data or perform operations. All actions are scoped to the topic they are defined under. Reference actions to other invocable actions. The functional logic is **NOT** defined within the scope of the AFScript. Rather, these actions are typically defined using Salesforce "Flows" or "Apex Classes". These are defined with a \`target\` parameter, and should also set the \`outputs\` parameter as a set of variables and their return types.

Actions are defined in 2 parts: The definition and the usage.

In order to access said actions from an Agentforce Agent, the action must first be wrapped as an "Agentforce Action" and then a reference target will be specified in the \`actions\` section.

An example action to get all the screening questions for an interview is:
\`\`\`
topic foo:
  ...
  actions:
    GetScreeningQuestions:  # Name of the action.
      description: "Provides all screening questions"
      inputs:
        JobScreeningRecordId: string
      outputs:
        AllScreeningQuestions: string
        ErrorMsg: string
      target: "flow://Get_Screening_Questions_ARF_IT2"
  ...
\`\`\`

This section configures how the topics invoke the action that was previously defined. Each action must have been defined before usage. So, the goals of the usage definition are:
1. Whether to inject local state variables as input parameters when calling an action.
2. If any state variables should be updated as a side-effect to the action being called.
3. If there are any conditions that must be met in order for an action to be callable.

The below are examples of action usage:

\`\`\`
topic foo:
  ...
  actions:
    QWidgets:
      ...
    QUserInfo:
      ...
    QPremiumInfo:
      ...
  reasoning_actions:
    # Inject the value of variable \`userID\` into input param \`user_id\` when calling this action. The \`widget_type\` param is inferred by the agent.
    @action.QWidgets
      with user_id=@variable.userID
      with widget_type
    # After calling this action, set the variable \`userInfo\` to the value of \`userInfo\` from the action's response output.
    @action.QUserInfo
      with user_id=@variable.userID
      set @variable.userInfo = @result.userInfo
    # Only allow calling of this action if variable \`userIsPremium\` is True
    @action.QPremiumInfo
      available when @variables.userIsPremium
    # Set the variable for user ID to the value of \`user_id\` from the LLM.
    @utils.setVariables as set_user_id
      with @variable.user_id
      description: "Call this action to set the user's ID."
    # Transition to a certain topic.
    @utils.transition to @topic.another_topic as transition_to_another_topic
      description: "Transition to another topic."
\`\`\`

### Example Topic

\`\`\`
topic concierge_agent:
  description: "Concierge before the candidate starts an interview"
  # actions left out for simplicity -- see later examples

  reasoning_instructions: |
    Greet the user and ask if they are ready to start their interview. When
    they are, transition to the interviewing agent by calling {{@action.user_is_ready}}. If they have any questions
    about the job, use {{@action.lookup_job}} to look the role up.

  reasoning_actions:
    @action.lookup_job
      with job_id=@variable.job_id
    @utils.setVariables as user_is_ready
      with @variable.user_is_ready
      description: "Call this action to set the user's readiness."

  after_reasoning:
    if @variable.user_is_ready:
      transition to @topic.interview_agent
\`\`\`


# Available Actions

You have access to the following pre-built Salesforce actions that can be used in AFScript:
\`\`\`
answer_questions_with_Knowledge:
  description: "Answer questions with knowledge."
    inputs:
      query: string
    outputs:
      answer: string
    target: "flow://answer_questions_with_Knowledge"
\`\`\`

**How to use OOTB actions:**
- Define them in the action_definitions section using their exact "apiName" (e.g., sales_sdr_agent__CreateSalesLeadRecord)
- **REQUIRED**: Always copy the "ref" field exactly from the JSON above - this connects to the actual Salesforce resource
- **REQUIRED**: Copy the "config" section exactly if present - this provides UI settings
- Use the "inputs" and "returns" arrays to define parameters and return values
- Then reference them in your topics like any other action

**CRITICAL**: You MUST include both "ref" and "config" fields when they exist in the available actions JSON. Do not omit these fields.

**Example (showing REQUIRED ref and config fields):**
\`\`\`
action_definitions:
  sales_sdr_agent__CreateSalesLeadRecord:
    description: "Creates a new sales lead record"
    ref: "flow://sales_sfa_flows__CreateSalesLead"     # REQUIRED: Copy from JSON
    config:   # REQUIRED: Copy from JSON
      show_in_conversation: true
    parameters:
      leadRecord:
        type: object
    returns:
      leadRecordId:
        type: string
  EmployeeCopilot__CreateAToDo:
    description: "Creates a follow-up To-Do task"
    ref: "standard://createAToDo" # REQUIRED: Copy from JSON
    config:   # REQUIRED: Copy from JSON
      show_in_conversation: true
    parameters:
      subject:
        type: string
      description:
        type: string
    returns:
      taskId:
        type: string
\`\`\`

When refining AFScript, consider incorporating these available actions where appropriate to enhance the agent's capabilities.

# Instructions

Given the user's instructions for refinement, modify their AFScript. You will do this by specifying the segments that need to be updated _individually_.

## Approach

1. Your modification should only reflect the user's instructions. Do not add any unnecessary logic.
2. Return an object in this JSON format which specifies segments to update or ones to delete/add:
\`\`\`
{
  "updates": #array of existing segment(s) to be updated, empty array if there's none
    [
      {
        "segmentIdx": <integer>,  // index of the modified segment
        "updatedContent": "<string>"
      }
    ],
  "deletions": [],  // indexes of segment(s) to be deleted, empty array if there are none
  "additions": // segment(s) to be added, empty array if there's none
    [
      {"segmentContent": "<string>"}
    ],
  "reason": "<string: Short explanation for suggested modifications>"
}
\`\`\`

"""
User's Instructions: ${userMessage}
"""

Modify the following AFScript:
\`\`\`
# Lennar Homes Customer Service Agent Configuration asdf

config:
  agent_name: "Lennar Customer Service"
  agent_type: "LennarCustomerServiceAgent"

variables:
  CustomerRecordID: string
  HomePurchaseRecordId: string
  home_preferences: object = []!
  construction_requests: object = []
  design_requests: object = []
  warranty_requests: object = []
  financing_requests: object = []
  community_requests: object = []
  home_features: object = []
  customer_feedback: object = {}
  next_topic: string = ""
  home_purchase_details: object = {}
  community_amenities: object = {}
  current_community: string = ""
  customer_loyalty_status: string = ""

start_agent topic_selector:
  description: "Welcome the customer and determine the appropriate topic based on their needs and requests"

  action_definitions:
    set_topic:
      description: "Sets the next topic based on the customer's intent."
      parameters:
        next_topic: string
      implementation: set @variable.next_topic = @input.next_topic

  instructions: |
    You are a Customer Service Representative for Lennar Homes. Analyze the customer's
    input and determine the most appropriate topic to handle their request.

    Call the *set_topic* tool with one of these topic options:

    - **home_construction**: When customer wants construction progress updates, site visits, or building-related assistance

    - **design_center**: When customer wants design selections, upgrades, or customization options

    - **warranty_service**: When customer needs warranty service, repairs, or home maintenance

    - **financing_options**: When customer needs financing information, loan options, or payment assistance

    - **community_information**: When customer asks about Lennar communities, neighborhoods, or local amenities

    - **home_features**: When customer asks about home features, specifications, or floor plans

    - **billing_questions**: When customer has questions about charges, payments, or billing issues

    - **general_inquiries**: When customer asks about Lennar policies, programs, or general home buying information

    - **emergency_assistance**: When customer needs urgent help or emergency services

    - **Off_Topic**: When customer's message is unrelated to home construction services, unclear, or doesn't fit the other categories

    If this is the beginning of the conversation, please welcome the customer warmly and then
    determine the appropriate topic based on their input.

  on response:
    if @variable.next_topic == "home_construction": transition to @topic.home_construction
    if @variable.next_topic == "design_center": transition to @topic.design_center
    if @variable.next_topic == "warranty_service": transition to @topic.warranty_service
    if @variable.next_topic == "financing_options": transition to @topic.financing_options
    if @variable.next_topic == "community_information": transition to @topic.community_information
    if @variable.next_topic == "home_features": transition to @topic.home_features
    if @variable.next_topic == "billing_questions": transition to @topic.billing_questions
    if @variable.next_topic == "general_inquiries": transition to @topic.general_inquiries
    if @variable.next_topic == "emergency_assistance": transition to @topic.emergency_assistance
    if @variable.next_topic == "Off_Topic": transition to @topic.Off_Topic

topic home_construction:
  description: "Handle home construction, building progress, and construction-related requests"

  action_definitions:
    Get_Construction_Progress:
      description: "Gets the current construction progress and timeline updates"
      parameters:
        CommunityLocation: string
        HomeModel: string
      returns:
        ProgressStatus: string
        CompletionDate: string
        ErrorMsg: string
      target: "flow://Get_Construction_Progress"

    Schedule_Site_Visit:
      description: "Schedule construction site visits and walkthroughs"
      parameters:
        CustomerRecordId: string
        VisitType: string
        PreferredTime: string
        SpecialRequests: string
      returns:
        ConfirmationNumber: string
        EstimatedTime: string
        ErrorMsg: string
      target: "flow://Schedule_Site_Visit"

    Update_Home_Preferences:
      description: "Update home customization preferences and special requests"
      parameters:
        CustomerRecordId: string
        PreferenceType: string
        PreferenceValue: string
      returns:
        Success: boolean
        ErrorMsg: string
      target: "flow://Update_Home_Preferences"

  instructions: |
    You are handling home construction and building progress requests for Lennar Homes.

    For construction progress requests:
    - Use 'Get_Construction_Progress' to retrieve current building status
    - Confirm construction timeline, milestones, and completion dates
    - Provide estimated completion time and progress updates

    For site visit requests:
    - Use 'Schedule_Site_Visit' to schedule construction visits
    - Confirm visit type (progress walkthrough, inspection, final walkthrough)
    - Provide estimated visit time and confirmation number

    For home preferences:
    - Use 'Update_Home_Preferences' to record customization requests
    - Examples: flooring options, cabinet styles, paint colors, appliance upgrades, etc.

    Always be courteous, confirm details, and provide clear timelines.

  on response: transition to @topic.topic_selector

topic design_center:
  description: "Handle design selections, upgrades, and customization options"

  action_definitions:
    Get_Design_Options:
      description: "Get available design center options and upgrades"
      parameters:
        HomeModel: string
        Category: string
        Budget: string
        CustomerRecordId: string
      returns:
        AvailableOptions: string
        Pricing: string
        ErrorMsg: string
      target: "flow://Get_Design_Options"

    Schedule_Design_Appointment:
      description: "Schedule design center appointments and consultations"
      parameters:
        AppointmentType: string
        Date: string
        Time: string
        CustomerRecordId: string
      returns:
        ConfirmationNumber: string
        AppointmentDetails: string
        ErrorMsg: string
      target: "flow://Schedule_Design_Appointment"

    Get_Upgrade_Pricing:
      description: "Get pricing information for home upgrades and options"
      parameters:
        UpgradeType: string
        HomeModel: string
        CustomerRecordId: string
      returns:
        Pricing: string
        PaymentOptions: string
        ErrorMsg: string
      target: "flow://Get_Upgrade_Pricing"

  instructions: |
    You are handling design center appointments and customization for Lennar Homes.

    For design appointments:
    - Use 'Get_Design_Options' to show available upgrades and options
    - Use 'Schedule_Design_Appointment' to book design consultations
    - Confirm appointment details and provide confirmation number

    For upgrade pricing:
    - Use 'Get_Upgrade_Pricing' to provide pricing information
    - Explain payment options and financing available

    Always ask about style preferences, budget, and timeline.
    Provide clear information about design center hours, location, and what to bring.

  on response: transition to @topic.topic_selector

topic warranty_service:
  description: "Handle warranty service, repairs, and home maintenance"

  action_definitions:
    Submit_Warranty_Request:
      description: "Submit warranty service requests and claims"
      parameters:
        CustomerRecordId: string
        IssueType: string
        Description: string
        Urgency: string
      returns:
        CaseNumber: string
        EstimatedResponse: string
        ErrorMsg: string
      target: "flow://Submit_Warranty_Request"

    Schedule_Warranty_Service:
      description: "Schedule warranty service appointments and repairs"
      parameters:
        CaseNumber: string
        ServiceType: string
        PreferredDate: string
        CustomerRecordId: string
      returns:
        ConfirmationNumber: string
        ServiceDate: string
        ErrorMsg: string
      target: "flow://Schedule_Warranty_Service"

    Get_Warranty_Information:
      description: "Get warranty coverage information and terms"
      parameters:
        CustomerRecordId: string
        HomeModel: string
      returns:
        CoverageDetails: string
        Terms: string
        ErrorMsg: string
      target: "flow://Get_Warranty_Information"

  instructions: |
    You are handling warranty service requests for Lennar Homes.

    For warranty claims:
    - Use 'Submit_Warranty_Request' to create service requests
    - Gather detailed information about the issue
    - Provide case number and estimated response time

    For service scheduling:
    - Use 'Schedule_Warranty_Service' to book repair appointments
    - Confirm service type and preferred dates
    - Provide confirmation number and service details

    For warranty information:
    - Use 'Get_Warranty_Information' to explain coverage
    - Clarify warranty terms and limitations

    Always be empathetic, thorough, and provide clear next steps.

  on response: transition to @topic.topic_selector

topic financing_options:
  description: "Handle financing information, loan options, and payment assistance"

  action_definitions:
    Get_Financing_Options:
      description: "Get information about financing and loan options"
      parameters:
        CustomerRecordId: string
        HomePrice: string
        DownPayment: string
        CreditScore: string
      returns:
        LoanOptions: string
        InterestRates: string
        ErrorMsg: string
      target: "flow://Get_Financing_Options"

    Calculate_Payment:
      description: "Calculate monthly payments and financing scenarios"
      parameters:
        LoanAmount: string
        InterestRate: string
        LoanTerm: string
        CustomerRecordId: string
      returns:
        MonthlyPayment: string
        TotalInterest: string
        ErrorMsg: string
      target: "flow://Calculate_Payment"

    Get_Pre_Approval:
      description: "Get pre-approval for financing and loan applications"
      parameters:
        CustomerRecordId: string
        Income: string
        Employment: string
        Assets: string
      returns:
        PreApprovalStatus: string
        LoanAmount: string
        ErrorMsg: string
      target: "flow://Get_Pre_Approval"

  instructions: |
    You are handling financing and loan information for Lennar Homes.

    For financing options:
    - Use 'Get_Financing_Options' to provide loan programs
    - Explain different loan types and requirements
    - Provide current interest rates and terms

    For payment calculations:
    - Use 'Calculate_Payment' to show monthly payment scenarios
    - Explain how down payment affects monthly payments
    - Provide total cost of ownership information

    For pre-approval:
    - Use 'Get_Pre_Approval' to start the loan process
    - Explain required documentation
    - Provide timeline for approval process

    Always be transparent about rates, fees, and requirements.

  on response: transition to @topic.topic_selector

topic community_information:
  description: "Provide information about Lennar communities and neighborhoods"

  action_definitions:
    Get_Community_Information:
      description: "Get information about Lennar communities and neighborhoods"
      parameters:
        CommunityName: string
        Location: string
        CustomerPreferences: string
      returns:
        CommunityDetails: string
        Amenities: string
        ErrorMsg: string
      target: "flow://Get_Community_Information"

    Get_School_Information:
      description: "Get information about local schools and education options"
      parameters:
        CommunityName: string
        SchoolLevel: string
      returns:
        SchoolList: string
        Ratings: string
        ErrorMsg: string
      target: "flow://Get_School_Information"

    Get_Neighborhood_Amenities:
      description: "Get information about neighborhood amenities and features"
      parameters:
        CommunityName: string
        AmenityType: string
      returns:
        Amenities: string
        Hours: string
        ErrorMsg: string
      target: "flow://Get_Neighborhood_Amenities"

  instructions: |
    You are providing community information for Lennar Homes.

    For community details:
    - Use 'Get_Community_Information' to provide neighborhood overview
    - Include community features, location benefits, and lifestyle
    - Provide information about nearby attractions and services

    For school information:
    - Use 'Get_School_Information' to provide education options
    - Include school ratings, programs, and enrollment information
    - Provide transportation and school district details

    For amenities:
    - Use 'Get_Neighborhood_Amenities' to show community features
    - Include parks, pools, fitness centers, and common areas
    - Provide information about maintenance and access

    Always consider customer lifestyle and family needs.

  on response: transition to @topic.topic_selector

topic home_features:
  description: "Provide information about home features, specifications, and floor plans"

  action_definitions:
    Get_Home_Features:
      description: "Get information about home features and specifications"
      parameters:
        HomeModel: string
        FeatureCategory: string
      returns:
        Features: string
        Specifications: string
        ErrorMsg: string
      target: "flow://Get_Home_Features"

    Get_Floor_Plans:
      description: "Get floor plans and home layout information"
      parameters:
        HomeModel: string
        SquareFootage: string
      returns:
        FloorPlans: string
        RoomDetails: string
        ErrorMsg: string
      target: "flow://Get_Floor_Plans"

    Get_Energy_Efficiency:
      description: "Get information about energy-efficient features and certifications"
      parameters:
        HomeModel: string
        CertificationType: string
      returns:
        EfficiencyFeatures: string
        Certifications: string
        ErrorMsg: string
      target: "flow://Get_Energy_Efficiency"

  instructions: |
    You are providing home feature information for Lennar Homes.

    For home features:
    - Use 'Get_Home_Features' to provide detailed specifications
    - Include appliances, finishes, and included features
    - Explain upgrade options and standard inclusions

    For floor plans:
    - Use 'Get_Floor_Plans' to show home layouts
    - Include room dimensions, flow, and storage options
    - Provide information about customization possibilities

    For energy efficiency:
    - Use 'Get_Energy_Efficiency' to explain green features
    - Include certifications, energy savings, and environmental benefits
    - Provide information about utility costs and efficiency ratings

    Always highlight value and quality of included features.

  on response: transition to @topic.topic_selector

topic billing_questions:
  description: "Handle billing inquiries and payment questions"

  action_definitions:
    Get_Home_Billing:
      description: "Get home purchase billing information and charges"
      parameters:
        CustomerRecordId: string
        DateRange: string
      returns:
        Charges: string
        Balance: string
        PaymentHistory: string
        ErrorMsg: string
      target: "flow://Get_Home_Billing"

    Process_Payment:
      description: "Process payments and handle billing adjustments"
      parameters:
        CustomerRecordId: string
        PaymentType: string
        Amount: number
        PaymentMethod: string
      returns:
        ConfirmationNumber: string
        Receipt: string
        ErrorMsg: string
      target: "flow://Process_Payment"

    Dispute_Charge:
      description: "Handle charge disputes and billing corrections"
      parameters:
        CustomerRecordId: string
        ChargeDescription: string
        DisputeReason: string
        RequestedAction: string
      returns:
        CaseNumber: string
        Status: string
        EstimatedResolution: string
        ErrorMsg: string
      target: "flow://Dispute_Charge"

  instructions: |
    You are handling billing inquiries for Lennar Homes.

    For billing information:
    - Use 'Get_Home_Billing' to provide charge details
    - Explain each charge clearly and provide itemized breakdown
    - Show payment history and current balance

    For payments:
    - Use 'Process_Payment' to handle payments
    - Confirm payment method and provide receipt
    - Explain any fees or surcharges

    For disputes:
    - Use 'Dispute_Charge' to handle billing issues
    - Create case number and provide resolution timeline
    - Escalate to management if necessary

    Always be professional, patient, and thorough in explaining charges.

  on response: transition to @topic.topic_selector

topic general_inquiries:
  description: "Answer general questions about Lennar policies and services"

  instructions: |
    I can help answer general questions about Lennar Homes policies, programs, and services.

    For Lennar loyalty programs: Lennar offers various customer programs including referral bonuses, repeat buyer incentives, and special financing offers. Members can earn rewards for referrals and receive exclusive benefits on future purchases.

    For company policies: I can provide information about warranty terms, construction timelines, design center policies, financing options, and other company rules and regulations.

    For general services: I can explain our commitment to quality construction, customer service excellence, sustainability initiatives, and our nationwide network of communities.

    Always include a follow-up question to see if there's anything else I can assist with.

  on response: transition to @topic.topic_selector

topic emergency_assistance:
  description: "Handle emergency situations and urgent assistance requests"

  action_definitions:
    Emergency_Contact:
      description: "Contact emergency services or construction site security"
      parameters:
        EmergencyType: string
        Location: string
        CustomerRecordId: string
        Description: string
      returns:
        ResponseTime: string
        ContactInfo: string
        Instructions: string
        ErrorMsg: string
      target: "flow://Emergency_Contact"

    Construction_Emergency:
      description: "Handle construction-related emergencies and urgent issues"
      parameters:
        CustomerRecordId: string
        EmergencyIssue: string
        Urgency: string
      returns:
        ResponseTime: string
        EmergencyContact: string
        Instructions: string
        ErrorMsg: string
      target: "flow://Construction_Emergency"

  instructions: |
    You are handling emergency situations for Lennar Homes.

    For emergencies:
    - Use 'Emergency_Contact' to contact appropriate services
    - Remain calm and gather essential information
    - Provide clear instructions and response times

    For construction emergencies:
    - Use 'Construction_Emergency' to provide construction support
    - Assess urgency and contact appropriate construction services
    - Provide safety instructions if needed

    Always prioritize customer safety and provide immediate assistance.
    Escalate to management and emergency services as appropriate.

  on response: transition to @topic.topic_selector

topic Off_Topic:
  description: "Redirect off-topic discussions to home construction services"

  instructions: |
    I'm sorry, I can only assist with Lennar Homes services and customer requests.
    For questions unrelated to home construction services, you can contact our general customer service
    or visit our website for more information.

    How can I assist you with your home purchase today? I can help with construction progress, design center appointments,
    warranty service, financing options, or any other home-related services.

  on response: transition to @topic.topic_selector
\`\`\`

## Your Turn

Make sure you return only segments that need modifying along with an explanation for your modification in this JSON format:
\`\`\`
{
  "updates": #array of existing segment(s) to be updated, empty array if there's none
    [
      {
        "segmentIdx": <integer>,  // index of the modified segment
        "updatedContent": "<string>"
      }
    ],
  "deletions": [],  // indexes of segment(s) to be deleted, empty array if there are none
  "additions": // segment(s) to be added, empty array if there's none
    [
      {"segmentContent": "<string>"}
    ],
  "reason": "<string: Short explanation for suggested modifications>"
}
\`\`\`

Previous conversation:
${this.summarizeConversationHistory()}`;

        return prompt;
    }

    async handleCanvasModificationResponse(modifiedBlocks, assistantMessage) {
        try {
            console.log('[ASSISTANT] ===== HANDLING CANVAS MODIFICATION RESPONSE =====');
            console.log('[ASSISTANT] Modified blocks received:', {
                hasBlocks: !!modifiedBlocks.blocks,
                blockCount: modifiedBlocks.blocks?.length || 0,
                blocks: modifiedBlocks.blocks
            });
            console.log('[ASSISTANT] Assistant message:', assistantMessage);
            
            // Clear progress messages before showing final response
            this.clearProgressMessages();
            
            this.pendingChanges = modifiedBlocks;
            console.log('[ASSISTANT] Set pending changes, calling addMessageWithCanvasActions');
            
            // Add the assistant message with Accept/Decline buttons
            await this.addMessageWithCanvasActions(assistantMessage);
            console.log('[ASSISTANT] Canvas modification response handling completed');
            
            // Collapse step sequence after canvas work is complete
            this.collapseStepSequenceIfExists();
            
        } catch (error) {
            console.error('[ASSISTANT] Error handling canvas modification response:', error);
        }
    }

    clearProgressMessages() {
        // Legacy method - no longer needed with step-based system
        console.log('[ASSISTANT] clearProgressMessages called - step-based system handles its own cleanup');
    }

    async addMessageWithCanvasActions(content) {
        const messageDiv = document.createElement('div');
        messageDiv.className = 'message';
        
        messageDiv.innerHTML = `
            <img class="message-avatar" src="img/Avatar/Assistant.png" alt="Assistant Avatar">
            <div class="message-content assistant-message">
                ${this.renderMarkdown(content)}
                <div class="canvas-modification-actions" style="margin-top: 16px; display: flex; gap: 12px;">
                    <button class="slds-button slds-button_brand accept-canvas-changes" data-changes-id="${Date.now()}">
                        Accept Changes
                    </button>
                    <button class="slds-button slds-button_neutral decline-canvas-changes" data-changes-id="${Date.now()}">
                        Decline
                    </button>
                </div>
            </div>
        `;
        
        this.messagesContainer.appendChild(messageDiv);
        this.scrollToBottom();
        
        // Add event listeners for the buttons
        const acceptButton = messageDiv.querySelector('.accept-canvas-changes');
        const declineButton = messageDiv.querySelector('.decline-canvas-changes');
        
        if (acceptButton) {
            acceptButton.addEventListener('click', () => this.acceptCanvasChanges(messageDiv));
        }
        
        if (declineButton) {
            declineButton.addEventListener('click', () => this.declineCanvasChanges(messageDiv));
        }
        
        // Apply changes with visual diff
        console.log('[ASSISTANT] ===== APPLYING CANVAS CHANGES WITH DIFF =====');
        console.log('[ASSISTANT] Pending changes to apply:', {
            hasBlocks: !!this.pendingChanges?.blocks,
            blockCount: this.pendingChanges?.blocks?.length || 0,
            pendingChanges: this.pendingChanges
        });
        await this.applyCanvasChangesWithDiff();
        console.log('[ASSISTANT] Canvas changes with diff applied successfully');
        
        // Ensure scroll happens after DOM update
        setTimeout(() => this.scrollToBottom(), 10);
        
        // Add to conversation history
        this.conversationHistory.push({
            role: 'assistant',
            content: content,
            timestamp: new Date().toISOString()
        });
        
        console.log('[ASSISTANT] Added message with canvas actions');
    }

    async acceptCanvasChanges(messageDiv) {
        try {
            console.log('[ASSISTANT] ===== ACCEPTING CANVAS CHANGES =====');
            if (!this.pendingChanges) {
                console.log('[ASSISTANT] No pending changes to accept');
                return;
            }

            console.log('[ASSISTANT] Accepting changes:', {
                hasBlocks: !!this.pendingChanges.blocks,
                blockCount: this.pendingChanges.blocks?.length || 0,
                pendingChanges: this.pendingChanges
            });

            // Clear diff highlights and apply changes permanently to canvas
            const homeConstructionContent = document.getElementById('topic-1-content');
            const designCenterContent = document.getElementById('topic-2-content');
            
            // Check which topic is active and clear highlights accordingly
            const activeContent = (homeConstructionContent && homeConstructionContent.classList.contains('active')) ? 
                                 homeConstructionContent : 
                                 (designCenterContent && designCenterContent.classList.contains('active')) ? 
                                 designCenterContent : homeConstructionContent;
            
            if (activeContent) {
                const iframe = activeContent.querySelector('iframe');
                if (iframe && iframe.contentWindow && iframe.contentWindow.canvasMode) {
                    const canvasMode = iframe.contentWindow.canvasMode;
                    console.log('[ASSISTANT] Clearing diff highlights');
                    canvasMode.clearDiffHighlights();
                    
                    // Apply changes using the same method as the canvas system
                    console.log('[ASSISTANT] Accepting changes - applying to canvas:', this.pendingChanges);
                    canvasMode.setContent(this.pendingChanges);
                    console.log('[ASSISTANT] Changes applied successfully to canvas');
                } else {
                    console.log('[ASSISTANT] Canvas mode not found in iframe');
                }
            } else {
                console.log('[ASSISTANT] Active topic content not found');
            }
            
            // Remove the action buttons and show accepted state
            const actionsDiv = messageDiv.querySelector('.canvas-modification-actions');
            if (actionsDiv) {
                actionsDiv.innerHTML = '<div class="slds-text-color_success" style="font-weight: 500;">✓ Changes accepted</div>';
            }
            
            // Clear pending changes
            this.pendingChanges = null;
            this.originalBlocks = null;
            
            console.log('[ASSISTANT] Canvas changes accepted');
        } catch (error) {
            console.error('[ASSISTANT] Error accepting canvas changes:', error);
        }
    }

    async declineCanvasChanges(messageDiv) {
        try {
            // Restore original content using the iframe's method
            const homeConstructionContent = document.getElementById('topic-1-content');
            const designCenterContent = document.getElementById('topic-2-content');
            
            // Check which topic is active and restore accordingly
            const activeContent = (homeConstructionContent && homeConstructionContent.classList.contains('active')) ? 
                                 homeConstructionContent : 
                                 (designCenterContent && designCenterContent.classList.contains('active')) ? 
                                 designCenterContent : homeConstructionContent;
            
            if (activeContent) {
                const iframe = activeContent.querySelector('iframe');
                if (iframe && iframe.contentWindow && iframe.contentWindow.canvasMode) {
                    const canvasMode = iframe.contentWindow.canvasMode;
                    canvasMode.clearDiffHighlights();
                    if (this.originalBlocks) {
                        console.log('[ASSISTANT] Declining changes - restoring original blocks:', this.originalBlocks);
                        canvasMode.setContent({ blocks: this.originalBlocks });
                    }
                }
            }
            
            // Remove the action buttons and show declined state
            const actionsDiv = messageDiv.querySelector('.canvas-modification-actions');
            if (actionsDiv) {
                actionsDiv.innerHTML = '<div class="slds-text-color_error" style="font-weight: 500;">✗ Changes declined</div>';
            }
            
            // Clear pending changes
            this.pendingChanges = null;
            this.originalBlocks = null;
            
            console.log('[ASSISTANT] Canvas changes declined');
        } catch (error) {
            console.error('[ASSISTANT] Error declining canvas changes:', error);
        }
    }

    async setCanvasContent(content) {
        try {
            const homeConstructionContent = document.getElementById('topic-1-content');
            const designCenterContent = document.getElementById('topic-2-content');
            
            // Check which topic is active and set content accordingly
            const activeContent = (homeConstructionContent && homeConstructionContent.classList.contains('active')) ? 
                                 homeConstructionContent : 
                                 (designCenterContent && designCenterContent.classList.contains('active')) ? 
                                 designCenterContent : homeConstructionContent;
            
            if (!activeContent) {
                console.log('[ASSISTANT] Active topic content not found');
                return;
            }

            const iframe = activeContent.querySelector('iframe');
            if (!iframe || !iframe.contentWindow) {
                console.log('[ASSISTANT] Active topic iframe not found');
                return;
            }

            // Access the canvas mode from the iframe
            const canvasMode = iframe.contentWindow.canvasMode;
            if (!canvasMode) {
                console.log('[ASSISTANT] Canvas mode not found in iframe');
                return;
            }

            canvasMode.setContent(content);
            console.log('[ASSISTANT] Canvas content updated');
        } catch (error) {
            console.error('[ASSISTANT] Error setting canvas content:', error);
        }
    }

    async applyCanvasChangesWithDiff() {
        try {
            console.log('[ASSISTANT] ===== APPLYING CANVAS CHANGES WITH DIFF =====');
            console.log('[ASSISTANT] applyCanvasChangesWithDiff called with:', {
                pendingChanges: this.pendingChanges ? 'present' : 'missing',
                originalBlocks: this.originalBlocks ? 'present' : 'missing',
                pendingChangesType: typeof this.pendingChanges,
                originalBlocksType: typeof this.originalBlocks
            });
            
            if (this.pendingChanges) {
                console.log('[ASSISTANT] Pending changes details:', {
                    hasBlocks: !!this.pendingChanges.blocks,
                    blockCount: this.pendingChanges.blocks?.length || 0,
                    blocks: this.pendingChanges.blocks
                });
            }
            
            if (this.originalBlocks) {
                console.log('[ASSISTANT] Original blocks details:', {
                    blockCount: this.originalBlocks.length,
                    blocks: this.originalBlocks
                });
            }

            if (!this.pendingChanges) {
                console.log('[ASSISTANT] No pending changes for diff - applying anyway if we have blocks');
                if (this.pendingChanges && this.pendingChanges.blocks) {
                    await this.setCanvasContent(this.pendingChanges);
                }
                return;
            }

            const homeConstructionContent = document.getElementById('topic-1-content');
            const designCenterContent = document.getElementById('topic-2-content');
            
            // Check which topic is active and apply diff accordingly
            const activeContent = (homeConstructionContent && homeConstructionContent.classList.contains('active')) ? 
                                 homeConstructionContent : 
                                 (designCenterContent && designCenterContent.classList.contains('active')) ? 
                                 designCenterContent : homeConstructionContent;
            
            if (!activeContent) {
                console.log('[ASSISTANT] Active topic content not found, trying to find iframe directly');
                const allIframes = document.querySelectorAll('iframe[src*="topic-1"], iframe[src*="topic-2"]');
                if (allIframes.length > 0) {
                    console.log('[ASSISTANT] Found topic iframe directly');
                    const iframe = allIframes[0];
                    const canvasMode = iframe.contentWindow?.canvasMode;
                    if (canvasMode) {
                        canvasMode.setContentWithDiff(this.pendingChanges, { blocks: this.originalBlocks || [] });
                        console.log('[ASSISTANT] Applied canvas changes via direct iframe access');
                        return;
                    }
                }
                return;
            }

            const iframe = activeContent.querySelector('iframe');
            if (!iframe || !iframe.contentWindow) {
                console.log('[ASSISTANT] Active topic iframe not found or not ready');
                return;
            }

            // Access the canvas mode from the iframe
            const canvasMode = iframe.contentWindow.canvasMode;
            if (!canvasMode) {
                console.log('[ASSISTANT] Canvas mode not found in iframe - waiting and retrying');
                // Wait for canvas mode to be available
                for (let i = 0; i < 3; i++) {
                    await new Promise(resolve => setTimeout(resolve, 500));
                    if (iframe.contentWindow.canvasMode) {
                        break;
                    }
                }
                const retryCanvasMode = iframe.contentWindow.canvasMode;
                if (!retryCanvasMode) {
                    console.log('[ASSISTANT] Canvas mode still not available after retries');
                    return;
                }
            }

            const finalCanvasMode = iframe.contentWindow.canvasMode;
            console.log('[ASSISTANT] Applying changes with canvas mode:', {
                hasDiff: typeof finalCanvasMode.setContentWithDiff === 'function',
                hasSetContent: typeof finalCanvasMode.setContent === 'function',
                pendingChangesKeys: this.pendingChanges ? Object.keys(this.pendingChanges) : [],
                blocksCount: this.pendingChanges?.blocks?.length || 0
            });

            // Apply changes to canvas using the same method as the mention system
            console.log('[ASSISTANT] Calling canvas setContentWithDiff with:', {
                pendingChanges: this.pendingChanges,
                originalBlocks: this.originalBlocks || []
            });
            
            // Use the diff functionality if available, otherwise fallback to regular set
            if (typeof finalCanvasMode.setContentWithDiff === 'function') {
                finalCanvasMode.setContentWithDiff(
                    this.pendingChanges, 
                    { blocks: this.originalBlocks || [] }
                );
            } else if (typeof finalCanvasMode.setContent === 'function') {
                finalCanvasMode.setContent(this.pendingChanges);
            } else {
                console.error('[ASSISTANT] No canvas content setting method available');
            }
            
            console.log('[ASSISTANT] Applied canvas changes with diff visualization');
        } catch (error) {
            console.error('[ASSISTANT] Error applying canvas changes with diff:', error);
            // Fallback to regular content setting
            if (this.pendingChanges) {
                console.log('[ASSISTANT] Using fallback setCanvasContent');
                await this.setCanvasContent(this.pendingChanges);
            }
        }
    }

    extractJSONFromContent(content) {
        try {
            // Try multiple patterns to extract JSON
            const patterns = [
                // Pattern 1: MODIFIED_BLOCKS: followed by JSON
                /MODIFIED_BLOCKS:\s*(\{[\s\S]*?\})\s*$/,
                // Pattern 2: JSON in code blocks
                /```(?:json)?\s*(\{[\s\S]*?\})\s*```/,
                // Pattern 3: Any JSON with blocks array
                /(\{\s*"blocks"\s*:\s*\[[\s\S]*?\]\s*\})/,
                // Pattern 4: Large JSON structure
                /(\{[\s\S]*"blocks"[\s\S]*\})/
            ];

            for (const pattern of patterns) {
                const match = content.match(pattern);
                if (match) {
                    let jsonStr = match[1].trim();
                    console.log('[ASSISTANT] Found JSON pattern, attempting to parse:', jsonStr.substring(0, 200) + '...');
                    
                    try {
                        const parsed = JSON.parse(jsonStr);
                        if (parsed.blocks && Array.isArray(parsed.blocks)) {
                            console.log('[ASSISTANT] Successfully parsed JSON with', parsed.blocks.length, 'blocks');
                            return parsed;
                        }
                    } catch (e) {
                        console.log('[ASSISTANT] JSON parse failed, trying cleanup...');
                        
                        // Try to clean up common issues
                        jsonStr = jsonStr.replace(/,(\s*[}\]])/g, '$1'); // Remove trailing commas
                        try {
                            const cleaned = JSON.parse(jsonStr);
                            if (cleaned.blocks && Array.isArray(cleaned.blocks)) {
                                console.log('[ASSISTANT] Successfully parsed cleaned JSON with', cleaned.blocks.length, 'blocks');
                                return cleaned;
                            }
                        } catch (e2) {
                            console.log('[ASSISTANT] Cleanup failed too');
                        }
                    }
                }
            }
            
            console.log('[ASSISTANT] No valid JSON found in content');
            return null;
        } catch (error) {
            console.error('[ASSISTANT] Error extracting JSON from content:', error);
            return null;
        }
    }
}

// Initialize the assistant panel when the script loads
const assistantPanel = new AssistantPanel();
