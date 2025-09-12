/**
 * Simulator Tab JavaScript
 * Handles the simulator-specific functionality and interactions
 */

class Simulator {
    constructor() {
        this.leftPanel = document.getElementById('simulator-left-panel');
        this.rightPanel = document.getElementById('simulator-right-panel');
        this.isInitialized = false;
        this.chatMessages = [];
        this.conversationHistory = [];
        this.agentName = "Lennar Customer Service";
        this.currentInteractionDetails = null;
        this.isAnimating = false;
        this.currentPopover = null;
        
        // Performance optimizations
        this.responseCache = new Map(); // Cache for LLM responses
        this.cacheTimeout = 5 * 60 * 1000; // 5 minutes cache timeout
        
        // Don't auto-init since we'll be called by tab switching
        console.log('[SIMULATOR] Simulator class created');
    }

    init() {
        if (this.isInitialized) return;
        
        console.log('[SIMULATOR] Initializing simulator...');
        
        // Initialize panels
        this.initializePanels();
        
        // Set up event listeners
        this.setupEventListeners();
        
        this.isInitialized = true;
        console.log('[SIMULATOR] Simulator initialized successfully');
    }

    // Helper function to create popover content
    async createPopoverContent(type, data, interactionDetails) {
        try {
            // Generate LLM-powered descriptions
            const description = await this.generateLLMDescription(type, data, interactionDetails);
            const subtitle = await this.generateLLMSubtitle(type, data, interactionDetails);
            
            const popoverData = {
                topic: {
                    icon: 'img/Standard Icons/T/topic2.svg',
                    title: data,
                    description: description,
                    subtitle: subtitle
                },
                action: {
                    icon: 'img/Standard Icons/F/flow.svg',
                    title: data,
                    description: description,
                    subtitle: subtitle
                },
                variable: {
                    icon: 'img/Standard Icons/V/variable.svg',
                    title: `${interactionDetails.variables.length} variables`,
                    description: description,
                    subtitle: subtitle
                },
                retrieval: {
                    icon: 'img/Standard Icons/D/database.svg',
                    title: data,
                    description: description,
                    subtitle: subtitle
                },
                output: {
                    icon: 'img/Standard Icons/L/live_chat.svg',
                    title: data,
                    description: description,
                    subtitle: subtitle
                }
            };

            const config = popoverData[type] || popoverData.topic;
            
            return `
                <div class="popover-header">
                    <div class="popover-icon">
                        <img src="${config.icon}" alt="${type} Icon">
                    </div>
                    <h4 class="popover-title">${config.title}</h4>
                </div>
                <div class="popover-description">${config.description}</div>
                <div class="popover-subtitle">${config.subtitle}</div>
            `;
        } catch (error) {
            console.error('[SIMULATOR] Error generating popover content:', error);
            // Fallback to basic content
            return this.createFallbackPopoverContent(type, data, interactionDetails);
        }
    }



    // Fallback methods for when LLM is unavailable
    getFallbackDescription(type, data) {
        const fallbacks = {
            topic: `Classified customer inquiry as "${data}" to route to appropriate Lennar Homes handling workflow.`,
            action: `Executed "${data}" workflow to process customer request for home construction services.`,
            variable: `Used contextual variables to personalize response for Lennar customer.`,
            retrieval: `Accessed ${data} to retrieve relevant Lennar Homes information.`,
            output: `Formatted response as ${data} for optimal delivery to customer.`
        };
        return fallbacks[type] || fallbacks.topic;
    }

    getFallbackSubtitle(type, data, interactionDetails) {
        const fallbacks = {
            topic: `Selected from ${interactionDetails.actions.length + 3} topics`,
            action: `Action ${interactionDetails.actions.indexOf(data) + 1} of ${interactionDetails.actions.length}`,
            variable: `Contextual data used`,
            retrieval: `Data source accessed`,
            output: `Response format optimized`
        };
        return fallbacks[type] || fallbacks.topic;
    }

    createFallbackPopoverContent(type, data, interactionDetails) {
        const config = {
            topic: {
                icon: 'img/Standard Icons/T/topic2.svg',
                title: data,
                description: this.getFallbackDescription(type, data),
                subtitle: this.getFallbackSubtitle(type, data, interactionDetails)
            },
            action: {
                icon: 'img/Standard Icons/F/flow.svg',
                title: data,
                description: this.getFallbackDescription(type, data),
                subtitle: this.getFallbackSubtitle(type, data, interactionDetails)
            },
            variable: {
                icon: 'img/Standard Icons/V/variable.svg',
                title: `${interactionDetails.variables.length} variables`,
                description: this.getFallbackDescription(type, data),
                subtitle: this.getFallbackSubtitle(type, data, interactionDetails)
            },
            retrieval: {
                icon: 'img/Standard Icons/D/database.svg',
                title: data,
                description: this.getFallbackDescription(type, data),
                subtitle: this.getFallbackSubtitle(type, data, interactionDetails)
            },
            output: {
                icon: 'img/Standard Icons/L/live_chat.svg',
                title: data,
                description: this.getFallbackDescription(type, data),
                subtitle: this.getFallbackSubtitle(type, data, interactionDetails)
            }
        };

        const popoverConfig = config[type] || config.topic;
        
        // Clean up description and subtitle by removing quotes
        const cleanDescription = popoverConfig.description.replace(/^["']|["']$/g, '').trim();
        const cleanSubtitle = popoverConfig.subtitle.replace(/^["']|["']$/g, '').trim();
        
        return `
            <div class="popover-header">
                <div class="popover-icon">
                    <img src="${popoverConfig.icon}" alt="${type} Icon">
                </div>
                <h4 class="popover-title">${popoverConfig.title}</h4>
            </div>
            <div class="popover-description">${cleanDescription}</div>
            <div class="popover-subtitle">${cleanSubtitle}</div>
        `;
    }

    // Helper function to show popover
    showPopover(element, content) {
        console.log('[SIMULATOR] Showing popover');
        
        // Hide any existing popover
        this.hidePopover();
        
        // Create popover element
        const popover = document.createElement('div');
        popover.className = 'popover';
        popover.innerHTML = content;
        document.body.appendChild(popover);
        
        // Position the popover
        const rect = element.getBoundingClientRect();
        const scrollTop = window.pageYOffset || document.documentElement.scrollTop;
        const scrollLeft = window.pageXOffset || document.documentElement.scrollLeft;
        
        // Calculate horizontal position, ensuring it stays within viewport
        let left = rect.left + scrollLeft + rect.width / 2 - popover.offsetWidth / 2;
        const maxLeft = window.innerWidth - popover.offsetWidth - 20;
        left = Math.max(20, Math.min(left, maxLeft));
        
        // Calculate vertical position
        const top = rect.top + scrollTop - popover.offsetHeight - 10;
        
        popover.style.left = left + 'px';
        popover.style.top = top + 'px';
        
        console.log(`[SIMULATOR] Popover positioned at left: ${left}px, top: ${top}px`);
        
        // Show popover with animation
        setTimeout(() => {
            popover.classList.add('show');
            console.log('[SIMULATOR] Popover shown');
        }, 10);
        
        this.currentPopover = popover;
    }

    // Helper function to hide popover
    hidePopover() {
        if (this.currentPopover) {
            this.currentPopover.remove();
            this.currentPopover = null;
        }
    }

    initializePanels() {
        // Initialize left panel with chat simulator
        if (this.leftPanel) {
            this.leftPanel.innerHTML = `
                <div class="chat-simulator">
                    <div class="chat-header">
                        <h3 class="chat-title">${this.agentName}</h3>
                    </div>
                    
                    <div class="chat-messages" id="chat-messages">
                        <!-- Messages will be populated here -->
                    </div>
                    
                    <div class="chat-input-container">
                        <div class="chat-input-wrapper">
                            <input type="text" class="chat-input" placeholder="What can I help with today?" id="chat-input">
                            <button class="chat-voice-button" id="chat-voice-button">
                                <img src="img/waveform.svg" alt="Waveform">
                            </button>
                        </div>
                    </div>
                    
                    <div class="chat-footer">
                        <img src="img/powered.svg" alt="Powered by Agentforce">
                    </div>
                </div>
            `;
            
            // Initialize with sample conversation
            this.initializeSampleConversation();
        }

        // Initialize right panel with empty state
        if (this.rightPanel) {
            this.showEmptyState();
        }
    }

    getRetrievalDisplayText(retrieval) {
        try {
            // Handle different data types for retrieval
            let retrievalText = '';
            
            if (typeof retrieval === 'string') {
                retrievalText = retrieval;
            } else if (Array.isArray(retrieval)) {
                // If it's an array, join the items
                retrievalText = retrieval.join(', ');
            } else if (retrieval && typeof retrieval === 'object') {
                // If it's an object, try to extract meaningful text
                if (retrieval.name) {
                    retrievalText = retrieval.name;
                } else if (retrieval.title) {
                    retrievalText = retrieval.title;
                } else if (retrieval.document) {
                    retrievalText = retrieval.document;
                } else {
                    // Convert object to string representation
                    retrievalText = JSON.stringify(retrieval);
                }
            } else if (retrieval === null || retrieval === undefined) {
                return 'No retrieval';
            } else {
                // Convert to string for other types
                retrievalText = String(retrieval);
            }
            
            // If retrieval contains document-like information, show document name
            if (retrievalText && retrievalText !== 'None' && retrievalText !== 'No retrieval') {
                const lowerText = retrievalText.toLowerCase();
                // Check if it looks like a document name or contains document information
                if (lowerText.includes('document') || 
                    lowerText.includes('policy') || 
                    lowerText.includes('manual') || 
                    lowerText.includes('guide') ||
                    lowerText.includes('catalog') ||
                    lowerText.includes('procedures') ||
                    lowerText.includes('list') ||
                    lowerText.includes('kb') ||
                    lowerText.includes('knowledge') ||
                    retrievalText.includes('.pdf') ||
                    retrievalText.includes('.doc') ||
                    retrievalText.includes('.txt')) {
                    return retrievalText;
                }
                // For other types of retrieval, show a generic message with the source if appropriate
                if (retrievalText.length > 50) {
                    return retrievalText.substring(0, 47) + '...';
                }
                return retrievalText;
            }
            return 'No retrieval';
        } catch (error) {
            console.error('[SIMULATOR] Error in getRetrievalDisplayText:', error, 'retrieval:', retrieval);
            return 'No retrieval';
        }
    }

    // Valid topics and actions from af-script.yaml
    getValidTopics() {
        return [
            'home_construction',
            'design_center', 
            'warranty_service',
            'financing_options',
            'community_information',
            'home_features',
            'billing_questions',
            'general_inquiries',
            'emergency_assistance',
            'Off_Topic'
        ];
    }

    getValidActions() {
        return [
            // Home Construction actions
            'Get_Construction_Progress',
            'Schedule_Site_Visit', 
            'Update_Home_Preferences',
            // Design Center actions
            'Get_Design_Options',
            'Schedule_Design_Appointment',
            'Get_Upgrade_Pricing',
            // Warranty Service actions
            'Submit_Warranty_Request',
            'Schedule_Warranty_Service',
            'Get_Warranty_Information',
            // Financing Options actions
            'Get_Financing_Options',
            'Calculate_Payment',
            'Get_Pre_Approval',
            // Community Information actions
            'Get_Community_Information',
            'Get_School_Information',
            'Get_Neighborhood_Amenities',
            // Home Features actions
            'Get_Home_Features',
            'Get_Floor_Plans',
            'Get_Energy_Efficiency',
            // Billing Questions actions
            'Get_Home_Billing',
            'Process_Payment',
            'Dispute_Charge',
            // Emergency Assistance actions
            'Emergency_Contact',
            'Construction_Emergency'
        ];
    }

    validateInteractionDetails(interactionDetails) {
        const validTopics = this.getValidTopics();
        const validActions = this.getValidActions();
        
        console.log('[VALIDATION] Validating interaction details:', interactionDetails);
        console.log('[VALIDATION] Valid topics:', validTopics);
        console.log('[VALIDATION] Valid actions:', validActions);
        
        // Validate topic - be more flexible with formatting
        if (interactionDetails.topic) {
            const topicToCheck = interactionDetails.topic.toLowerCase().replace(/[^a-z0-9]/g, '_');
            const validTopicsLower = validTopics.map(t => t.toLowerCase());
            
            console.log('[VALIDATION] Checking topic:', interactionDetails.topic, '-> normalized:', topicToCheck);
            
            if (!validTopicsLower.includes(topicToCheck)) {
                console.warn('[VALIDATION] Invalid topic:', interactionDetails.topic, 'normalized:', topicToCheck);
                return false;
            }
        }
        
        // Validate actions - be more flexible with formatting
        if (interactionDetails.actions && Array.isArray(interactionDetails.actions)) {
            for (const action of interactionDetails.actions) {
                const actionToCheck = action.replace(/[^a-zA-Z0-9_]/g, '');
                console.log('[VALIDATION] Checking action:', action, '-> normalized:', actionToCheck);
                
                if (!validActions.includes(actionToCheck)) {
                    console.warn('[VALIDATION] Invalid action:', action, 'normalized:', actionToCheck);
                    return false;
                }
            }
        }
        
        console.log('[VALIDATION] Validation passed');
        return true;
    }

    containsLookupLanguage(text) {
        if (!text || typeof text !== 'string') return false;
        
        const lookupPhrases = [
            'let me look up',
            'let me check',
            'i need to verify',
            'i need to look up',
            'let me find',
            'i need to find',
            'let me search',
            'i need to search',
            'let me retrieve',
            'i need to retrieve',
            'let me get',
            'i need to get',
            'let me pull up',
            'i need to pull up',
            'let me access',
            'i need to access'
        ];
        
        const lowerText = text.toLowerCase();
        return lookupPhrases.some(phrase => lowerText.includes(phrase));
    }

    formatTopicName(topic) {
        if (!topic) return '';
        
        // Handle special cases
        if (topic === 'Off_Topic') return 'Off Topic';
        
        // Replace underscores with spaces and capitalize each word
        return topic
            .replace(/_/g, ' ')
            .split(' ')
            .map(word => word.charAt(0).toUpperCase() + word.slice(1).toLowerCase())
            .join(' ');
    }

    formatActionName(action) {
        if (!action) return '';
        
        // Replace underscores with spaces and capitalize each word
        return action
            .replace(/_/g, ' ')
            .split(' ')
            .map(word => word.charAt(0).toUpperCase() + word.slice(1).toLowerCase())
            .join(' ');
    }

    formatVariableName(variable) {
        if (!variable) return '';
        
        // Replace underscores with spaces and capitalize each word
        return variable
            .replace(/_/g, ' ')
            .split(' ')
            .map(word => word.charAt(0).toUpperCase() + word.slice(1).toLowerCase())
            .join(' ');
    }

    async updateInteractionDetails(interactionDetails, summary = '', descriptions = null, subtitles = null, agentResponse = '') {
        this.currentInteractionDetails = interactionDetails;
        this.currentAgentResponse = agentResponse;
        
        if (this.rightPanel) {
            // Use provided descriptions and subtitles, or generate fallbacks
            console.log('[SIMULATOR] Using provided descriptions and subtitles...');
            
            if (!descriptions || !subtitles) {
                console.log('[SIMULATOR] Generating fallback descriptions and subtitles...');
                descriptions = {};
                subtitles = {};
                
                // Generate fallback descriptions
                descriptions.topic = this.getFallbackDescription('topic', interactionDetails.topic);
                for (let i = 0; i < interactionDetails.actions.length; i++) {
                    descriptions[`action_${i}`] = this.getFallbackDescription('action', interactionDetails.actions[i]);
                }
                descriptions.variable = this.getFallbackDescription('variable', interactionDetails.variables.length);
                descriptions.retrieval = this.getFallbackDescription('retrieval', interactionDetails.retrieval);
                descriptions.output = this.getFallbackDescription('output', interactionDetails.output);
                
                // Generate fallback subtitles
                subtitles.topic = this.getFallbackSubtitle('topic', interactionDetails.topic, interactionDetails);
                for (let i = 0; i < interactionDetails.actions.length; i++) {
                    subtitles[`action_${i}`] = this.getFallbackSubtitle('action', interactionDetails.actions[i], interactionDetails);
                }
                subtitles.variable = this.getFallbackSubtitle('variable', interactionDetails.variables.length, interactionDetails);
                subtitles.retrieval = this.getFallbackSubtitle('retrieval', interactionDetails.retrieval, interactionDetails);
                subtitles.output = this.getFallbackSubtitle('output', interactionDetails.output, interactionDetails);
            }
            
            // Store descriptions and subtitles for popover use
            this.currentDescriptions = descriptions;
            this.currentSubtitles = subtitles;
            
            console.log('[SIMULATOR] Descriptions and subtitles ready');
            
            // Create the base HTML structure
            const actionsHtml = interactionDetails.actions.map((action, index) => `
                <div class="simulation-step step-hidden">
                    <div class="step-checkmark">
                        <img src="img/Action Icons/C/check.svg" alt="Check Icon">
                    </div>
                    <div class="step-content">
                        <div class="step-label">Action:</div>
                        <div class="step-value">
                            <div class="step-icon"><img src="img/Standard Icons/F/flow.svg" alt="Flow Icon"></div>
                            <span class="step-link" data-type="action" data-value="${action}" data-index="${index}">${this.formatActionName(action)}</span>
                        </div>
                    </div>
                </div>
            `).join('');

            const variablesHtml = interactionDetails.variables.length > 0 ? `
                <div class="simulation-step step-hidden">
                    <div class="step-checkmark">
                        <img src="img/Action Icons/C/check.svg" alt="Check Icon">
                    </div>
                    <div class="step-content">
                        <div class="step-label">Variable(s):</div>
                        <div class="step-value">
                            <div class="step-icon"><img src="img/Standard Icons/V/variable.svg" alt="Variable Icon"></div>
                            <span class="step-link" data-type="variable" data-value="${interactionDetails.variables.length}">${interactionDetails.variables.length} variables</span>
                        </div>
                    </div>
                </div>
            ` : '';

            this.rightPanel.innerHTML = `
                <div class="simulation-output-panel">
                    <div class="simulation-header">
                        <h3 class="simulation-title">Interaction Details</h3>
                        <div class="simulation-metrics-header">
                            <div class="metric-header-item" title="Response time for this interaction">
                                <img src="img/Utility Icons/C/clock.svg" alt="Latency Icon">
                                <span class="metric-header-value">${Math.floor(Math.random() * 500) + 200} ms</span>
                            </div>
                            <div class="metric-header-item" title="AI credits consumed for this response">
                                <img src="img/Utility Icons/S/sparkle.svg" alt="Sparkle Icon">
                                <span class="metric-header-value">${Math.floor(Math.random() * 31) + 20}</span>
                            </div>
                            <div class="simulation-menu">
                                <button class="action-button">
                                    <img src="img/Utility Icons/T/threedots_vertical.svg" alt="Menu Icon">
                                </button>
                            </div>
                        </div>
                    </div>
                    
                    <div class="simulation-content">
                        <div class="simulation-step step-hidden">
                            <div class="step-checkmark">
                                <img src="img/Action Icons/C/check.svg" alt="Check Icon">
                            </div>
                            <div class="step-content">
                                <div class="step-label">Topic:</div>
                                <div class="step-value">
                                    <div class="step-icon"><img src="img/Standard Icons/T/topic2.svg" alt="Topic Icon"></div>
                                    <span class="step-link" data-type="topic" data-value="${interactionDetails.topic}">${this.formatTopicName(interactionDetails.topic)}</span>
                                </div>
                            </div>
                        </div>
                        
                        ${actionsHtml}
                        
                        ${variablesHtml}
                        
                        <div class="simulation-step step-hidden">
                            <div class="step-checkmark">
                                <img src="img/Action Icons/C/check.svg" alt="Check Icon">
                            </div>
                            <div class="step-content">
                                <div class="step-label">Retrieval:</div>
                                <div class="step-value">
                                    <div class="step-icon"><img src="img/Standard Icons/D/database.svg" alt="Database Icon"></div>
                                    <span class="step-link" data-type="retrieval" data-value="${interactionDetails.retrieval}">${this.getRetrievalDisplayText(interactionDetails.retrieval)}</span>
                                </div>
                            </div>
                        </div>
                        
                        <div class="simulation-step step-hidden">
                            <div class="step-checkmark">
                                <img src="img/Action Icons/C/check.svg" alt="Check Icon">
                            </div>
                            <div class="step-content">
                                <div class="step-label">Output:</div>
                                <div class="step-value">
                                    <div class="step-icon"><img src="img/Standard Icons/L/live_chat.svg" alt="Live Chat Icon"></div>
                                    <span class="step-link" data-type="output" data-value="${interactionDetails.output}">Responded in Chat</span>
                                </div>
                            </div>
                        </div>

                        <div class="simulation-summary step-hidden">
                            <div class="summary-header">
                                <div class="summary-icon"><img src="img/Utility Icons/S/sparkles.svg" alt="Sparkles Icon"></div>
                                <h4 class="summary-title">Summary</h4>
                            </div>
                            <div class="summary-description">
                                ${summary || 'No interaction summary available.'}
                            </div>
                            <div class="summary-actions">
                                <button class="slds-button slds-button_neutral">
                                    <span class="summary-icon"><img src="img/Utility Icons/S/sparkles.svg" alt="Sparkles Icon"></span>
                                    Ask Assistant
                                </button>
                                <button class="slds-button slds-button_neutral">
                                    Batch Test
                                </button>
                            </div>
                        </div>
                    </div>
                </div>
            `;

            // Animate the steps appearing one by one
            await this.animateInteractionSteps();
        }
    }

    async animateInteractionSteps() {
        if (this.isAnimating) return;
        this.isAnimating = true;

        const steps = this.rightPanel.querySelectorAll('.simulation-step, .simulation-summary');
        const totalSteps = steps.length;

        console.log(`[SIMULATOR] Animating ${totalSteps} interaction steps`);

        for (let i = 0; i < totalSteps; i++) {
            const step = steps[i];
            
            // Reduced delay for faster response
            await this.delay(100 + Math.random() * 100); // 100-200ms delay
            
            // Show the step with animation
            step.classList.remove('step-hidden');
            step.classList.add('step-visible');
            
            // Add a subtle pulse effect to the checkmark
            const checkmark = step.querySelector('.step-checkmark');
            if (checkmark) {
                checkmark.classList.add('step-pulse');
                setTimeout(() => {
                    checkmark.classList.remove('step-pulse');
                }, 200);
            }

            // Scroll to keep the latest step visible
            const content = this.rightPanel.querySelector('.simulation-content');
            if (content) {
                content.scrollTop = content.scrollHeight;
            }

            console.log(`[SIMULATOR] Step ${i + 1}/${totalSteps} appeared`);
        }

        this.isAnimating = false;
        console.log('[SIMULATOR] Animation complete');
        
        // Generate all popover descriptions after animation is complete
        await this.generateAllPopoverDescriptions();
        
        // Set up popover listeners after descriptions are generated
        this.setupPopoverListeners();
    }

    delay(ms) {
        return new Promise(resolve => setTimeout(resolve, ms));
    }

    showEmptyState() {
        if (this.rightPanel) {
            this.rightPanel.innerHTML = `
                <div class="simulation-output-panel">
                    <div class="simulation-header">
                        <h3 class="simulation-title">Interaction Details</h3>
                        <div class="simulation-metrics-header">
                            <div class="metric-header-item">
                                <img src="img/Utility Icons/C/clock.svg" alt="Latency Icon">
                                <span class="metric-header-value">--</span>
                            </div>
                            <div class="metric-header-item">
                                <img src="img/Utility Icons/S/sparkle.svg" alt="Sparkle Icon">
                                <span class="metric-header-value">0</span>
                            </div>
                            <div class="simulation-menu">
                                <button class="action-button">
                                    <img src="img/Utility Icons/T/threedots_vertical.svg" alt="Menu Icon">
                                </button>
                            </div>
                        </div>
                    </div>
                    
                    <div class="simulation-content empty-state">
                        <div class="empty-state-container">
                            <img src="img/empty-state.svg" alt="Empty State" class="empty-state-image">
                            <h3 class="empty-state-title">Send a message</h3>
                            <p class="empty-state-subtitle">Send a message in the Simulate or Live Test panel to see how your agent responds. For more accurate results, set initial context values first.</p>
                        </div>
                    </div>
                </div>
            `;
        }
    }

    initializeSampleConversation() {
        const sampleMessages = [
            {
                type: 'assistant',
                content: "Hi, I'm an AI-powered Lennar Customer Service representative. How can I help you with your home purchase today?",
                timestamp: this.getCurrentTime(),
                sender: this.agentName
            }
        ];

        this.chatMessages = sampleMessages;
        this.renderMessages();
    }

    getCurrentTime() {
        const now = new Date();
        return now.toLocaleTimeString('en-US', { 
            hour: 'numeric', 
            minute: '2-digit',
            hour12: true 
        }).toLowerCase();
    }

    summarizeConversationHistory() {
        if (this.conversationHistory.length === 0) {
            return '';
        }
        
        const summary = this.conversationHistory.map(msg => {
            const role = msg.role === 'user' ? 'Customer' : 'Agent';
            return `${role}: ${msg.content}`;
        }).join('\n');
        
        return `Previous conversation:\n${summary}\n\nCurrent customer message: `;
    }

    async generateLLMResponse(userMessage) {
        const startTime = performance.now();
        
        try {
            // Check cache first
            const cacheKey = this.generateCacheKey(userMessage);
            const cachedResponse = this.responseCache.get(cacheKey);
            
            if (cachedResponse && Date.now() - cachedResponse.timestamp < this.cacheTimeout) {
                console.log('[CHAT SIMULATOR] Using cached response');
                
                // Extract the actual response text from cached data
                let responseToReturn;
                const cachedRespField = cachedResponse.data.response;
                console.log('[CHAT SIMULATOR] Cached response field:', cachedRespField);
                console.log('[CHAT SIMULATOR] Cached response field type:', typeof cachedRespField);
                
                if (typeof cachedRespField === 'string') {
                    responseToReturn = cachedRespField;
                    console.log('[CHAT SIMULATOR] Using cached string response:', responseToReturn);
                } else if (typeof cachedRespField === 'object') {
                    responseToReturn = this.extractResponseFromObject(cachedRespField, cachedResponse.data);
                    console.log('[CHAT SIMULATOR] Using cached extracted object response:', responseToReturn);
                } else {
                    responseToReturn = String(cachedRespField ?? '');
                    console.log('[CHAT SIMULATOR] Using cached string-converted response:', responseToReturn);
                }
                
                // Update other components AFTER returning response (non-blocking)
                setTimeout(() => {
                    this.updateComponentsAfterResponse(
                        cachedResponse.data.interaction_details,
                        cachedResponse.data.summary,
                        cachedResponse.data.descriptions,
                        cachedResponse.data.subtitles,
                        responseToReturn
                    );
                }, 50); // Minimal delay to ensure chat response is displayed first
                
                const cacheTime = performance.now() - startTime;
                console.log(`[CHAT SIMULATOR] Cached response time: ${cacheTime.toFixed(2)}ms`);
                return responseToReturn;
            }
            
            console.log('[CHAT SIMULATOR] Sending message to server:', userMessage);
            
            // Build messages array with conversation history
            const messages = [
                {
                    role: "system",
                            content: "You are a Lennar Customer Service AI assistant. You must respond with valid JSON containing 'response', 'interaction_details', 'summary', 'descriptions', and 'subtitles' fields. The interaction_details should include topic, actions (array), variables (array), retrieval, and output. CRITICAL RULES: 1) You MUST ONLY use topics and actions that are explicitly provided in the valid lists. DO NOT create, invent, modify, or use any other topics or actions. 2) NEVER say phrases like 'Let me look up your information', 'Let me check', 'I need to verify', or similar lookup language. Provide complete responses in a single message. 3) For valid requests about home construction, design center, warranty service, financing, community info, home features, billing, general inquiries, or emergencies, provide helpful responses. 4) Generate specific, detailed descriptions and concise subtitles for each step. 5) The 'summary' field should describe what the customer inquired about and how the agent responded, including any information requested or actions taken. 6) The 'retrieval' field should contain realistic document names that would be used for grounding the response. Examples: 'Lennar Construction Manual.pdf', 'Home Warranty Policy Document', 'Design Center Catalog 2024', 'Financing Options Guide', 'Community Amenities List', 'Emergency Contact Procedures', etc. Use document names that make sense for the topic and action being performed. VALID TOPICS: home_construction, design_center, warranty_service, financing_options, community_information, home_features, billing_questions, general_inquiries, emergency_assistance, Off_Topic. VALID ACTIONS: Get_Construction_Progress, Schedule_Site_Visit, Update_Home_Preferences, Get_Design_Options, Schedule_Design_Appointment, Get_Upgrade_Pricing, Submit_Warranty_Request, Schedule_Warranty_Service, Get_Warranty_Information, Get_Financing_Options, Calculate_Payment, Get_Pre_Approval, Get_Community_Information, Get_School_Information, Get_Neighborhood_Amenities, Get_Home_Features, Get_Floor_Plans, Get_Energy_Efficiency, Get_Home_Billing, Process_Payment, Dispute_Charge, Emergency_Contact, Construction_Emergency. IMPORTANT: When providing construction timelines or project dates, ALWAYS use dates that are today or in the future. Never provide dates earlier than today's date."
                }
            ];
            
            // Add conversation history to provide context
            if (this.conversationHistory.length > 0) {
                console.log('[CHAT SIMULATOR] Including conversation history:', this.conversationHistory.length, 'messages');
                this.conversationHistory.forEach(msg => {
                    messages.push({
                        role: msg.role,
                        content: msg.content
                    });
                });
            }
            
            // Add current user message
            messages.push({
                role: "user",
                content: userMessage
            });
            
            const response = await fetch(CONFIG.OPENAI_URL, {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    'Authorization': 'Bearer ' + CONFIG.OPENAI_API_KEY
                },
                body: JSON.stringify({
                    model: CONFIG.DEFAULT_MODEL,
                    messages: messages,
                    max_tokens: CONFIG.MAX_TOKENS
                })
            });

            if (!response.ok) {
                throw new Error(`HTTP error! status: ${response.status}`);
            }

            const data = await response.json();
            console.log('[CHAT SIMULATOR] LLM Gateway response:', data);
            
            // Handle LLM gateway response format
            if (data.choices && data.choices[0] && data.choices[0].message && data.choices[0].message.content) {
                // Normalize content: strip Markdown code fences and language hints
                let content = data.choices[0].message.content.trim();
                // Remove triple backtick code fences if present
                if (content.startsWith('```')) {
                    content = content.replace(/^```\w*\n/, '').replace(/\n```$/, '').trim();
                }
                console.log('[CHAT SIMULATOR] Raw LLM content:', content);
                
                try {
                    // Try to parse as JSON (expected format)
                    const parsedResponse = JSON.parse(content);
                    console.log('[CHAT SIMULATOR] Parsed JSON response:', parsedResponse);
                    console.log('[CHAT SIMULATOR] Response field exists:', !!parsedResponse.response);
                    console.log('[CHAT SIMULATOR] Response field type:', typeof parsedResponse.response);
                    console.log('[CHAT SIMULATOR] Response field value:', parsedResponse.response);
                    
                    // Validate interaction details if present
                    if (parsedResponse.interaction_details) {
                        const isValid = this.validateInteractionDetails(parsedResponse.interaction_details);
                        console.log('[CHAT SIMULATOR] Validation result:', isValid);
                        if (!isValid) {
                            console.warn('[CHAT SIMULATOR] Invalid interaction details detected, but allowing response to proceed');
                            // Allow the response to proceed even if validation fails
                            // This prevents the agent from being too restrictive
                        }
                    }
                    
                    if (parsedResponse.response) {
                        // Check for lookup language in response
                        if (this.containsLookupLanguage(parsedResponse.response)) {
                            console.warn('[CHAT SIMULATOR] Lookup language detected in response, but allowing response to proceed');
                            // Allow the response to proceed even if lookup language is detected
                            // This prevents the agent from being too restrictive
                        }
                        // Cache the response
                        this.responseCache.set(cacheKey, {
                            data: parsedResponse,
                            timestamp: Date.now()
                        });
                        
                        // Show agent response immediately
                        const totalTime = performance.now() - startTime;
                        console.log(`[CHAT SIMULATOR] Agent response time: ${totalTime.toFixed(2)}ms`);
                        
                        // Handle different response formats
                        let responseToReturn;
                        if (typeof parsedResponse.response === 'string') {
                            responseToReturn = parsedResponse.response;
                            console.log('[CHAT SIMULATOR] Using string response:', responseToReturn);
                        } else if (typeof parsedResponse.response === 'object') {
                            // Extract meaningful text from nested response object
                            responseToReturn = this.extractResponseFromObject(parsedResponse.response, parsedResponse);
                            console.log('[CHAT SIMULATOR] Using extracted object response:', responseToReturn);
                        } else {
                            responseToReturn = String(parsedResponse.response);
                            console.log('[CHAT SIMULATOR] Using string-converted response:', responseToReturn);
                        }
                        
                        console.log('[CHAT SIMULATOR] Final response to return:', responseToReturn);
                        
                        // Update other components AFTER returning response (non-blocking)
                        if (parsedResponse.interaction_details) {
                            setTimeout(() => {
                                this.updateComponentsAfterResponse(parsedResponse.interaction_details, parsedResponse.summary || 'Response generated from provided data', parsedResponse.descriptions, parsedResponse.subtitles, responseToReturn);
                            }, 50); // Minimal delay to ensure chat response is displayed first
                        }
                        
                        return responseToReturn;
                    } else {
                        // If no direct response field, try to extract a meaningful response from the JSON structure
                        console.log('[CHAT SIMULATOR] JSON parsed but no response field, extracting meaningful response');
                        
                        // Look for common response patterns in the JSON
                        let extractedResponse = '';
                        
                        if (parsedResponse.summary) {
                            extractedResponse = parsedResponse.summary;
                        } else if (parsedResponse.descriptions && Array.isArray(parsedResponse.descriptions) && parsedResponse.descriptions.length > 0) {
                            extractedResponse = parsedResponse.descriptions.join('. ');
                        } else if (parsedResponse.interaction_details && parsedResponse.interaction_details.output) {
                            extractedResponse = parsedResponse.interaction_details.output;
                        } else if (parsedResponse.content) {
                            extractedResponse = parsedResponse.content;
                        } else {
                            // Generate a helpful response based on available data
                            extractedResponse = this.generateFallbackResponseFromJSON(parsedResponse);
                        }
                        
                        // Still process interaction details if available
                        if (parsedResponse.interaction_details) {
                            setTimeout(() => {
                                this.updateComponentsAfterResponse(
                                    parsedResponse.interaction_details, 
                                    parsedResponse.summary || 'Response generated from provided data',
                                    parsedResponse.descriptions, 
                                    parsedResponse.subtitles,
                                    extractedResponse
                                );
                            }, 50);
                        }
                        
                        return extractedResponse;
                    }
                } catch (parseError) {
                    // If JSON parsing fails, return the content as plain text
                    console.log('[CHAT SIMULATOR] Response is not JSON, returning as plain text:', parseError.message);
                    console.log('[CHAT SIMULATOR] Raw content being returned:', content);
                    console.log('[CHAT SIMULATOR] Content length:', content.length);
                    console.log('[CHAT SIMULATOR] No interaction details available for non-JSON response');
                    return content;
                }
            } else if (data.response && data.interaction_details && data.summary) {
                // Fallback for old server format
                setTimeout(() => {
                    this.updateComponentsAfterResponse(data.interaction_details, data.summary, data.descriptions, data.subtitles, data.response);
                }, 50);
                return data.response;
            } else if (data.content) {
                // Fallback for old format - no interaction details available
                return data.content.trim();
            } else if (data.error) {
                throw new Error(data.error);
            } else {
                throw new Error('Invalid response format from LLM gateway');
            }

        } catch (error) {
            console.error('[CHAT SIMULATOR] Error calling server:', error);
            throw error;
        }
    }

    generateCacheKey(userMessage) {
        // Create a cache key that includes conversation history for proper context
        const historyContext = this.conversationHistory.map(msg => 
            `${msg.role}:${msg.content}`
        ).join('|');
        return `${userMessage.toLowerCase().trim()}|${historyContext}`;
    }

    // Extract meaningful response text from a nested response object
    extractResponseFromObject(responseObj, fullResponse) {
        try {
            console.log('[CHAT SIMULATOR] Extracting response from nested object:', responseObj);
            
            // Check if the response object has a topic and actions (like the user's example)
            if (responseObj.topic && responseObj.actions) {
                const topic = responseObj.topic;
                const actions = responseObj.actions;
                
                // Build a helpful response about the topic and actions
                let response = `I can help you with ${topic.toLowerCase()}. `;
                
                if (Array.isArray(actions) && actions.length > 0) {
                    response += `Here's what I can do: ${actions.join(', ')}.`;
                }
                
                // Add summary if available from the full response
                if (fullResponse.summary) {
                    response += ` ${fullResponse.summary}`;
                }
                
                return response.trim();
            }
            
            // If it has a message or text field, use that
            if (responseObj.message) {
                return responseObj.message;
            }
            if (responseObj.text) {
                return responseObj.text;
            }
            
            // Fall back to using the full response to generate a meaningful message
            return this.generateFallbackResponseFromJSON(fullResponse);
            
        } catch (error) {
            console.error('[CHAT SIMULATOR] Error extracting response from object:', error);
            return this.generateFallbackResponseFromJSON(fullResponse);
        }
    }

    // Generate a helpful fallback response from JSON structure
    generateFallbackResponseFromJSON(jsonData) {
        try {
            console.log('[CHAT SIMULATOR] Generating fallback response from JSON data');
            
            // Try to construct a meaningful response based on available data
            let response = '';
            
            // Check for topic information
            if (jsonData.interaction_details && jsonData.interaction_details.topic) {
                response += `I can help you with ${jsonData.interaction_details.topic.toLowerCase()}. `;
            }
            
            // Check for actions
            if (jsonData.interaction_details && jsonData.interaction_details.actions && Array.isArray(jsonData.interaction_details.actions)) {
                const actions = jsonData.interaction_details.actions;
                if (actions.length > 0) {
                    response += `I'll help you with the following: ${actions.join(', ')}. `;
                }
            }
            
            // Check for descriptions array
            if (jsonData.descriptions && Array.isArray(jsonData.descriptions)) {
                if (jsonData.descriptions.length > 0) {
                    response += jsonData.descriptions[0] + ' ';
                }
            }
            
            // If we still don't have a good response, provide a generic helpful message
            if (response.trim().length === 0) {
                response = "I'm here to help you with your Lennar Homes inquiry. How can I assist you today?";
            }
            
            return response.trim();
            
        } catch (error) {
            console.error('[CHAT SIMULATOR] Error generating fallback response from JSON:', error);
            return "I'm here to help you with your Lennar Homes inquiry. How can I assist you today?";
        }
    }

    // Update interaction details in background (non-blocking)
    async updateInteractionDetailsInBackground(interactionDetails, summary, descriptions, subtitles) {
        try {
            // Update interaction details with animation, including descriptions and subtitles
            await this.updateInteractionDetails(
                interactionDetails, 
                summary, 
                descriptions, 
                subtitles
            );
        } catch (error) {
            console.error('[SIMULATOR] Error updating interaction details in background:', error);
        }
    }

    // Update all components after agent response is displayed
    async updateComponentsAfterResponse(interactionDetails, summary, descriptions, subtitles, agentResponse = '') {
        try {
            console.log('[SIMULATOR] Updating components after response display...');
            
            // Step 1: Update interaction details
            await this.updateInteractionDetails(
                interactionDetails, 
                summary, 
                descriptions, 
                subtitles,
                agentResponse
            );
            
            console.log('[SIMULATOR] Interaction details updated');
            
            // Step 2: Update trace waterfall
            if (window.traceWaterfall) {
                await window.traceWaterfall.generateNewTrace(interactionDetails);
                console.log('[SIMULATOR] Trace waterfall updated');
            }
            
            console.log('[SIMULATOR] All components updated successfully');
            
        } catch (error) {
            console.error('[SIMULATOR] Error updating components after response:', error);
        }
    }

    // Generate dynamic description for popover
    async generateDynamicDescription(type, value, index) {
        // Since the API endpoint doesn't exist, use fallback descriptions
        console.log('[SIMULATOR] Using fallback description (API not available)');
        return this.getFallbackDescription(type, value);
    }

    // Generate dynamic subtitle for popover
    async generateDynamicSubtitle(type, value, index) {
        // Since the API endpoint doesn't exist, use fallback subtitles
        console.log('[SIMULATOR] Using fallback subtitle (API not available)');
        return this.getFallbackSubtitle(type, value, this.currentInteractionDetails);
    }

    // Create loading popover content
    createLoadingPopoverContent(type, value) {
        const icons = {
            topic: 'img/Standard Icons/T/topic2.svg',
            action: 'img/Standard Icons/F/flow.svg',
            variable: 'img/Standard Icons/V/variable.svg',
            retrieval: 'img/Standard Icons/D/database.svg',
            output: 'img/Standard Icons/L/live_chat.svg'
        };
        
        const icon = icons[type] || icons.topic;
        
        return `
            <div class="popover-header">
                <div class="popover-icon">
                    <img src="${icon}" alt="${type} Icon">
                </div>
                <h4 class="popover-title">${value}</h4>
            </div>
            <div class="popover-description">
                <div class="loading-spinner">
                    <div class="spinner"></div>
                    <span>Generating description...</span>
                </div>
            </div>
        `;
    }

    // Create basic fallback popover content
    createBasicPopoverContent(type, value, index) {
        const icons = {
            topic: 'img/Standard Icons/T/topic2.svg',
            action: 'img/Standard Icons/F/flow.svg',
            variable: 'img/Standard Icons/V/variable.svg',
            retrieval: 'img/Standard Icons/D/database.svg',
            output: 'img/Standard Icons/L/live_chat.svg'
        };
        
        const icon = icons[type] || icons.topic;
        const description = this.getFallbackDescription(type, value);
        const subtitle = this.getFallbackSubtitle(type, value, this.currentInteractionDetails);
        
        return `
            <div class="popover-header">
                <div class="popover-icon">
                    <img src="${icon}" alt="${type} Icon">
                </div>
                <h4 class="popover-title">${value}</h4>
            </div>
            <div class="popover-description">${description}</div>
            <div class="popover-subtitle">${subtitle}</div>
        `;
    }

    renderMarkdown(text) {
        // Escape HTML first to prevent XSS
        let html = this.escapeHtml(text);
        
        // Split into lines for better list processing
        const lines = html.split('\n');
        const processedLines = [];
        let inList = false;
        let listType = '';
        let listItems = [];
        
        for (let i = 0; i < lines.length; i++) {
            const line = lines[i];
            
            // Check for unordered list items
            const unorderedMatch = line.match(/^(\s*)[-*+]\s+(.+)$/);
            // Check for ordered list items
            const orderedMatch = line.match(/^(\s*)(\d+)\.\s+(.+)$/);
            
            if (unorderedMatch || orderedMatch) {
                const match = unorderedMatch || orderedMatch;
                const indent = match[1];
                const content = unorderedMatch ? match[2] : match[3];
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
                let processedContent = content;
                processedContent = this.processInlineMarkdown(processedContent);
                
                // For ordered lists, we need to ensure proper numbering
                if (currentType === 'ol') {
                    // Extract the original number from the line
                    const numberMatch = line.match(/^(\s*)(\d+)\.\s+(.+)$/);
                    if (numberMatch) {
                        const originalNumber = parseInt(numberMatch[2]);
                        // Add the number to the content to ensure it displays correctly
                        listItems.push(`<li>${originalNumber}. ${processedContent}</li>`);
                    } else {
                        listItems.push(`<li>${processedContent}</li>`);
                    }
                } else {
                    listItems.push(`<li>${processedContent}</li>`);
                }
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
        
        // Join lines and process headers
        html = processedLines.join('\n');
        
        // Headers: # Header, ## Header, ### Header
        html = html.replace(/^### (.*$)/gm, '<h3>$1</h3>');
        html = html.replace(/^## (.*$)/gm, '<h2>$1</h2>');
        html = html.replace(/^# (.*$)/gm, '<h1>$1</h1>');
        
        // Blockquotes: > text
        html = html.replace(/^> (.*$)/gm, '<blockquote>$1</blockquote>');
        
        // Horizontal rules: --- or ***
        html = html.replace(/^---$/gm, '<hr>');
        html = html.replace(/^\*\*\*$/gm, '<hr>');
        
        // Code blocks: ```code```
        html = html.replace(/```([\s\S]*?)```/g, '<pre><code>$1</code></pre>');
        
        // Convert line breaks to <br> tags, but preserve list structure and block elements
        html = html.replace(/\n/g, '<br>');
        
        // Clean up excessive line breaks
        html = html.replace(/(<br>\s*){2,}/g, '<br>');
        
        // Remove <br> tags that are directly before or after block elements
        html = html.replace(/(<br>\s*)(<[uo]l>)/g, '$2');
        html = html.replace(/(<\/[uo]l>)(\s*<br>)/g, '$1');
        html = html.replace(/(<br>\s*)(<blockquote>)/g, '$2');
        html = html.replace(/(<\/blockquote>)(\s*<br>)/g, '$1');
        html = html.replace(/(<br>\s*)(<pre>)/g, '$2');
        html = html.replace(/(<\/pre>)(\s*<br>)/g, '$1');
        html = html.replace(/(<br>\s*)(<hr>)/g, '$2');
        html = html.replace(/(<hr>)(\s*<br>)/g, '$1');
        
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

    escapeHtml(text) {
        const div = document.createElement('div');
        div.textContent = text;
        return div.innerHTML;
    }

    renderMessages() {
        const messagesContainer = document.getElementById('chat-messages');
        if (!messagesContainer) {
            console.error('[CHAT SIMULATOR] Messages container not found');
            return;
        }

        console.log('[CHAT SIMULATOR] Rendering', this.chatMessages.length, 'messages');
        console.log('[CHAT SIMULATOR] Container scrollHeight:', messagesContainer.scrollHeight);
        console.log('[CHAT SIMULATOR] Container clientHeight:', messagesContainer.clientHeight);

        messagesContainer.innerHTML = this.chatMessages.map(message => {
            const isAssistant = message.type === 'assistant';
            const messageClass = isAssistant ? 'chat-message chat-assistant-message' : 'chat-message chat-user-message';
            const bubbleClass = isAssistant ? 'chat-message-bubble chat-assistant-bubble' : 'chat-message-bubble chat-user-bubble';
            
            // Handle typing indicator - render as plain text without bubble
            if (message.isTyping) {
                return `
                    <div class="${messageClass}">
                        <div class="chat-typing-text">
                            <div class="message-content">${message.content}</div>
                        </div>
                    </div>
                `;
            }
            
            // Apply markdown rendering for assistant messages
            const messageContent = isAssistant ? this.renderMarkdown(message.content) : this.escapeHtml(message.content);
            
            return `
                <div class="${messageClass}">
                    <div class="${bubbleClass}">
                        <div class="message-content">${messageContent}</div>
                    </div>
                    <div class="chat-message-meta ${isAssistant ? 'chat-assistant-meta' : 'chat-user-meta'}">
                        ${isAssistant ? `<span class="chat-sender">${message.sender}</span> • ` : ''}
                        <span class="chat-timestamp">${message.timestamp}</span>
                    </div>
                </div>
            `;
        }).join('');

        // Scroll to bottom with multiple approaches to ensure it works
        const scrollToBottom = () => {
            messagesContainer.scrollTop = messagesContainer.scrollHeight;
            // Also try using scrollIntoView as a fallback
            const lastMessage = messagesContainer.lastElementChild;
            if (lastMessage) {
                lastMessage.scrollIntoView({ behavior: 'smooth', block: 'end' });
            }
        };
        
        // Use requestAnimationFrame to ensure DOM is updated
        requestAnimationFrame(() => {
            scrollToBottom();
        });
        
        console.log('[CHAT SIMULATOR] Scrolled to bottom, scrollTop:', messagesContainer.scrollTop);
        console.log('[CHAT SIMULATOR] Can scroll:', messagesContainer.scrollHeight > messagesContainer.clientHeight);
        console.log('[CHAT SIMULATOR] Container dimensions - scrollHeight:', messagesContainer.scrollHeight, 'clientHeight:', messagesContainer.clientHeight, 'offsetHeight:', messagesContainer.offsetHeight);
    }

    addMessage(content, type = 'user') {
        const now = new Date();
        const timestamp = now.toLocaleTimeString('en-US', { 
            hour: 'numeric', 
            minute: '2-digit',
            hour12: true 
        }).toLowerCase();

        const message = {
            type: type,
            content: content,
            timestamp: timestamp,
            sender: type === 'assistant' ? this.agentName : undefined
        };

        this.chatMessages.push(message);
        
        // Add to conversation history
        this.conversationHistory.push({
            role: type === 'user' ? 'user' : 'assistant',
            content: content,
            timestamp: now.toISOString()
        });
        
        this.renderMessages();
    }

    setupEventListeners() {
        const chatInput = document.getElementById('chat-input');
        const voiceButton = document.getElementById('chat-voice-button');
        const messagesContainer = document.getElementById('chat-messages');

        if (chatInput) {
            chatInput.addEventListener('keypress', async (e) => {
                if (e.key === 'Enter' && chatInput.value.trim()) {
                    const message = chatInput.value.trim();
                    this.addMessage(message, 'user');
                    chatInput.value = '';
                    
                    // Show typing indicator
                    this.addTypingIndicator();
                    
                    // Generate LLM response
                    try {
                        const response = await this.generateLLMResponse(message);
                        console.log('[CHAT SIMULATOR] Response received from generateLLMResponse:', response);
                        console.log('[CHAT SIMULATOR] Response type:', typeof response);
                        console.log('[CHAT SIMULATOR] Response length:', response?.length);
                        this.removeTypingIndicator();
                        this.addMessage(response, 'assistant');
                    } catch (error) {
                        this.removeTypingIndicator();
                        this.addMessage("I'm here to help! How can I assist you today?", 'assistant');
                        
                        // Update interaction details with error state
                        await this.updateInteractionDetails({
                            topic: 'Error',
                            actions: ['Error Handling'],
                            variables: [],
                            retrieval: 'None',
                            output: 'Error Response'
                        }, 'The agent encountered an error while processing the request and provided a fallback response.');
                    }
                }
            });
        }

        if (voiceButton) {
            voiceButton.addEventListener('click', () => {
                console.log('[CHAT SIMULATOR] Voice button clicked');
                // Voice functionality can be added here
            });
        }

        // Add global click listener to hide popovers when clicking outside
        document.addEventListener('click', (e) => {
            if (!e.target.closest('.popover') && !e.target.closest('.step-link')) {
                this.hidePopover();
            }
        });

        console.log('[SIMULATOR] Event listeners set up');
    }

    // Generate all popover descriptions in a single LLM call
    async generateAllPopoverDescriptions() {
        console.log('[SIMULATOR] Generating all popover descriptions in single call...');
        
        const stepLinks = this.rightPanel.querySelectorAll('.step-link');
        const descriptions = {};
        const subtitles = {};
        
        try {
            // Prepare all steps for batch generation
            const steps = [];
            for (let i = 0; i < stepLinks.length; i++) {
                const link = stepLinks[i];
                const type = link.dataset.type;
                const value = link.dataset.value;
                const index = link.dataset.index;
                
                if (type && value) {
                    steps.push({ type, value, index });
                }
            }
            
            if (steps.length === 0) {
                console.log('[SIMULATOR] No steps to generate descriptions for');
                return;
            }
            
            // Generate all descriptions in a single API call
            const batchResult = await this.generateBatchDescriptions(steps);
            
            // Store the results
            this.currentDescriptions = batchResult.descriptions;
            this.currentSubtitles = batchResult.subtitles;
            
            console.log('[SIMULATOR] All popover descriptions generated successfully in single call');
            
        } catch (error) {
            console.error('[SIMULATOR] Error generating batch descriptions:', error);
            
            // Fallback to individual generation
            console.log('[SIMULATOR] Falling back to individual generation...');
            await this.generateIndividualDescriptions(stepLinks);
        }
    }

    // Generate all descriptions in a single LLM call
    async generateBatchDescriptions(steps) {
        // Since the API endpoint doesn't exist, use fallback descriptions
        console.log('[SIMULATOR] Using fallback batch descriptions (API not available)');
        
        const descriptions = {};
        const subtitles = {};
        
        steps.forEach(step => {
            const key = step.type === 'action' ? `action_${step.index}` : step.type;
            descriptions[key] = this.getFallbackDescription(step.type, step.value);
            subtitles[key] = this.getFallbackSubtitle(step.type, step.value, this.currentInteractionDetails);
        });
        
        return { descriptions, subtitles };
    }

    // Create batch prompt for all descriptions
    createBatchDescriptionPrompt(steps) {
        let prompt = `You are a customer service AI expert. Generate specific descriptions and subtitles for multiple interaction steps.

IMPORTANT REQUIREMENTS:
- For TOPIC subtitles: Say "Selected from X topics" (where X is the number of available topics)
- For ACTION subtitles: Say "Selected from X actions" (where X is the number of available actions)
- For VARIABLE descriptions: List the actual variable names used, e.g., "Used variables: CustomerRecordId, HomeModel, CommunityName"
- For VARIABLE subtitles: Say "X local and Y global variables" (where X and Y are counts)
- For RETRIEVAL descriptions: Show the retrieved text chunk in quotes with ellipses, e.g., '"...Lennar Homes offers construction progress updates, design center appointments, and warranty services..."'
- For RETRIEVAL subtitles: Show the document title, e.g., "Lennar Customer Service Guide"

Please provide a JSON response with "descriptions" and "subtitles" objects containing the following keys:`;

        steps.forEach((step, i) => {
            const key = step.type === 'action' ? `action_${step.index}` : step.type;
            prompt += `\n- ${key}: ${step.type} "${step.value}"`;
        });

        prompt += `\n\nExample format:
{
  "descriptions": {
    "topic": "Classified customer inquiry as 'Home Construction' to route to appropriate handling workflow.",
    "action_0": "Executed 'Get_Construction_Progress' workflow to process customer request.",
    "variable": "Used variables: CustomerRecordId, HomeModel, CommunityLocation",
    "retrieval": '"...Lennar Homes construction progress includes foundation, framing, electrical, and final walkthrough stages..."',
    "output": "Formatted response as Text Response for optimal delivery."
  },
  "subtitles": {
    "topic": "Selected from 10 topics",
    "action_0": "Selected from 25 actions",
    "variable": "2 local and 1 global variables",
    "retrieval": "Lennar Customer Service Guide",
    "output": "Response format optimized"
  }
}

Please generate descriptions and subtitles for:`;

        steps.forEach((step, i) => {
            const key = step.type === 'action' ? `action_${step.index}` : step.type;
            prompt += `\n${i + 1}. ${key}: ${step.type} "${step.value}"`;
        });

        return prompt;
    }

    // Fallback to individual generation
    async generateIndividualDescriptions(stepLinks) {
        const descriptions = {};
        const subtitles = {};
        
        for (let i = 0; i < stepLinks.length; i++) {
            const link = stepLinks[i];
            const type = link.dataset.type;
            const value = link.dataset.value;
            const index = link.dataset.index;
            
            if (type && value) {
                try {
                    console.log(`[SIMULATOR] Generating individual description for ${type}: ${value}`);
                    
                    // Generate description and subtitle
                    const description = await this.generateDynamicDescription(type, value, index);
                    const subtitle = await this.generateDynamicSubtitle(type, value, index);
                    
                    // Store with appropriate key
                    const key = type === 'action' ? `action_${index}` : type;
                    descriptions[key] = description;
                    subtitles[key] = subtitle;
                    
                    console.log(`[SIMULATOR] Generated individual description for ${key}`);
                } catch (error) {
                    console.error(`[SIMULATOR] Error generating individual description for ${type}:`, error);
                    // Use fallback descriptions
                    const key = type === 'action' ? `action_${index}` : type;
                    descriptions[key] = this.getFallbackDescription(type, value);
                    subtitles[key] = this.getFallbackSubtitle(type, value, this.currentInteractionDetails);
                }
            }
        }
        
        // Store the generated descriptions and subtitles
        this.currentDescriptions = descriptions;
        this.currentSubtitles = subtitles;
    }



    // Method to set up popover event listeners
    setupPopoverListeners() {
        const stepLinks = this.rightPanel.querySelectorAll('.step-link');
        console.log(`[SIMULATOR] Setting up popover listeners for ${stepLinks.length} step links`);
        
        stepLinks.forEach(link => {
            link.addEventListener('mouseenter', (e) => {
                const type = e.target.dataset.type;
                const value = e.target.dataset.value;
                const index = e.target.dataset.index;
                console.log(`[SIMULATOR] Mouse enter on step link: ${type} = ${value}`);
                
                if (type && value && this.currentDescriptions && this.currentSubtitles) {
                    // Use pre-generated descriptions
                    const description = this.getDescriptionForStep(type, index);
                    const subtitle = this.getSubtitleForStep(type, index);
                    const content = this.createPopoverContentFromData(type, value, description, subtitle);
                    this.showPopover(e.target, content);
                }
            });
            
            link.addEventListener('mouseleave', () => {
                console.log('[SIMULATOR] Mouse leave on step link, hiding popover');
                this.hidePopover();
            });
        });
    }

    // Helper method to get description for a step
    getDescriptionForStep(type, index) {
        if (type === 'action' && index !== undefined) {
            return this.currentDescriptions[`action_${index}`] || this.getFallbackDescription(type, 'action');
        }
        return this.currentDescriptions[type] || this.getFallbackDescription(type, 'value');
    }

    // Helper method to get subtitle for a step
    getSubtitleForStep(type, index) {
        if (type === 'action' && index !== undefined) {
            return this.currentSubtitles[`action_${index}`] || this.getFallbackSubtitle(type, 'action', this.currentInteractionDetails);
        }
        return this.currentSubtitles[type] || this.getFallbackSubtitle(type, 'value', this.currentInteractionDetails);
    }

    // Create popover content from pre-generated data
    createPopoverContentFromData(type, data, description, subtitle) {
        const icons = {
            topic: 'img/Standard Icons/T/topic2.svg',
            action: 'img/Standard Icons/F/flow.svg',
            variable: 'img/Standard Icons/V/variable.svg',
            retrieval: 'img/Standard Icons/D/database.svg',
            output: 'img/Standard Icons/L/live_chat.svg'
        };
        
        const icon = icons[type] || icons.topic;
        
        // Clean up description and subtitle by removing quotes
        const cleanDescription = description.replace(/^["']|["']$/g, '').trim();
        const cleanSubtitle = subtitle.replace(/^["']|["']$/g, '').trim();
        
        // For variables, use the full text instead of just the number
        let title = data;
        if (type === 'variable') {
            title = `${data} variables`;
        } else if (type === 'output') {
            title = 'Agent Response';
        }
        
        // For output type, show the agent's response instead of description
        let content = '';
        if (type === 'output') {
            const agentResponse = this.currentAgentResponse || 'No response available';
            content = `
                <div class="popover-header">
                    <div class="popover-icon">
                        <img src="${icon}" alt="${type} Icon">
                    </div>
                    <h4 class="popover-title">${title}</h4>
                </div>
                <div class="popover-description">${agentResponse}</div>
            `;
        } else {
            content = `
                <div class="popover-header">
                    <div class="popover-icon">
                        <img src="${icon}" alt="${type} Icon">
                    </div>
                    <h4 class="popover-title">${title}</h4>
                </div>
                <div class="popover-description">${cleanDescription}</div>
                <div class="popover-subtitle">${cleanSubtitle}</div>
            `;
        }
        
        return content;
    }

    addTypingIndicator() {
        // Array of cheeky loading messages
        const loadingMessages = [
            "Getting to work...",
            "One moment...",
            "Hold tight...",
            "Working on it...",
            "Thinking hard...",
            "Finding the best answer...",
            "Hang on...",
            "Just a second...",
            "Processing...",
            "Just a moment...",
            "Please wait...",
            "Hold on...",
            "One moment...",
            "Working on it...",
            "Just a second..."
        ];
        
        // Randomly select a loading message
        const randomMessage = loadingMessages[Math.floor(Math.random() * loadingMessages.length)];
        
        const typingMessage = {
            type: 'assistant',
            content: randomMessage,
            timestamp: this.getCurrentTime(),
            sender: this.agentName,
            isTyping: true
        };
        
        this.chatMessages.push(typingMessage);
        this.renderMessages();
    }

    removeTypingIndicator() {
        this.chatMessages = this.chatMessages.filter(msg => !msg.isTyping);
        this.renderMessages();
    }

    // Method to update left panel content
    updateLeftPanel(content) {
        if (this.leftPanel) {
            this.leftPanel.querySelector('.panel-content').innerHTML = content;
        }
    }

    // Method to update right panel content
    updateRightPanel(content) {
        if (this.rightPanel) {
            this.rightPanel.querySelector('.panel-content').innerHTML = content;
        }
    }

    // Method to reset simulator state
    reset() {
        console.log('[SIMULATOR] Resetting simulator...');
        this.chatMessages = [];
        this.conversationHistory = [];
        this.currentInteractionDetails = null;
        this.isAnimating = false;
        this.responseCache.clear(); // Clear cache on reset
        this.initializePanels();
    }

    // Method to clear cache
    clearCache() {
        console.log('[SIMULATOR] Clearing response cache...');
        this.responseCache.clear();
    }

    // Method to clear interaction details and show empty state
    clearInteractionDetails() {
        this.currentInteractionDetails = null;
        this.isAnimating = false;
        this.showEmptyState();
    }

    // Method to destroy simulator instance
    destroy() {
        console.log('[SIMULATOR] Destroying simulator...');
        this.isInitialized = false;
        // Clean up any resources, event listeners, etc.
    }
}

// Create global simulator instance
window.simulator = new Simulator();

// Export for use in other modules
if (typeof module !== 'undefined' && module.exports) {
    module.exports = Simulator;
}
