# Heroku Deployment Guide

## Quick Deploy Button
[![Deploy](https://www.herokucdn.com/deploy/button.svg)](https://heroku.com/deploy?template=https://github.com/jmsfmc/agentforce-builder)

## Manual Deployment Steps

### 1. Install Heroku CLI
```bash
# macOS
brew install heroku/brew/heroku

# Or download from: https://devcenter.heroku.com/articles/heroku-cli
```

### 2. Login to Heroku
```bash
heroku login
```

### 3. Create Heroku App (if not already created)
```bash
heroku create agentforce-builder
```

### 4. Set Environment Variables
```bash
heroku config:set OPENAI_API_KEY=your_actual_api_key_here
heroku config:set DEFAULT_MODEL=gpt-4o
heroku config:set MAX_TOKENS=1024
```

### 5. Deploy
```bash
git push heroku main
```

### 6. Open Your App
```bash
heroku open
```

## Alternative: One-Click Deploy
Click the "Deploy to Heroku" button above and configure your environment variables in the Heroku dashboard.

## Troubleshooting

### Push Hanging
If `git push heroku main` hangs:
1. Make sure you're logged in: `heroku auth:whoami`
2. Check your internet connection
3. Try: `git push heroku main --verbose`

### Authentication Issues
```bash
# Re-authenticate
heroku logout
heroku login
```

### Environment Variables
Set your API key in Heroku dashboard:
1. Go to your app dashboard
2. Settings tab
3. Config Vars section
4. Add `OPENAI_API_KEY` with your actual key

## Production Notes
- Heroku uses ephemeral file system (files reset on restart)
- Consider using external storage for persistent files
- Monitor your app with `heroku logs --tail`
