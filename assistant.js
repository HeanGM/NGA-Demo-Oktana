// Assistant Panel JavaScript
class AssistantPanel {
    constructor() {
        this.messagesContainer = null;
        this.inputField = null;
        this.isProcessing = false;
        this.conversationHistory = [];
        this.pendingChanges = null;
        this.originalBlocks = null;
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
        
        // Check if this is a canvas modification request first
        const isCanvasModification = await this.detectCanvasModification(message);
        
        if (isCanvasModification) {
            // For canvas modifications, show contextual messages instead of generic typing
            await this.showCanvasModificationProgress(message);
        } else {
            // For regular messages, show typing indicator
            this.showTypingIndicator();
        }
        
        // Process with LLM
        this.isProcessing = true;
        try {
            const response = await this.generateLLMResponse(message);
            
            if (!isCanvasModification) {
                this.hideTypingIndicator();
            }
            
            // Only add message if response is not null (canvas modifications handle their own messaging)
            if (response !== null) {
                this.addMessage(response, 'assistant');
            }
        } catch (error) {
            console.error('[ASSISTANT] Error generating response:', error);
            this.hideTypingIndicator();
            
            // Provide more specific error messages for debugging
            let errorMessage = 'Sorry, I encountered an error while processing your request. Please try again.';
            if (error.message.includes('fetch')) {
                errorMessage = 'Unable to connect to the server. Please check if the server is running on port 3003.';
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
        const typingDiv = document.createElement('div');
        typingDiv.className = 'message typing-indicator';
        typingDiv.id = 'typing-indicator';
        typingDiv.innerHTML = `
            <img class="message-avatar" src="img/Avatar/Assistant.png" alt="Assistant Avatar">
            <div class="message-content assistant-message">
                <div class="loading-message">Getting things ready…</div>
            </div>
        `;
        
        this.messagesContainer.appendChild(typingDiv);
        this.scrollToBottom();
        
        // Ensure scroll happens after DOM update
        setTimeout(() => this.scrollToBottom(), 10);
        
        console.log('[ASSISTANT] Showing typing indicator');
        
        // Start cycling through loading messages
        this.startLoadingMessageCycle(typingDiv);
    }

    startLoadingMessageCycle(typingDiv) {
        const messages = [
            "Working on it…",
            "Processing your request…",
            "Almost there now…",
            "Finishing up…"
        ];
        
        let currentIndex = 0;
        const messageElement = typingDiv.querySelector('.loading-message');
        
        // Change message every 1.5 seconds
        const messageInterval = setInterval(() => {
            currentIndex = (currentIndex + 1) % messages.length;
            messageElement.textContent = messages[currentIndex];
        }, 1500);
        
        // Store the interval ID so we can clear it when hiding the indicator
        typingDiv.messageIntervalId = messageInterval;
    }

    hideTypingIndicator() {
        const typingIndicator = document.getElementById('typing-indicator');
        if (typingIndicator) {
            // Clear the message interval if it exists
            if (typingIndicator.messageIntervalId) {
                clearInterval(typingIndicator.messageIntervalId);
            }
            typingIndicator.remove();
            console.log('[ASSISTANT] Hidden typing indicator');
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
        try {
            console.log('[ASSISTANT] ===== SHOWING CANVAS MODIFICATION PROGRESS =====');
            
            // Step 1: Analyze the current canvas content
            await this.addProgressMessage("Let me first take a look at the existing instructions...");
            await this.delay(800);
            
            const canvasContent = await this.getCanvasContent();
            if (canvasContent && canvasContent.blocks) {
                // Analyze what's currently in the canvas
                const analysis = this.analyzeCanvasContent(canvasContent, userMessage);
                
                if (analysis.hasInstructions) {
                    await this.addProgressMessage(`I can see there are currently ${canvasContent.blocks.length} instruction blocks. Let me analyze what needs to be updated...`);
                } else {
                    await this.addProgressMessage("I notice the canvas is empty or has minimal content. Let me set up the proper structure...");
                }
                
                await this.delay(1000);
                
                // Step 2: Generate contextual message based on user request
                const contextualMessage = await this.generateContextualProgressMessage(userMessage, analysis);
                if (contextualMessage) {
                    await this.addProgressMessage(contextualMessage);
                    await this.delay(1200);
                }
            } else {
                await this.addProgressMessage("I'm having trouble accessing the current canvas content. Let me try a different approach...");
                await this.delay(800);
            }
            
            // Step 3: Final processing message
            await this.addProgressMessage("Now I'll process your request and update the instructions accordingly...");
            await this.delay(600);
            
        } catch (error) {
            console.error('[ASSISTANT] Error showing canvas modification progress:', error);
            await this.addProgressMessage("I'm working on your request...");
        }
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

    async generateContextualProgressMessage(userMessage, analysis) {
        const lowerMessage = userMessage.toLowerCase();
        
        // Generate contextual messages based on what the user is asking for
        if (lowerMessage.includes('add') || lowerMessage.includes('include')) {
            if (lowerMessage.includes('action')) {
                return "I'll add the new action instructions to the existing structure...";
            } else if (lowerMessage.includes('instruction')) {
                return "Let me add these new instructions to the current setup...";
            } else if (lowerMessage.includes('topic')) {
                return "I'll integrate this new topic into the existing configuration...";
            }
            return "I'll add the requested content to the current instructions...";
        }
        
        if (lowerMessage.includes('remove') || lowerMessage.includes('delete')) {
            return "I'll remove the specified content from the current instructions...";
        }
        
        if (lowerMessage.includes('update') || lowerMessage.includes('change') || lowerMessage.includes('modify')) {
            return "I'll update the existing instructions with your requested changes...";
        }
        
        if (lowerMessage.includes('construction') || lowerMessage.includes('building')) {
            return "I'll focus on the home construction aspects of your request...";
        }
        
        if (lowerMessage.includes('design') || lowerMessage.includes('upgrade')) {
            return "I'll work on the design center and upgrade instructions...";
        }
        
        if (lowerMessage.includes('warranty') || lowerMessage.includes('service')) {
            return "I'll update the warranty service instructions...";
        }
        
        if (lowerMessage.includes('financing') || lowerMessage.includes('payment')) {
            return "I'll work on the financing and payment instructions...";
        }
        
        // Default contextual message
        return "I'll analyze your request and update the instructions accordingly...";
    }

    async addProgressMessage(message) {
        const messageDiv = document.createElement('div');
        messageDiv.className = 'message';
        messageDiv.innerHTML = `
            <img class="message-avatar" src="img/Avatar/Assistant.png" alt="Assistant Avatar">
            <div class="message-content assistant-message">
                ${message}
            </div>
        `;
        
        this.messagesContainer.appendChild(messageDiv);
        this.scrollToBottom();
        
        // Add to conversation history
        this.conversationHistory.push({
            role: 'assistant',
            content: message,
            timestamp: new Date().toISOString(),
            isProgress: true
        });
    }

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
            
            console.log('[ASSISTANT] Making request to http://localhost:3003/claude-api');
            console.log('[ASSISTANT] Request payload:', {
                messageLength: fullMessage.length,
                isCanvasModification: isCanvasModification,
                messagePreview: fullMessage.substring(0, 200) + (fullMessage.length > 200 ? '...' : '')
            });
            
            const response = await fetch('http://localhost:3003/claude-api', {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                },
                body: JSON.stringify({
                    message: fullMessage,
                    isCanvasModification: isCanvasModification
                })
            });

            console.log('[ASSISTANT] Response status:', response.status);
            if (!response.ok) {
                throw new Error(`HTTP error! status: ${response.status}`);
            }

            const data = await response.json();
            console.log('[ASSISTANT] ===== LLM RESPONSE RECEIVED =====');
            console.log('[ASSISTANT] Server response keys:', Object.keys(data));
            console.log('[ASSISTANT] Response content length:', data.content?.length || 0);
            console.log('[ASSISTANT] Has modifiedBlocks:', !!data.modifiedBlocks);
            if (data.modifiedBlocks) {
                console.log('[ASSISTANT] Modified blocks structure:', {
                    hasBlocks: !!data.modifiedBlocks.blocks,
                    blockCount: data.modifiedBlocks.blocks?.length || 0
                });
            }
            
            if (data.content) {
                let content = data.content.trim();
                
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

    // Canvas modification detection and handling methods
    async detectCanvasModification(userMessage) {
        const lowerMessage = userMessage.toLowerCase();
        
        // Check if the topic-1 canvas is currently active
        const roomServicesContent = document.getElementById('topic-1-content');
        const roomServicesTab = document.getElementById('topic-1-tab');
        
        // More robust detection of active room services tab
        const isRoomServicesActive = 
            (roomServicesContent && roomServicesContent.classList.contains('active')) ||
            (roomServicesTab && roomServicesTab.classList.contains('active')) ||
            (roomServicesContent && roomServicesContent.style.display === 'block');
            
        console.log('[ASSISTANT] Room services active check:', {
            contentHasActive: roomServicesContent?.classList.contains('active'),
            tabHasActive: roomServicesTab?.classList.contains('active'),
            contentDisplayBlock: roomServicesContent?.style.display === 'block',
            isRoomServicesActive
        });
        
        // Allow manual override for testing - if user explicitly mentions room services context or agent behavior
        const roomServicesMentioned = lowerMessage.includes('room service') || 
                                     lowerMessage.includes('housekeeping') ||
                                     lowerMessage.includes('hotel') ||
                                     lowerMessage.includes('guest') ||
                                     lowerMessage.includes('agent') ||
                                     lowerMessage.includes('concierge') ||
                                     lowerMessage.includes('assistance') ||
                                     lowerMessage.includes('service');
        
        if (!isRoomServicesActive && !roomServicesMentioned) {
            console.log('[ASSISTANT] Room services not active and not mentioned, skipping canvas modification');
            return false;
        }
        
        if (!isRoomServicesActive && roomServicesMentioned) {
            console.log('[ASSISTANT] Room services not active but mentioned in context, proceeding with detection');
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
            // First try to get topic-1 content, or fallback to any iframe
            let roomServicesContent = document.getElementById('topic-1-content');
            
            // Fallback: try to find any iframe that might contain room services
            if (!roomServicesContent) {
                console.log('[ASSISTANT] Topic-1 content not found, searching for iframes...');
                const allIframes = document.querySelectorAll('iframe');
                console.log('[ASSISTANT] Found iframes:', allIframes.length);
                for (let iframe of allIframes) {
                    if (iframe.src && iframe.src.includes('topic-1.html')) {
                        console.log('[ASSISTANT] Found topic-1 iframe:', iframe.src);
                        roomServicesContent = iframe.parentElement;
                        break;
                    }
                }
            } else {
                console.log('[ASSISTANT] Found topic-1 content element');
            }
            
            if (!roomServicesContent) {
                console.log('[ASSISTANT] Room services content not found');
                return null;
            }

            const iframe = roomServicesContent.querySelector('iframe') || 
                          (roomServicesContent.tagName === 'IFRAME' ? roomServicesContent : null);
            
            if (!iframe) {
                console.log('[ASSISTANT] Room services iframe not found');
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
        const prompt = `You are helping modify an Agentforce Builder canvas for room services. The user wants to make changes to the agent's configuration.

Current canvas content (Editor.js blocks):
${JSON.stringify(canvasContent, null, 2)}

User request: ${userMessage}

IMPORTANT: Make the requested changes immediately. Do not ask follow-up questions. Provide a concise summary of what you changed.

Please provide a brief response that explains the changes you made, and return the modified blocks in a JSON format at the end of your response. Format your response EXACTLY like this:

I've updated the room services configuration to [brief summary of changes].

MODIFIED_BLOCKS:
{
  "blocks": [
    complete modified Editor.js blocks array here - include ALL original blocks plus your changes
  ]
}

CRITICAL: Do not wrap the JSON in code blocks or markdown. Return the JSON directly after MODIFIED_BLOCKS:

Requirements:
1. Act immediately - make the changes the user requested
2. Keep the existing structure and format of Editor.js blocks
3. Only modify what's necessary based on the user's request
4. Maintain proper block types (paragraph, list, header, etc.)
5. Use proper HTML escaping in block content
6. ABSOLUTELY CRITICAL - PRESERVE ALL IMAGES: Every inline-code element MUST have EXACTLY this format:
   <code class="inline-code"><img src="img/Standard Icons/F/flow.svg" alt="ActionName" />ActionName<img src="img/Utility Icons/D/down.svg" alt="Down Icon" /></code>
   - LEFT IMAGE: Flow icon with alt matching action name  
   - RIGHT IMAGE: Down arrow ALWAYS present
   - NEVER EVER remove, modify, or omit any img tags under any circumstances
7. CRITICAL - PRESERVE TOPIC ICON: The header block with "Room Services" MUST ALWAYS contain this exact image:
   <img src="img/Standard Icons/T/topic2.svg" alt="Topic Icon" style="height: 32px; vertical-align: middle; margin-right: 12px; display:inline-flex">
   - This topic icon image MUST NEVER be removed or modified
   - It must appear BEFORE the "Room Services" text in the header
8. When adding new actions, copy the EXACT img tag format from existing examples character-for-character
9. If you accidentally remove images, the system will not work - this is the MOST IMPORTANT requirement
10. When adding new requirements, integrate them naturally into existing list structures
11. Be specific and actionable in your modifications
12. Provide a concise summary in your explanation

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
            
        } catch (error) {
            console.error('[ASSISTANT] Error handling canvas modification response:', error);
        }
    }

    clearProgressMessages() {
        // Remove all progress messages from the chat
        // Since progress messages are now regular messages, we need to identify them differently
        const allMessages = this.messagesContainer.querySelectorAll('.message');
        const progressMessages = Array.from(allMessages).filter(message => {
            const content = message.querySelector('.message-content.assistant-message');
            if (content) {
                const text = content.textContent;
                // Check if this is a progress message based on content patterns
                return text.includes('Let me first take a look') ||
                       text.includes('I can see there are currently') ||
                       text.includes('I notice the canvas is empty') ||
                       text.includes('I\'m having trouble accessing') ||
                       text.includes('I\'ll add the new action instructions') ||
                       text.includes('Let me add these new instructions') ||
                       text.includes('I\'ll integrate this new topic') ||
                       text.includes('I\'ll add the requested content') ||
                       text.includes('I\'ll remove the specified content') ||
                       text.includes('I\'ll update the existing instructions') ||
                       text.includes('I\'ll focus on the home construction') ||
                       text.includes('I\'ll work on the design center') ||
                       text.includes('I\'ll update the warranty service') ||
                       text.includes('I\'ll work on the financing') ||
                       text.includes('I\'ll analyze your request') ||
                       text.includes('Now I\'ll process your request') ||
                       text.includes('I\'m working on your request');
            }
            return false;
        });
        
        progressMessages.forEach(message => {
            message.remove();
        });
        
        // Also remove progress messages from conversation history
        this.conversationHistory = this.conversationHistory.filter(msg => !msg.isProgress);
        
        console.log('[ASSISTANT] Cleared progress messages');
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
            const roomServicesContent = document.getElementById('topic-1-content');
            if (roomServicesContent) {
                const iframe = roomServicesContent.querySelector('iframe');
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
                console.log('[ASSISTANT] Room services content not found');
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
            const roomServicesContent = document.getElementById('topic-1-content');
            if (roomServicesContent) {
                const iframe = roomServicesContent.querySelector('iframe');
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
            const roomServicesContent = document.getElementById('topic-1-content');
            if (!roomServicesContent) {
                console.log('[ASSISTANT] Room services content not found');
                return;
            }

            const iframe = roomServicesContent.querySelector('iframe');
            if (!iframe || !iframe.contentWindow) {
                console.log('[ASSISTANT] Room services iframe not found');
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

            const roomServicesContent = document.getElementById('topic-1-content');
            if (!roomServicesContent) {
                console.log('[ASSISTANT] Room services content not found, trying to find iframe directly');
                const allIframes = document.querySelectorAll('iframe[src*="topic-1"]');
                if (allIframes.length > 0) {
                    console.log('[ASSISTANT] Found topic-1 iframe directly');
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

            const iframe = roomServicesContent.querySelector('iframe');
            if (!iframe || !iframe.contentWindow) {
                console.log('[ASSISTANT] Room services iframe not found or not ready');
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
