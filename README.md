# Voice Agent 🎙️

A real-time voice agent that combines three powerful AI technologies:
- **Whisper** (Speech-to-Text) - Transcribes your speech
- **Qwen LLM** (Text Generation) - Generates intelligent responses
- **Kokoro** (Text-to-Speech) - Converts responses back to speech

## How It Works

1. **Record**: Click and hold the record button, then speak
2. **Transcribe**: Your speech is transcribed using Whisper
3. **Process**: The transcript is sent to Qwen LLM for response generation
4. **Speak**: The LLM response is converted to speech using Kokoro and played back

## Deployment

This app can be easily deployed to Railway. See [DEPLOY.md](./DEPLOY.md) for detailed deployment instructions.

**Quick Railway deployment:**
1. Push your code to GitHub
2. Create a new project on [railway.app](https://railway.app)
3. Connect your GitHub repo
4. Set root directory to `voiceagent`
5. Railway will auto-deploy!

## Quick Start

### Option 1: Using the Run Script (Easiest)

```bash
# Navigate to the voiceagent directory
cd voiceagent

# Make the script executable (first time only)
chmod +x run.sh

# Run the script
./run.sh
```

Then open `http://localhost:8000` in your browser.

### Option 2: Python HTTP Server

```bash
# Navigate to the voiceagent directory
cd voiceagent

# Start a simple HTTP server
python3 -m http.server 8000

# Or if python3 doesn't work, try:
python -m http.server 8000
```

Then open `http://localhost:8000` in your browser.

**Note**: Press `Ctrl+C` to stop the server when you're done.

### Option 3: Using Node.js

If you have Node.js installed:

```bash
# Navigate to the voiceagent directory
cd voiceagent

# Using npx serve (installs automatically)
npx serve .

# Or using http-server
npx http-server -p 8000
```

### Option 4: VS Code Live Server

If you use VS Code:
1. Install the [Live Server extension](https://marketplace.visualstudio.com/items?itemName=ritwickdey.LiveServer)
2. Right-click on `index.html`
3. Select "Open with Live Server"

### Option 5: Any Other Static File Server

You can use any static file server of your choice - just make sure it serves the files from the `voiceagent` directory.

## Usage

1. Open the application in a modern browser (Chrome, Firefox, Edge)
2. Grant microphone permissions when prompted
3. Wait for models to load (first time may take a while)
4. Click and hold the record button
5. Speak your message
6. Release the button to process
7. Listen to the AI response

## Features

- 🎤 Push-to-talk recording
- 🤖 Real-time AI responses
- 🔊 Natural voice synthesis
- 💬 Conversation history display
- 📱 Mobile-friendly interface

## Technical Details

### Models Used

- **Whisper**: `Xenova/whisper-tiny.en` - Fast, English-only transcription
- **Qwen**: `Xenova/Qwen1.5-0.5B-Chat` - Lightweight chat model
- **Kokoro**: `Xenova/kokoro-82m` - High-quality text-to-speech

All models run entirely in the browser using WebAssembly and WebGPU acceleration via the Transformers.js library.

## Browser Requirements

- Modern browser with WebAssembly support
- WebGPU support (recommended for faster processing)
- Microphone access permissions
- At least 2GB of available RAM

## Notes

- First load will download models (~500MB total), subsequent loads use browser cache
- Processing time depends on your device's capabilities
- Ensure a stable internet connection for the initial model download
- Models run locally in your browser - no data is sent to external servers

## Troubleshooting

**Microphone not working:**
- Check browser permissions
- Ensure HTTPS or localhost (some browsers require this)

**Models not loading:**
- Check internet connection (needed for initial download)
- Clear browser cache and try again
- Check browser console for errors

**Slow processing:**
- Use a device with WebGPU support
- Close other browser tabs
- Consider using smaller models in the code
