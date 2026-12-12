document.addEventListener('DOMContentLoaded', () => {
    const messageInput = document.getElementById('message-input');
    const sendBtn = document.getElementById('send-btn');
    const chatHistory = document.querySelector('.chat-history');
    const imageUpload = document.getElementById('image-upload');
    const analyzeBtn = document.getElementById('analyze-btn');
    const analysisResult = document.querySelector('.analysis-result');

    // Function to add a message to the chat history
    function addMessageToHistory(sender, message) {
        const messageElement = document.createElement('div');
        const senderLabel = document.createElement('strong');
        senderLabel.textContent = `${sender}: `;
        messageElement.appendChild(senderLabel);
        messageElement.appendChild(document.createTextNode(message));
        chatHistory.appendChild(messageElement);
        chatHistory.scrollTop = chatHistory.scrollHeight;
    }

    // Function to send a message to the backend
    async function sendMessage() {
        const message = messageInput.value.trim();
        if (!message) return;

        addMessageToHistory('You', message);
        messageInput.value = '';

        try {
            const response = await fetch('/api/chat', {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json'
                },
                body: JSON.stringify({ message, sessionId: '123' }) // Using a static session ID for now
            });

            if (response.ok) {
                const data = await response.json();
                addMessageToHistory('KisanMitra', data.response);
            } else {
                const errorData = await response.json();
                addMessageToHistory('Error', `Failed to get response from the server: ${errorData.error}`);
            }
        } catch (error) {
            console.error('Error sending message:', error);
            addMessageToHistory('Error', 'An error occurred while sending the message.');
        }
    }

    // Function to analyze an image
    async function analyzeImage() {
        const file = imageUpload.files[0];
        if (!file) {
            analysisResult.innerHTML = 'Please select an image first.';
            return;
        }

        analysisResult.innerHTML = 'Analyzing image...';

        const reader = new FileReader();
        reader.readAsDataURL(file);
        reader.onload = async () => {
            const imageData = reader.result;
            try {
                const response = await fetch('/api/analyze-image', {
                    method: 'POST',
                    headers: {
                        'Content-Type': 'application/json'
                    },
                    body: JSON.stringify({ imageData })
                });

                if (response.ok) {
                    const data = await response.json();
                    analysisResult.textContent = data.analysis;
                } else {
                    analysisResult.innerHTML = 'Failed to analyze image.';
                }
            } catch (error) {
                console.error('Error analyzing image:', error);
                analysisResult.innerHTML = 'An error occurred while analyzing the image.';
            }
        };
    }

    // Event Listeners
    sendBtn.addEventListener('click', sendMessage);
    messageInput.addEventListener('keypress', (e) => {
        if (e.key === 'Enter') {
            sendMessage();
        }
    });
    analyzeBtn.addEventListener('click', analyzeImage);
});
