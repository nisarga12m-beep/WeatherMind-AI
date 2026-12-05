// 1. GRAB HTML ELEMENTS
const assistantOrb = document.getElementById("assistantOrb");
const assistantStatus = document.getElementById("assistantStatus");
const assistantCityEl = document.getElementById("assistantCity");
const languageSelect = document.getElementById("languageSelect");
const voiceOutputToggle = document.getElementById("voiceOutputToggle");
const chatMessages = document.getElementById("chatMessages");
const chatForm = document.getElementById("chatForm");
const chatInput = document.getElementById("chatInput");
const micBtn = document.getElementById("micBtn");
const clearChatBtn = document.getElementById("clearChatBtn");
const suggestionChips = document.querySelectorAll(".assistant-chip");

// Backend API endpoint (your running Flask server)
const BACKEND_CHAT_URL = "http://127.0.0.1:5000/api/chat";

// Load active city from localStorage (defaults to Bengaluru)
let activeCity = localStorage.getItem("selectedCity") || "Bengaluru";
if (assistantCityEl) {
  assistantCityEl.textContent = activeCity;
}

// 2. HELPER: UPDATE CLOUD ANIMATION STATE (idle, listening, thinking, speaking)
function setOrbState(state, statusText) {
  assistantOrb.classList.remove("listening", "thinking", "speaking");
  if (state !== "idle") {
    assistantOrb.classList.add(state);
  }
  assistantStatus.textContent = statusText;
}

// 3. HELPER: ADD A CHAT BUBBLE TO THE WINDOW
function addMessage(text, sender) {
  const msgDiv = document.createElement("div");
  msgDiv.className = `message ${sender === "user" ? "user-message" : "bot-message"}`;
  msgDiv.innerHTML = `<p>${text}</p>`;
  chatMessages.appendChild(msgDiv);
  chatMessages.scrollTop = chatMessages.scrollHeight;
}

// 4. VOICE OUTPUT: SPEAK AI RESPONSE ALOUD
function speakText(text) {
  if (!voiceOutputToggle.checked || !("speechSynthesis" in window)) {
    setOrbState("idle", "Ready to help");
    return;
  }

  window.speechSynthesis.cancel();

  const utterance = new SpeechSynthesisUtterance(text);
  utterance.lang = languageSelect.value;
  utterance.rate = 1;

  utterance.onstart = () => setOrbState("speaking", "Speaking...");
  utterance.onend = () => setOrbState("idle", "Ready to help");
  utterance.onerror = () => setOrbState("idle", "Ready to help");

  window.speechSynthesis.speak(utterance);
}

// 5. VOICE INPUT: MICROPHONE SPEECH-TO-TEXT
const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
let recognition = null;
let isListening = false;
let latestTranscript = "";

if (SpeechRecognition) {
  recognition = new SpeechRecognition();
  recognition.continuous = false;
  recognition.interimResults = true;
  recognition.maxAlternatives = 1;

  recognition.onstart = () => {
    isListening = true;
    latestTranscript = "";
    chatInput.value = "";
    micBtn.classList.add("recording");
    setOrbState("listening", "Listening... Speak now");
  };

  recognition.onresult = (event) => {
    let transcript = "";
    for (let i = 0; i < event.results.length; i++) {
      transcript += event.results[i][0].transcript;
    }
    latestTranscript = transcript.trim();
    chatInput.value = latestTranscript;
  };

  recognition.onerror = (event) => {
    console.error("Speech recognition error:", event.error);
    latestTranscript = "";
    setOrbState("idle", "Mic error — try typing or check permissions");
  };

  recognition.onend = () => {
    isListening = false;
    micBtn.classList.remove("recording");

    if (latestTranscript !== "") {
      const finalQuestion = latestTranscript;
      latestTranscript = "";
      handleUserQuestion(finalQuestion);
    } else if (assistantOrb.classList.contains("listening")) {
      setOrbState("idle", "Ready to help");
    }
  };
}

micBtn.addEventListener("click", () => {
  if (!recognition) {
    alert("Voice input is not supported in this browser. Please use Google Chrome.");
    return;
  }

  if (isListening) {
    recognition.stop();
  } else {
    recognition.lang = languageSelect.value;
    recognition.start();
  }
});

// 6. SEND QUESTION TO PYTHON FLASK + GEMINI BACKEND
async function handleUserQuestion(question) {
  const cleanQuestion = question.trim();
  if (!cleanQuestion) return;

  addMessage(cleanQuestion, "user");
  chatInput.value = "";
  setOrbState("thinking", "Thinking with WeatherMind AI...");

  try {
    const response = await fetch(BACKEND_CHAT_URL, {
      method: "POST",
      headers: {
        "Content-Type": "application/json"
      },
      body: JSON.stringify({
        question: cleanQuestion,
        city: activeCity,
        language: languageSelect.value
      })
    });

    const data = await response.json();

    if (!response.ok) {
      const errorMsg = data.error || "The AI backend returned an error.";
      addMessage(errorMsg, "bot");
      setOrbState("idle", "Ready to help");
      return;
    }

    addMessage(data.reply, "bot");
    speakText(data.reply);
  } catch (error) {
    console.error("Backend connection error:", error);
    addMessage(
      "I couldn't connect to the WeatherMind AI backend. Make sure `python backend/app.py` is running in your VS Code Terminal.",
      "bot"
    );
    setOrbState("idle", "Backend offline");
  }
}

// 7. FORM SUBMIT, SUGGESTION CHIPS & CLEAR CHAT EVENTS
chatForm.addEventListener("submit", (event) => {
  event.preventDefault();
  handleUserQuestion(chatInput.value);
});

suggestionChips.forEach((chip) => {
  chip.addEventListener("click", () => {
    handleUserQuestion(chip.textContent);
  });
});

clearChatBtn.addEventListener("click", () => {
  window.speechSynthesis.cancel();
  chatMessages.innerHTML = `
    <div class="message bot-message">
      <p>Chat cleared! Ask me anything about the weather in ${activeCity}.</p>
    </div>
  `;
  setOrbState("idle", "Ready to help");
});