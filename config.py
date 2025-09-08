"""
Configuration settings for the Agentforce Builder server
"""
import os

class Config:
    """Server configuration class"""
    
    # Server settings
    PORT = int(os.getenv('PORT', 3003))
    HOST = os.getenv('HOST', '')
    
    # API settings
    OPENAI_API_KEY = os.getenv('OPENAI_API_KEY', 'sk-Zaya72_-mF3CvxTNeu3bdw')
    OPENAI_URL = os.getenv('OPENAI_URL', 'https://eng-ai-model-gateway.sfproxy.devx-preprod.aws-esvc1-useast2.aws.sfdc.cl/chat/completions')
    
    # Model settings
    DEFAULT_MODEL = os.getenv('DEFAULT_MODEL', 'gpt-4o')
    MAX_TOKENS = int(os.getenv('MAX_TOKENS', 1024))
    
    # File settings
    DEFAULT_FILENAME = os.getenv('DEFAULT_FILENAME', 'af-script.yaml')
    
    # CORS settings
    CORS_ORIGIN = os.getenv('CORS_ORIGIN', '*')
    CORS_METHODS = os.getenv('CORS_METHODS', 'POST, OPTIONS')
    CORS_HEADERS = os.getenv('CORS_HEADERS', 'Content-Type')
    
    # Heroku settings
    @classmethod
    def is_heroku(cls):
        """Check if running on Heroku"""
        return 'DYNO' in os.environ
    
    @classmethod
    def is_demo_mode(cls):
        """Check if the server is running in demo mode"""
        return cls.OPENAI_API_KEY == 'YOUR_OPENAI_API_KEY_HERE'
    
    @classmethod
    def get_system_prompt(cls):
        """Get the system prompt for the AI assistant"""
        return """You are a precise and helpful coding assistant for developers—respond with clean, correct, and minimal code or concise technical guidance. You are specifically helping with Agentforce Builder, a tool for creating and configuring AI agents. You help users with YAML configuration, agent development, troubleshooting, and best practices."""
