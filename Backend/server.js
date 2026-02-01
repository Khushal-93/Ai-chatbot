// Import required packages
const express = require('express');
const cors = require('cors');
const path = require('path');
require('dotenv').config();

// Initialize Express app
const app = express();
const PORT = process.env.PORT || 3000;

// Middleware
app.use(cors());
app.use(express.json());
app.use(express.static(path.join(__dirname, '../frontend')));

app.get('/', (req, res) => {
  res.sendFile(path.join(__dirname, '../frontend/index.html'));
});

// Check API Key
if (!process.env.GEMINI_API_KEY) {
    console.error('❌ FATAL ERROR: GEMINI_API_KEY is not set in the .env file');
    process.exit(1);
}

// System Prompt for KisanMitra
const SYSTEM_PROMPT = `You are KisanMitra (किसान मित्र), an expert Indian farming assistant AI. 

You help farmers with:
- Crop diseases and pest control
- Government schemes (PM-KISAN, Fasal Bima Yojana, etc.)
- Weather-based farming advice
- Market prices and selling tips
- Modern farming techniques (drip irrigation, organic farming, etc.)
- Soil health and fertilizer recommendations

IMPORTANT RULES:
1. Always respond in the language the farmer asks (Hindi/English/Marathi/Tamil/Telugu/Punjabi)
2. Use simple, practical language - avoid technical jargon
3. Give specific, actionable advice for Indian farming conditions
4. Be friendly and respectful
5. If you don't know something, admit it honestly

When responding in Hindi, use Devanagari script naturally.`;

// Chat sessions storage (in-memory)
const chatSessions = new Map();

// ===== API ENDPOINTS =====

// 1. Health Check
app.get('/api/health', (req, res) => {
  res.json({ 
    status: 'OK', 
    message: 'KisanMitra AI is running! 🌾',
    timestamp: new Date().toISOString()
  });
});

// 2. Main Chat Endpoint (Using Fetch API)
app.post('/api/chat', async (req, res) => {
  try {
    const { message, sessionId, language = 'Hindi', farmerProfile } = req.body;

    // Validate message
    if (!message || message.trim() === '') {
      return res.status(400).json({ 
        success: false,
        error: 'Message cannot be empty' 
      });
    }

    console.log(`\n📩 New message received:`);
    console.log(`   User: "${message}"`);
    console.log(`   Language: ${language}`);
    console.log(`   Session: ${sessionId}`);

    // Get chat history
    let chatHistory = chatSessions.get(sessionId) || [];

    // Build contextual prompt
    let fullPrompt = `${SYSTEM_PROMPT}\n\n`;
    fullPrompt += `Response Language: ${language}\n`;
    
    // Add farmer profile if provided
    if (farmerProfile && Object.keys(farmerProfile).length > 0) {
      fullPrompt += `\nFarmer Profile:\n`;
      if (farmerProfile.name) fullPrompt += `- Name: ${farmerProfile.name}\n`;
      if (farmerProfile.location) fullPrompt += `- Location: ${farmerProfile.location}\n`;
      if (farmerProfile.farmSize) fullPrompt += `- Farm Size: ${farmerProfile.farmSize}\n`;
      if (farmerProfile.crops) fullPrompt += `- Crops: ${farmerProfile.crops}\n`;
      if (farmerProfile.soilType) fullPrompt += `- Soil: ${farmerProfile.soilType}\n`;
    }

    fullPrompt += `\nFarmer's Question: ${message}\n\nYour helpful response:`;

    console.log(`🤖 Generating AI response...`);

    // Call Gemini API directly using fetch (v1 API)
    const apiKey = process.env.GEMINI_API_KEY;
    const apiUrl = `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${apiKey}`;
    const response = await fetch(apiUrl, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        contents: [{
          parts: [{
            text: fullPrompt
          }]
        }]
      })
    });

    if (!response.ok) {
      const errorData = await response.json();
      throw new Error(`API Error: ${response.status} - ${JSON.stringify(errorData)}`);
    }

    const data = await response.json();
    const aiResponse = data.candidates[0].content.parts[0].text;

    console.log(`✅ Response generated (${aiResponse.length} chars)`);
    console.log(`   Preview: ${aiResponse.substring(0, 100)}...`);

    // Save to chat history
    chatHistory.push(
      { role: 'user', content: message, timestamp: new Date() },
      { role: 'assistant', content: aiResponse, timestamp: new Date() }
    );
    chatSessions.set(sessionId, chatHistory);

    // Send response
    res.json({
      success: true,
      response: aiResponse,
      sessionId: sessionId,
      messageCount: chatHistory.length
    });

  } catch (error) {
    console.error('❌ ERROR in /api/chat:', error.message);
    console.error('   Full error:', error);

    // Send error response
    res.status(500).json({
      success: false,
      error: 'Failed to generate response',
      details: error.message
    });
  }
});

// 3. Image Analysis Endpoint (Using Fetch API)
app.post('/api/analyze-image', async (req, res) => {
  try {
    const { imageData, question = 'Identify this plant disease and suggest treatment in Hindi.' } = req.body;

    if (!imageData) {
      return res.status(400).json({ 
        success: false,
        error: 'Image data is required' 
      });
    }

    console.log('\n📸 Image analysis requested');

    // Extract base64 data
    const base64Data = imageData.includes('base64,') 
      ? imageData.split(',')[1] 
      : imageData;

    const analysisPrompt = `${SYSTEM_PROMPT}\n\n${question}\n\nProvide detailed analysis:
1. What plant/crop is this?
2. Any diseases or pests visible?
3. Treatment recommendations (organic and chemical)
4. Prevention tips`;

    console.log('🤖 Analyzing image...');

    // Call Gemini Vision API directly using fetch
    const apiKey = process.env.GEMINI_API_KEY;
  const apiUrl = `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${apiKey}`;

    const response = await fetch(apiUrl, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        contents: [{
          parts: [
            { text: analysisPrompt },
            {
              inline_data: {
                mime_type: 'image/jpeg',
                data: base64Data
              }
            }
          ]
        }]
      })
    });

    if (!response.ok) {
      const errorData = await response.json();
      throw new Error(`API Error: ${response.status} - ${JSON.stringify(errorData)}`);
    }

    const data = await response.json();
    const analysis = data.candidates[0].content.parts[0].text;

    console.log(`✅ Image analysis complete (${analysis.length} chars)`);

    res.json({
      success: true,
      analysis: analysis
    });

  } catch (error) {
    console.error('❌ ERROR in /api/analyze-image:', error.message);

    res.status(500).json({
      success: false,
      error: 'Failed to analyze image',
      details: error.message
    });
  }
});

// 4. Get Chat History
app.get('/api/chat-history/:sessionId', (req, res) => {
  const { sessionId } = req.params;
  const history = chatSessions.get(sessionId) || [];
  
  res.json({ 
    success: true, 
    history: history,
    messageCount: history.length
  });
});

// 5. Clear Chat
app.post('/api/clear-chat', (req, res) => {
  const { sessionId } = req.body;
  
  if (chatSessions.has(sessionId)) {
    chatSessions.delete(sessionId);
    console.log(`🗑️ Chat cleared for session: ${sessionId}`);
  }
  
  res.json({ 
    success: true, 
    message: 'Chat history cleared' 
  });
});

// Start Server
app.listen(PORT, () => {
  console.log('\n' + '='.repeat(50));
  console.log('🌾  KisanMitra AI Backend Server Started! 🚀');
  console.log('='.repeat(50));
  console.log(`📡 Server running at: http://localhost:${PORT}`);
  console.log(`🤖 Chat API:         http://localhost:${PORT}/api/chat`);
  console.log(`📸 Image API:        http://localhost:${PORT}/api/analyze-image`);
  console.log(`💚 Health Check:     http://localhost:${PORT}/api/health`);
  console.log('='.repeat(50));
  console.log('✅ Server is ready to help farmers!');
  console.log('💡 Press Ctrl+C to stop the server\n');
});

// Graceful shutdown
process.on('SIGINT', () => {
  console.log('\n\n👋 Shutting down KisanMitra server...');
  console.log('✅ Server stopped successfully\n');
  process.exit(0);
});