import { useEffect, useRef, useState } from 'react';
import apiClient from '../api/axiosConfig';
import './Chat.css';

const STORAGE_KEY = 'raga.workspace.v1';
const SUGGESTIONS = [
  'What benefits are payable at maturity?',
  'What happens if I miss a premium payment?',
  'How is the surrender value determined?',
];

function createChat() {
  return { id: crypto.randomUUID(), title: 'New conversation', messages: [] };
}
function loadWorkspace() {
  try {
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEY));
    if (saved?.chats?.length) return saved;
  } catch { /* Start with an empty workspace if saved state is unavailable. */ }
  const chat = createChat();
  return { chats: [chat], activeChatId: chat.id };
}
function displaySource(source) {
  return String(typeof source === 'string' ? source : source?.source || 'Document')
    .replace(/\.txt$/i, '').replace(/[_-]+/g, ' ').trim();
}

export default function Chat() {
  const [workspace, setWorkspace] = useState(loadWorkspace);
  const [inputValue, setInputValue] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const messagesEndRef = useRef(null);
  const activeChat = workspace.chats.find((chat) => chat.id === workspace.activeChatId) || workspace.chats[0];

  useEffect(() => {
    try { localStorage.setItem(STORAGE_KEY, JSON.stringify(workspace)); } catch { /* Chat still works without persistence. */ }
  }, [workspace]);
  useEffect(() => { messagesEndRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' }); }, [activeChat?.messages, isLoading]);

  const updateMessages = (chatId, update) => setWorkspace((current) => ({
    ...current,
    chats: current.chats.map((chat) => chat.id === chatId ? { ...chat, messages: update(chat.messages) } : chat),
  }));

  const newChat = () => {
    const chat = createChat();
    setWorkspace((current) => ({ chats: [chat, ...current.chats], activeChatId: chat.id }));
    setInputValue('');
  };
  const deleteChat = (event, chatId) => {
    event.stopPropagation();
    setWorkspace((current) => {
      const remaining = current.chats.filter((chat) => chat.id !== chatId);
      if (!remaining.length) {
        const fresh = createChat();
        return { chats: [fresh], activeChatId: fresh.id };
      }
      return { chats: remaining, activeChatId: current.activeChatId === chatId ? remaining[0].id : current.activeChatId };
    });
  };

  const sendMessage = async (rawQuery) => {
    const query = rawQuery.trim();
    if (!query || isLoading || !activeChat) return;
    const chatId = activeChat.id;
    updateMessages(chatId, (messages) => [...messages, { role: 'user', content: query }]);
    setWorkspace((current) => ({
      ...current,
      chats: current.chats.map((chat) => chat.id === chatId && chat.title === 'New conversation'
        ? { ...chat, title: query.length > 36 ? `${query.slice(0, 36)}…` : query }
        : chat),
    }));
    setInputValue('');
    setIsLoading(true);
    try {
      const { data } = await apiClient.post('/api/chat', { query }, { timeout: 120000 });
      updateMessages(chatId, (messages) => [...messages, {
        role: 'assistant', content: data.answer, sources: data.sources || [], refused: data.refused,
      }]);
    } catch (error) {
      const message = error.response?.data?.detail || 'The assistant could not answer right now. Check that the API, document index, and Ollama are available.';
      updateMessages(chatId, (messages) => [...messages, { role: 'assistant', content: message, isError: true }]);
    } finally {
      setIsLoading(false);
    }
  };

  const submit = (event) => { event.preventDefault(); sendMessage(inputValue); };
  return (
    <div className="chat-layout">
      <aside className="chat-sidebar" aria-label="Conversations">
        <div className="sidebar-heading"><span>YOUR WORKSPACE</span><button onClick={newChat} aria-label="Start a new conversation" title="New conversation">＋</button></div>
        <button className="new-chat-btn" onClick={newChat}><span>＋</span> New conversation</button>
        <div className="chat-list">
          {workspace.chats.map((chat) => (
            <div key={chat.id} className={`chat-list-row ${chat.id === activeChat?.id ? 'active' : ''}`}>
              <button className="chat-list-item" onClick={() => setWorkspace((current) => ({ ...current, activeChatId: chat.id }))} title={chat.title}>
                <span className="chat-list-glyph">◷</span><span className="chat-list-title">{chat.title}</span>
              </button>
              <button className="chat-list-delete" onClick={(event) => deleteChat(event, chat.id)} aria-label={`Delete ${chat.title}`} title="Delete conversation">×</button>
            </div>
          ))}
        </div>
        <div className="sidebar-note"><span>◈</span><p>Your conversations are saved in this browser on this device.</p></div>
      </aside>

      <section className="chat-main" aria-label="Policy assistant chat">
        <header className="chat-header"><div><span className="eyebrow">DOCUMENT WORKSPACE</span><h1>Policy assistant</h1><p>Ask a clear question. Get an answer grounded in your indexed documents.</p></div><div className="header-actions"><button className="mobile-new-chat" onClick={newChat}>＋ New chat</button><div className="grounded-badge"><span>✓</span> Source grounded</div></div></header>
        {activeChat.messages.length === 0 ? (
          <div className="chat-empty">
            <div className="empty-mark">r</div><span className="eyebrow">A BETTER WAY TO READ THE FINE PRINT</span>
            <h2>What would you like<br />to understand?</h2><p>Start with a question about terms, benefits, premiums, or coverage.</p>
            <div className="suggestions">{SUGGESTIONS.map((suggestion) => <button key={suggestion} className="suggestion-chip" onClick={() => sendMessage(suggestion)}><span>↗</span>{suggestion}</button>)}</div>
          </div>
        ) : (
          <div className="chat-messages" aria-live="polite">
            {activeChat.messages.map((message, index) => (
              <article key={`${activeChat.id}-${index}`} className={`message-row ${message.role}`}>
                {message.role === 'assistant' && <div className="assistant-avatar">r</div>}
                <div className={`message-content ${message.role} ${message.isError ? 'error' : ''}`}>
                  <span className="message-label">{message.role === 'user' ? 'YOU' : message.isError ? 'CONNECTION ISSUE' : 'RAGA'}</span>
                  <p>{message.content}</p>
                  {message.sources?.length > 0 && <div className="msg-sources"><span className="sources-label">SOURCES</span>{message.sources.map((source, sourceIndex) => <span key={`${source}-${sourceIndex}`} className="source-chip">▤ {displaySource(source)}</span>)}</div>}
                </div>
              </article>
            ))}
            {isLoading && <div className="message-row assistant"><div className="assistant-avatar">r</div><div className="thinking-card"><div className="thinking"><i /><i /><i /></div><span>Reviewing your indexed documents…</span></div></div>}
            <div ref={messagesEndRef} />
          </div>
        )}
        <div className="composer-wrap"><form onSubmit={submit} className="chat-form"><input aria-label="Ask a policy question" type="text" value={inputValue} onChange={(event) => setInputValue(event.target.value)} placeholder="Ask about benefits, terms, exclusions…" maxLength={2000} disabled={isLoading} /><button type="submit" disabled={isLoading || !inputValue.trim()} aria-label="Send question">↑</button></form><div className="composer-footnote"><span>Answers use your indexed policy documents and include source references.</span><span>{inputValue.length}/2000</span></div></div>
      </section>
    </div>
  );
}
