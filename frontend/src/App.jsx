import { useState, useRef, useEffect } from "react";
import "./App.css";

function App() {
  const [question, setQuestion] = useState("");
  const [messages, setMessages] = useState([]);
  const [uploadedFiles, setUploadedFiles] = useState([
    "Software Engineering",
  ]);
  const [recentChats, setRecentChats] = useState([]);
  const [isLoading, setIsLoading] = useState(false);
  const [darkMode, setDarkMode] = useState(true);

  const fileInputRef = useRef(null);
  const chatEndRef = useRef(null);


useEffect(() => {
  chatEndRef.current?.scrollIntoView({
    behavior: "smooth",
  });
}, [messages, isLoading]);

  // =========================
  // SEND MESSAGE
  // =========================

  const sendMessage = async () => {
    const text = question.trim();

    if (!text || isLoading) return;

    setMessages((previous) => [
      ...previous,
      {
        role: "user",
        content: text,
      },
    ]);

    setQuestion("");
    setIsLoading(true);

    try {
      const response = await fetch(
        "http://127.0.0.1:8000/chat",
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            question: text,
          }),
        }
      );

      if (!response.ok) {
        throw new Error("Backend request failed");
      }

      const data = await response.json();

      setMessages((previous) => [
        ...previous,
        {
          role: "assistant",
          content: data.answer,
          sources: data.sources,
        },
      ]);

    } catch (error) {
      console.error("BACKEND ERROR:", error);

      setMessages((previous) => [
        ...previous,
        {
          role: "assistant",
          content:
            "Sorry, I couldn't connect to the AI backend.",
        },
      ]);

    } finally {
      setIsLoading(false);
    }
  };


  // =========================
  // UPLOAD PDF
  // =========================

  const handleUpload = async (event) => {
    const file = event.target.files[0];

    if (!file) return;

    if (file.type !== "application/pdf") {
      alert("Please select a PDF file.");
      return;
    }

    const formData = new FormData();

    formData.append("file", file);

    try {
      const response = await fetch(
        "http://127.0.0.1:8000/upload",
        {
          method: "POST",
          body: formData,
        }
      );

      if (!response.ok) {
        throw new Error("Upload failed");
      }

      const data = await response.json();

      console.log("UPLOAD RESPONSE:", data);

      if (data.success) {

        // Add uploaded PDF to sidebar
        setUploadedFiles((previous) => [
          ...previous,
          data.filename,
        ]);

        alert(
          `${data.filename} uploaded successfully!\n\nPages: ${data.pages}\nChunks: ${data.chunks}`
        );

      } else {
        alert(data.message);
      }

    } catch (error) {
      console.error("UPLOAD ERROR:", error);

      alert(
        "Could not connect to the backend."
      );
    }

    event.target.value = "";
  };


  // =========================
  // ENTER KEY
  // =========================

  const handleKeyDown = (event) => {
    if (
      event.key === "Enter" &&
      !event.shiftKey
    ) {
      event.preventDefault();
      sendMessage();
    }
  };


  // =========================
  // NEW CHAT
  // =========================

  const newChat = () => {

    // Don't save an empty chat
    if (messages.length > 0) {

      const firstUserMessage =
        messages.find(
          (message) =>
            message.role === "user"
        );

      if (firstUserMessage) {

        setRecentChats((previous) => [
          firstUserMessage.content,
          ...previous.filter(
            (chat) =>
              chat !== firstUserMessage.content
          ),
        ]);

      }
    }

    setMessages([]);
    setQuestion("");
  };


  // =========================
  // THEME
  // =========================

  const toggleTheme = () => {
    setDarkMode((previous) => !previous);
  };


  // =========================
  // UI
  // =========================

  return (
    <div
      className={`app ${
        darkMode ? "dark-theme" : "light-theme"
      }`}
    >

      {/* SIDEBAR */}

      <aside className="sidebar">

        <div className="logo">

          <div className="logo-icon">
            ✦
          </div>

          <span>
            DocuMind
          </span>

        </div>


        <button
          className="new-chat"
          onClick={newChat}
        >
          <span>＋</span>
          New Chat
        </button>


        {/* DOCUMENTS */}

        <div className="sidebar-section">

          <div className="section-title">
            DOCUMENTS
          </div>


          {uploadedFiles.map(
            (file, index) => (

              <div
                className="document-item"
                key={`${file}-${index}`}
              >

                <span>📄</span>

                <span>
                  {file}
                </span>

              </div>

            )
          )}


          <button
            className="upload-button"
            onClick={() =>
              fileInputRef.current.click()
            }
          >
            <span>＋</span>
            Upload PDF
          </button>


          <input
            ref={fileInputRef}
            type="file"
            accept=".pdf,application/pdf"
            onChange={handleUpload}
            style={{ display: "none" }}
          />

        </div>


        {/* RECENT CHATS */}

        <div className="sidebar-section recent">

          <div className="section-title">
            RECENT CHATS
          </div>


          {recentChats.length === 0 ? (

            <div className="empty-recent">
              No recent chats
            </div>

          ) : (

            recentChats.map(
              (chat, index) => (

                <div
                  className="chat-item"
                  key={`${chat}-${index}`}
                >
                  {chat}
                </div>

              )
            )

          )}

        </div>


        {/* SIDEBAR BOTTOM */}

        <div className="sidebar-bottom">

          {/* THEME SETTING */}

          <button
            className="sidebar-option theme-option"
            onClick={toggleTheme}
          >

            <span>
              {darkMode ? "☀️" : "🌙"}
            </span>

            <span>
              {darkMode
                ? "Light Theme"
                : "Dark Theme"}
            </span>

          </button>


          <div className="profile">

            <div className="avatar">
              N
            </div>


            <div>

              <div className="profile-name">
                User
              </div>

              <div className="profile-status">
                Local AI
              </div>

            </div>

          </div>

        </div>

      </aside>


      {/* MAIN AREA */}

      <main className="main">

        <header className="topbar">

          <div>

            <div className="model-name">
              ● Llama 3.2
            </div>

            <div className="model-status">
              Running locally
            </div>

          </div>


          <button
            className="theme-button"
            onClick={toggleTheme}
          >
            {darkMode ? "☀️" : "🌙"}
          </button>

        </header>


        {/* CHAT AREA */}

        <section className="chat-area">

          {messages.length === 0 && (

            <div className="welcome">

              <div className="welcome-icon">
                ✦
              </div>

              <h1>
                Ask your documents
              </h1>

              <p>
                Upload your documents and ask
                questions about them.
              </p>

            </div>

          )}


          {messages.map(
            (message, index) => (

              <div
                className={`message ${
                  message.role === "user"
                    ? "user-message"
                    : "ai-message"
                }`}
                key={index}
              >

                <div
                  className={`message-avatar ${
                    message.role === "user"
                      ? "user-avatar"
                      : "ai-avatar"
                  }`}
                >
                  {message.role === "user"
                    ? "N"
                    : "✦"}
                </div>


                <div className="message-content">

                  {message.content}


                  {/* SOURCES */}

                  {message.role ===
                    "assistant" &&
                    message.sources &&
                    message.sources.length >
                      0 && (

                      <div className="sources">

                        <div className="sources-title">
                          📚 Sources
                        </div>


                        {message.sources.map(
                          (
                            source,
                            sourceIndex
                          ) => (

                            <div
                              className="source-card"
                              key={sourceIndex}
                            >

                              <span>
                                📄
                              </span>


                              <div>

                                <strong>
                                  {source.document}
                                </strong>

                                <small>
                                  Page{" "}
                                  {source.page}
                                </small>

                              </div>

                            </div>

                          )
                        )}

                      </div>

                    )}

                </div>

              </div>

            )
          )}


          {/* TYPING INDICATOR */}

          {isLoading && (

            <div className="message ai-message">

              <div className="message-avatar ai-avatar">
                ✦
              </div>


              <div className="typing-indicator">

                <span></span>
                <span></span>
                <span></span>

              </div>

            </div>

          )}
      <div ref={chatEndRef} />

        </section>


        {/* INPUT */}

        <div className="input-container">

          <button className="attach-button">
            📎
          </button>


          <input
            type="text"
            value={question}
            onChange={(event) =>
              setQuestion(event.target.value)
            }
            onKeyDown={handleKeyDown}
            placeholder="Ask something about your documents..."
            disabled={isLoading}
          />


          <button
            className="send-button"
            onClick={sendMessage}
            disabled={isLoading}
          >
            ➤
          </button>

        </div>


        <div className="disclaimer">
          Powered by local AI • Your documents stay
          on your computer
        </div>

      </main>

    </div>
  );
}

export default App;
