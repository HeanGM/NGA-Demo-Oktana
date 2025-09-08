// Client-side configuration
const CONFIG = {
    OPENAI_API_KEY: 'sk-Zaya72_-mF3CvxTNeu3bdw',
    OPENAI_URL: 'https://eng-ai-model-gateway.sfproxy.devx-preprod.aws-esvc1-useast2.aws.sfdc.cl/chat/completions',
    DEFAULT_MODEL: 'gpt-4o',
    // Dynamic server URL - will use current host for production, localhost for development
    SERVER_URL: window.location.protocol + '//' + window.location.host
};
