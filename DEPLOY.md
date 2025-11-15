# Deploying to Railway

This guide will help you deploy the Voice Agent application to Railway.

## Prerequisites

1. A Railway account (sign up at [railway.app](https://railway.app))
2. Git installed on your machine
3. The Railway CLI (optional, but recommended)

## Deployment Steps

### Option 1: Deploy via Railway Dashboard (Easiest)

1. **Create a new project on Railway:**
   - Go to [railway.app](https://railway.app)
   - Click "New Project"
   - Select "Deploy from GitHub repo" (if your code is on GitHub) or "Empty Project"

2. **If deploying from GitHub:**
   - Connect your GitHub account
   - Select the repository containing the `voiceagent` folder
   - Railway will auto-detect the project

3. **If deploying manually:**
   - Click "New Project" → "Empty Project"
   - Click "New" → "GitHub Repo"
   - Select your repository
   - In the settings, set the **Root Directory** to `voiceagent`

4. **Configure the deployment:**
   - Railway will automatically detect Node.js from `package.json`
   - It will run `npm install` and `npm start`
   - The app will be available at the provided Railway URL

5. **Set environment variables (if needed):**
   - Railway should automatically set the `PORT` environment variable
   - No additional environment variables are needed for this app

### Option 2: Deploy via Railway CLI

1. **Install Railway CLI:**
   ```bash
   npm i -g @railway/cli
   ```

2. **Login to Railway:**
   ```bash
   railway login
   ```

3. **Navigate to the voiceagent directory:**
   ```bash
   cd voiceagent
   ```

4. **Initialize Railway:**
   ```bash
   railway init
   ```

5. **Deploy:**
   ```bash
   railway up
   ```

6. **Get your URL:**
   ```bash
   railway domain
   ```

### Option 3: Deploy from Local Directory

1. **Create a Railway project:**
   - Go to railway.app
   - Create a new project
   - Select "Empty Project"

2. **Install Railway CLI and deploy:**
   ```bash
   npm i -g @railway/cli
   railway login
   cd voiceagent
   railway link  # Link to your Railway project
   railway up    # Deploy
   ```

## Important Notes

### HTTPS Requirement
- Railway provides HTTPS by default
- This is **required** for microphone access in browsers
- Modern browsers only allow microphone access on HTTPS or localhost

### Port Configuration
- Railway sets the `PORT` environment variable automatically
- The server.js file uses `process.env.PORT || 3000`
- No manual configuration needed

### Static Files
- All files in the `voiceagent` directory will be served
- Ensure `index.html`, `app.js`, and `style.css` are included
- Models are loaded from CDN, so no large files to deploy

### Custom Domain
1. Go to your Railway project settings
2. Click "Settings" → "Domains"
3. Add a custom domain or use the Railway-provided domain

## Troubleshooting

### Build Fails
- Ensure `node_modules` is not committed (check `.gitignore`)
- Verify Node.js version is 18+ (set in `package.json` engines)

### App Not Loading
- Check Railway logs: `railway logs` or view in dashboard
- Ensure all files are in the `voiceagent` directory
- Verify the root directory is set correctly in Railway settings

### Microphone Not Working
- Verify the site is accessed via HTTPS (Railway provides this)
- Check browser console for errors
- Ensure microphone permissions are granted

### Models Not Loading
- Models are loaded from CDN, so ensure internet connection
- Check browser console for CDN loading errors
- First load may take time to download models

## Post-Deployment

1. **Test the deployment:**
   - Visit your Railway URL
   - Click "Record" button
   - Allow microphone access
   - Test a voice interaction

2. **Monitor logs:**
   ```bash
   railway logs
   ```

3. **Update deployment:**
   - Push changes to GitHub
   - Railway will auto-deploy (if auto-deploy is enabled)
   - Or run `railway up` manually

## Environment Variables

Currently, no environment variables are required. The app works entirely in the browser using:
- Transformers.js (from CDN)
- Kokoro-js (from CDN)
- All models loaded from Hugging Face CDN

## Cost

- Railway offers a free tier with generous limits
- Static site deployment is very lightweight
- Models are loaded from CDN, not Railway servers
- Should easily fit within free tier limits

