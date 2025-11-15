import { pipeline, env } from '@xenova/transformers';

// Try to load kokoro-js dynamically (it may not be available via CDN)
let KokoroTTS = null;
async function loadKokoroJS() {
    try {
        // Try multiple CDN options for kokoro-js
        const cdnUrls = [
            'https://cdn.jsdelivr.net/npm/kokoro-js@latest/+esm',
            'https://esm.sh/kokoro-js@latest',
            'https://cdn.skypack.dev/kokoro-js@latest'
        ];
        
        for (const url of cdnUrls) {
            try {
                console.log(`Trying to load kokoro-js from ${url}...`);
                const kokoroModule = await import(url);
                if (kokoroModule && kokoroModule.KokoroTTS) {
                    KokoroTTS = kokoroModule.KokoroTTS;
                    console.log('Successfully loaded kokoro-js from', url);
                    return true;
                }
            } catch (err) {
                console.warn(`Failed to load from ${url}:`, err.message);
                continue;
            }
        }
        
        console.warn('Could not load kokoro-js from any CDN, will use Web Speech API fallback');
        return false;
    } catch (error) {
        console.warn('Could not load kokoro-js from CDN, will use Web Speech API fallback:', error);
        return false;
    }
}

// Configure transformers.js
env.allowLocalModels = false;
env.allowRemoteModels = true;

// Initialize models
let whisperProcessor = null;
let qwenProcessor = null;
let kokoroProcessor = null;

// UI Elements - ensure they exist
let recordButton, statusEl, loadingEl, transcriptEl, responseEl;

function initializeUI() {
    recordButton = document.getElementById('recordButton');
    statusEl = document.getElementById('status');
    loadingEl = document.getElementById('loading-indicator');
    transcriptEl = document.getElementById('transcript');
    responseEl = document.getElementById('response');
    
    if (!recordButton || !statusEl || !loadingEl || !transcriptEl || !responseEl) {
        console.error('UI elements not found!', {
            recordButton: !!recordButton,
            statusEl: !!statusEl,
            loadingEl: !!loadingEl,
            transcriptEl: !!transcriptEl,
            responseEl: !!responseEl
        });
        return false;
    }
    return true;
}

// Audio recording
let mediaRecorder = null;
let audioChunks = [];
let isRecording = false;
let audioStream = null;

// Initialize status will be called after UI is ready

// Initialize all models
async function initializeModels() {
    try {
        updateStatus('Loading Whisper (Speech-to-Text)...');
        whisperProcessor = await pipeline(
            'automatic-speech-recognition',
            'Xenova/whisper-tiny.en',
            { 
                quantized: true,
                progress_callback: (progress) => {
                    if (progress.status === 'loading_model') {
                        updateStatus(`Loading Whisper: ${Math.round(progress.progress * 100)}%`);
                    }
                }
            }
        );

        updateStatus('Loading Qwen (LLM)...');
        qwenProcessor = await pipeline(
            'text-generation',
            'Xenova/Qwen1.5-0.5B-Chat',
            {
                quantized: true,
                progress_callback: (progress) => {
                    if (progress.status === 'loading_model') {
                        updateStatus(`Loading Qwen: ${Math.round(progress.progress * 100)}%`);
                    }
                }
            }
        );

        updateStatus('Loading Text-to-Speech...');
        // Try to load Kokoro TTS, fallback to Web Speech API if not available
        const kokoroAvailable = await loadKokoroJS();
        if (kokoroAvailable && KokoroTTS) {
            try {
                kokoroProcessor = await KokoroTTS.from_pretrained('onnx-community/Kokoro-82M-v1.0-ONNX', {
                    dtype: 'q8', // Options: "fp32", "fp16", "q8", "q4", "q4f16" - q8 is a good balance
                    progress_callback: (progress) => {
                        if (progress.status === 'loading_model') {
                            updateStatus(`Loading Kokoro: ${Math.round(progress.progress * 100)}%`);
                        }
                    }
                });
                console.log('Kokoro TTS loaded successfully');
            } catch (error) {
                console.warn('Failed to load Kokoro model, using Web Speech API fallback:', error);
                kokoroProcessor = 'web-speech-api';
            }
        } else {
            console.log('Using Web Speech API for text-to-speech (kokoro-js not available)');
            kokoroProcessor = 'web-speech-api';
        }

        updateStatus('Ready');
        recordButton.disabled = false;
        console.log('All models initialized successfully');
    } catch (error) {
        console.error('Error initializing models:', error);
        updateStatus(`Error: ${error.message}`);
        // Still enable the button if Whisper is loaded (we need at least Whisper to work)
        if (whisperProcessor) {
            console.warn('Some models failed to load, but continuing with available models...');
            recordButton.disabled = false;
            updateStatus('Ready (some models unavailable)');
        }
    }
}

function updateStatus(message) {
    statusEl.textContent = message;
    if (message === 'Ready' || message.includes('Error')) {
        loadingEl.classList.add('hidden');
    } else {
        loadingEl.classList.remove('hidden');
    }
}

// Request microphone access and setup recording
async function setupRecording() {
    try {
        if (!audioStream) {
            audioStream = await navigator.mediaDevices.getUserMedia({ 
                audio: {
                    channelCount: 1,
                    sampleRate: 16000,
                    echoCancellation: true,
                    noiseSuppression: true
                }
            });
        }
        
        mediaRecorder = new MediaRecorder(audioStream, {
            mimeType: 'audio/webm;codecs=opus'
        });
        
        mediaRecorder.ondataavailable = (event) => {
            if (event.data.size > 0) {
                audioChunks.push(event.data);
            }
        };

        mediaRecorder.onstop = async () => {
            const audioBlob = new Blob(audioChunks, { type: 'audio/webm' });
            
            if (audioBlob.size === 0) {
                updateStatus('Error: No audio recorded. Please try again.');
                audioChunks = [];
                return;
            }
            
            audioChunks = [];
            
            // Process the audio through the pipeline
            await processAudio(audioBlob);
        };

        return true;
    } catch (error) {
        console.error('Error accessing microphone:', error);
        updateStatus('Error: Microphone access denied');
        return false;
    }
}

// Start recording
async function startRecording() {
    if (!mediaRecorder || mediaRecorder.state === 'recording') return;
    
    audioChunks = [];
    mediaRecorder.start(100); // Capture data every 100ms
    
    isRecording = true;
    recordButton.classList.add('recording');
    updateStatus('Recording...');
}

// Stop recording
function stopRecording() {
    if (!mediaRecorder || mediaRecorder.state === 'inactive') return;
    
    mediaRecorder.stop();
    isRecording = false;
    recordButton.classList.remove('recording');
    updateStatus('Processing...');
}

// Process audio through the pipeline
async function processAudio(audioBlob) {
    try {
        // Step 1: Speech-to-Text with Whisper
        updateStatus('Transcribing speech...');
        
        const audioArrayBuffer = await audioBlob.arrayBuffer();
        const audioContext = new (window.AudioContext || window.webkitAudioContext)();
        let audioData;
        
        try {
            audioData = await audioContext.decodeAudioData(audioArrayBuffer);
        } catch (error) {
            console.error('Error decoding audio data:', error);
            updateStatus('Error: Could not decode audio. Try recording again.');
            return;
        }
        
        // Convert AudioBuffer to format expected by Whisper (16kHz mono)
        let rawAudio = new Float32Array(audioData.getChannelData(0));
        let sampleRate = audioData.sampleRate;
        
        // Quick check if audio is too short
        if (audioData.duration < 0.3) {
            updateStatus('Error: Recording too short. Please speak longer.');
            return;
        }
        
        // Resample to 16kHz if needed - use faster linear interpolation
        if (sampleRate !== 16000) {
            rawAudio = resampleAudio(rawAudio, sampleRate, 16000);
            sampleRate = 16000;
        }
        
        // Quick check if audio has signal (faster than full max calculation)
        let maxAmplitude = 0;
        for (let i = 0; i < rawAudio.length; i += 100) { // Sample every 100th value
            const abs = Math.abs(rawAudio[i]);
            if (abs > maxAmplitude) maxAmplitude = abs;
        }
        
        if (maxAmplitude < 0.001) {
            updateStatus('Error: Audio is too quiet. Please speak louder.');
            return;
        }
        
        // Create audio for Whisper - only normalize if needed
        const normalizedAudio = new Float32Array(rawAudio);
        if (maxAmplitude > 1.0) {
            const scale = 1.0 / maxAmplitude;
            for (let i = 0; i < normalizedAudio.length; i++) {
                normalizedAudio[i] *= scale;
            }
        }
        
        // Call Whisper with optimized settings for speed
        let result;
        try {
            result = await whisperProcessor(normalizedAudio, {
                return_timestamps: false,
                task: 'transcribe',
                chunk_length_s: 30, // Process in chunks for faster response
            });
        } catch (error) {
            console.error('Error calling Whisper:', error);
            updateStatus(`Error: ${error.message}`);
            return;
        }
        
        // Extract text from result
        const transcript = result?.text?.trim() || '';
        
        if (!transcript) {
            console.warn('Whisper returned empty transcript');
            updateStatus('No speech detected. Try speaking louder or closer to the microphone.');
            return;
        }

        // Display transcript
        transcriptEl.querySelector('.message-content').textContent = transcript;
        transcriptEl.classList.remove('hidden');

        // Step 2: Send to LLM (Qwen)
        updateStatus('Thinking...');
        
        // Use chat template for Qwen1.5-0.5B-Chat model
        const messages = [
            { role: 'system', content: 'You are a helpful assistant.' },
            { role: 'user', content: transcript }
        ];
        
        // Apply chat template
        const text = qwenProcessor.tokenizer.apply_chat_template(messages, {
            tokenize: false,
            add_generation_prompt: true,
        });
        
        // Optimize LLM for faster response
        const llmResponse = await qwenProcessor(text, {
            max_new_tokens: 64, // Reduced from 128 for faster generation
            temperature: 0.7,
            do_sample: true,
            return_full_text: false,
            top_p: 0.9, // Add top_p for faster sampling
        });

        let assistantText = '';
        if (Array.isArray(llmResponse)) {
            assistantText = llmResponse[0]?.generated_text?.trim() || '';
        } else {
            assistantText = llmResponse?.generated_text?.trim() || '';
        }
        
        if (!assistantText) {
            assistantText = 'I apologize, but I could not generate a response.';
        }
        
        // Display response
        responseEl.querySelector('.message-content').textContent = assistantText;
        responseEl.classList.remove('hidden');

        // Step 3: Text-to-Speech
        updateStatus('Generating speech...');
        
        if (kokoroProcessor && kokoroProcessor !== 'web-speech-api') {
            // Use Kokoro TTS if available
            try {
                const audio = await kokoroProcessor.generate(assistantText, {
                    voice: 'af_bella' // You can change this to any voice from kokoroProcessor.list_voices()
                });
                
                if (audio) {
                    // Audio is a WavFile object from kokoro-js
                    const audioBlob = await audio.toBlob();
                    const audioUrl = URL.createObjectURL(audioBlob);
                    const audioElement = new Audio(audioUrl);
                    
                    audioElement.onended = () => {
                        URL.revokeObjectURL(audioUrl);
                        updateStatus('Ready');
                    };
                    
                    audioElement.onerror = (error) => {
                        console.error('Audio playback error:', error);
                        URL.revokeObjectURL(audioUrl);
                        updateStatus('Ready');
                    };
                    
                    await audioElement.play();
                    return;
                }
            } catch (error) {
                console.error('Kokoro TTS error, falling back to Web Speech API:', error);
            }
        }
        
        // Fallback to Web Speech API
        speakText(assistantText);

    } catch (error) {
        console.error('Error processing audio:', error);
        updateStatus(`Error: ${error.message}`);
        setTimeout(() => updateStatus('Ready'), 3000);
    }
}

// Text-to-Speech using Web Speech API (fallback when Kokoro is not available)
function speakText(text) {
    if ('speechSynthesis' in window) {
        // Stop any ongoing speech
        window.speechSynthesis.cancel();
        
        const utterance = new SpeechSynthesisUtterance(text);
        
        // Configure voice settings
        utterance.rate = 1.0; // Speech rate (0.1 to 10)
        utterance.pitch = 1.0; // Pitch (0 to 2)
        utterance.volume = 1.0; // Volume (0 to 1)
        utterance.lang = 'en-US';
        
        // Try to use a more natural voice if available
        const voices = window.speechSynthesis.getVoices();
        const preferredVoices = voices.filter(v => 
            v.lang.includes('en') && 
            (v.name.includes('Samantha') || v.name.includes('Karen') || v.name.includes('Alex') || v.localService === false)
        );
        if (preferredVoices.length > 0) {
            utterance.voice = preferredVoices[0];
        }
        
        utterance.onend = () => {
            updateStatus('Ready');
        };
        
        utterance.onerror = (error) => {
            console.error('Speech synthesis error:', error);
            updateStatus('Ready');
        };
        
        window.speechSynthesis.speak(utterance);
    } else {
        console.error('Web Speech API not supported');
        updateStatus('Ready');
    }
}

// Load voices when available (some browsers need this)
if ('speechSynthesis' in window) {
    // Chrome loads voices asynchronously
    if (window.speechSynthesis.onvoiceschanged !== undefined) {
        window.speechSynthesis.onvoiceschanged = () => {
            console.log('Voices loaded:', window.speechSynthesis.getVoices().length);
        };
    }
}

// Improved resample function using linear interpolation
function resampleAudio(audio, fromSampleRate, toSampleRate) {
    if (fromSampleRate === toSampleRate) return audio;
    
    const ratio = fromSampleRate / toSampleRate;
    const newLength = Math.round(audio.length / ratio);
    const result = new Float32Array(newLength);
    
    for (let i = 0; i < newLength; i++) {
        const index = i * ratio;
        const indexFloor = Math.floor(index);
        const indexCeil = Math.min(indexFloor + 1, audio.length - 1);
        const fraction = index - indexFloor;
        
        // Linear interpolation
        result[i] = audio[indexFloor] * (1 - fraction) + audio[indexCeil] * fraction;
    }
    
    return result;
}


// Event handlers setup function
function setupEventHandlers() {
    if (!recordButton) {
        console.error('Record button not found, cannot setup event handlers');
        return;
    }

    // Event handlers
    recordButton.addEventListener('mousedown', async (e) => {
        e.preventDefault();
        console.log('Record button pressed');
        if (!isRecording && whisperProcessor) {
            const setup = await setupRecording();
            if (setup) {
                await startRecording();
            }
        } else if (!whisperProcessor) {
            updateStatus('Error: Whisper model not loaded yet');
        }
    });

    recordButton.addEventListener('mouseup', () => {
        if (isRecording) {
            stopRecording();
        }
    });

    recordButton.addEventListener('mouseleave', () => {
        if (isRecording) {
            stopRecording();
        }
    });

    // Touch events for mobile
    recordButton.addEventListener('touchstart', async (e) => {
        e.preventDefault();
        if (!isRecording) {
            const setup = await setupRecording();
            if (setup) {
                await startRecording();
            }
        }
    });

    recordButton.addEventListener('touchend', (e) => {
        e.preventDefault();
        if (isRecording) {
            stopRecording();
        }
    });

    recordButton.addEventListener('touchcancel', (e) => {
        e.preventDefault();
        if (isRecording) {
            stopRecording();
        }
    });
    
    console.log('Event handlers attached successfully');
}

// Wait for DOM to be ready before initializing
if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', () => {
        if (initializeUI()) {
            // Setup event handlers
            setupEventHandlers();
            // Disable button initially
            if (recordButton) {
                recordButton.disabled = true;
            }
            // Initialize status
            updateStatus('Initializing models...');
            // Initialize models on load
            initializeModels();
        }
    });
} else {
    // DOM already loaded
    if (initializeUI()) {
        // Setup event handlers
        setupEventHandlers();
        // Disable button initially
        if (recordButton) {
            recordButton.disabled = true;
        }
        // Initialize status
        updateStatus('Initializing models...');
        // Initialize models on load
        initializeModels();
    }
}
