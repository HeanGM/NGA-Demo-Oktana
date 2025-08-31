// Assistant Panel JavaScript
class AssistantPanel {
    constructor() {
        this.messagesContainer = null;
        this.inputField = null;
        this.isProcessing = false;
        this.conversationHistory = [];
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
        
        // Show typing indicator
        this.showTypingIndicator();
        
        // Process with LLM
        this.isProcessing = true;
        try {
            const response = await this.generateLLMResponse(message);
            this.hideTypingIndicator();
            this.addMessage(response, 'assistant');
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
                <div class="bounce-animation">
                    <div class="dot"></div>
                    <div class="dot"></div>
                    <div class="dot"></div>
                </div>
            </div>
        `;
        
        this.messagesContainer.appendChild(typingDiv);
        this.scrollToBottom();
        
        // Ensure scroll happens after DOM update
        setTimeout(() => this.scrollToBottom(), 10);
        
        console.log('[ASSISTANT] Showing typing indicator');
        
        // Debug: Check if animation is applied
        setTimeout(() => {
            const dots = typingDiv.querySelectorAll('.dot');
            console.log('[ASSISTANT] Found dots:', dots.length);
            dots.forEach((dot, index) => {
                const computedStyle = window.getComputedStyle(dot);
                console.log(`[ASSISTANT] Dot ${index + 1} animation:`, computedStyle.animation);
                console.log(`[ASSISTANT] Dot ${index + 1} transform:`, computedStyle.transform);
            });
        }, 100);
    }

    hideTypingIndicator() {
        const typingIndicator = document.getElementById('typing-indicator');
        if (typingIndicator) {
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

    async generateLLMResponse(userMessage) {
        try {
            console.log('[ASSISTANT] Sending message to server:', userMessage);
            
            // Create conversation context
            const conversationSummary = this.summarizeConversationHistory();
            const fullMessage = conversationSummary + userMessage;
            
            console.log('[ASSISTANT] Making request to http://localhost:3003/claude-api');
            const response = await fetch('http://localhost:3003/claude-api', {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                },
                body: JSON.stringify({
                    message: fullMessage
                })
            });

            console.log('[ASSISTANT] Response status:', response.status);
            if (!response.ok) {
                throw new Error(`HTTP error! status: ${response.status}`);
            }

            const data = await response.json();
            console.log('[ASSISTANT] Server response:', data);
            
            if (data.content) {
                return data.content.trim();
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
}

// Initialize the assistant panel when the script loads
const assistantPanel = new AssistantPanel();
