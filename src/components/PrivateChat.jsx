import React, { useEffect, useState, useRef } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { io } from 'socket.io-client';

const PrivateChat = () => {
  const { id: partnerId } = useParams();
  const navigate = useNavigate();
  const [messages, setMessages] = useState([]);
  const [inputText, setInputText] = useState('');
  const [userId, setUserId] = useState(null);
  const messagesEndRef = useRef(null);
  const socketRef = useRef(null);

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  };

  useEffect(() => {
    scrollToBottom();
  }, [messages]);

  useEffect(() => {
    const userData = localStorage.getItem('user');
    const user = userData ? JSON.parse(userData) : null;
    if (!user) return navigate('/dashboard');
    setUserId(user.id);

    // 1. Fetch Chat History safely
    fetch(`https://matchyap-api.onrender.com/api/messages/${user.id}/${partnerId}`)
      .then(res => {
        if (!res.ok) console.error("Database table might be missing! Run npx prisma db push");
        return res.json();
      })
      .then(data => {
        if (Array.isArray(data)) setMessages(data);
        else setMessages([]); 
      })
      .catch(err => {
        console.error("Fetch error:", err);
        setMessages([]);
      });

    // 2. Connect Socket
    socketRef.current = io('https://matchyap-api.onrender.com');
    socketRef.current.emit('register-user', user.id);

    socketRef.current.on('receive-private-message', (newMessage) => {
      setMessages(prev => [...prev, newMessage]);
    });

    return () => {
      if (socketRef.current) socketRef.current.disconnect();
    };
  }, [partnerId, navigate]);

  const handleSendMessage = async (e) => {
    e.preventDefault();
    if (!inputText.trim() || !userId) return;

    const newMessage = {
      senderId: userId,
      receiverId: partnerId,
      text: inputText,
      createdAt: new Date().toISOString()
    };

    setMessages(prev => [...prev, newMessage]);
    setInputText('');

    socketRef.current.emit('send-private-message', newMessage);

    // Save to Database
    try {
      await fetch('https://matchyap-api.onrender.com/api/messages', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(newMessage)
      });
    } catch (err) {
      console.error("Message failed to save to database:", err);
    }
  };

  return (
    <div className="w-full h-screen bg-[#05070B] flex flex-col font-sans text-white">
      <header className="px-6 py-4 bg-[#0A0E17] border-b border-white/10 flex items-center justify-between shadow-lg z-10">
        <div className="flex items-center gap-4">
          <button onClick={() => navigate('/dashboard')} className="w-10 h-10 bg-white/5 hover:bg-white/10 rounded-full flex items-center justify-center transition-all">
            <svg className="w-5 h-5 text-gray-300" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2.5" d="M15 19l-7-7 7-7" /></svg>
          </button>
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-full bg-gradient-to-tr from-[#00E5FF] to-[#B026FF] p-[2px]">
              <img src={`https://api.dicebear.com/7.x/avataaars/svg?seed=${partnerId}`} className="w-full h-full rounded-full bg-black object-cover" alt="partner" />
            </div>
            <div>
              <h2 className="font-black tracking-wide">Private Connection</h2>
              <span className="text-[10px] text-green-400 font-bold tracking-widest uppercase">Secured</span>
            </div>
          </div>
        </div>
        <button onClick={() => navigate(`/private-video/${partnerId}`)} className="bg-electric-cyan/20 text-electric-cyan hover:bg-electric-cyan hover:text-black px-4 py-2 rounded-full text-sm font-bold transition-all">
          📹 Call
        </button>
      </header>

      <div className="flex-1 overflow-y-auto p-4 md:p-8 space-y-4 custom-scrollbar bg-gradient-to-b from-[#05070B] to-[#0A0E17]">
        {messages.length === 0 && (
          <div className="h-full flex flex-col items-center justify-center opacity-50">
            <div className="text-5xl mb-4">💬</div>
            <p className="text-sm font-medium">No messages yet. Say hello!</p>
          </div>
        )}

        {messages.map((msg, index) => {
          const isMe = msg.senderId === userId;
          return (
            <div key={index} className={`flex ${isMe ? 'justify-end' : 'justify-start'}`}>
              <div className={`max-w-[75%] md:max-w-[60%] px-5 py-3 rounded-2xl text-sm md:text-base shadow-lg ${
                isMe ? 'bg-gradient-to-br from-[#B026FF] to-purple-600 text-white rounded-br-sm' : 'bg-white/10 border border-white/5 text-white/90 rounded-bl-sm backdrop-blur-md'
              }`}>
                {msg.text}
              </div>
            </div>
          );
        })}
        <div ref={messagesEndRef} />
      </div>

      <div className="p-4 bg-[#0A0E17] border-t border-white/10 pb-6 md:pb-4">
        <form onSubmit={handleSendMessage} className="max-w-4xl mx-auto relative flex items-center">
          <input 
            type="text"
            value={inputText}
            onChange={(e) => setInputText(e.target.value)}
            placeholder="Type a message..."
            className="w-full bg-white/5 border border-white/10 rounded-full pl-6 pr-14 py-4 text-sm text-white focus:outline-none focus:border-[#00E5FF]/50 transition-colors shadow-inner"
          />
          <button type="submit" disabled={!inputText.trim()} className="absolute right-2 w-10 h-10 flex items-center justify-center bg-gradient-to-r from-[#00E5FF] to-[#B026FF] text-white rounded-full hover:scale-105 transition-all disabled:opacity-30">
            <svg className="w-5 h-5 ml-1" fill="currentColor" viewBox="0 0 20 20"><path d="M10.894 2.553a1 1 0 00-1.788 0l-7 14a1 1 0 001.169 1.409l5-1.429A1 1 0 009 15.571V11a1 1 0 112 0v4.571a1 1 0 00.725.962l5 1.428a1 1 0 001.17-1.408l-7-14z"></path></svg>
          </button>
        </form>
      </div>
    </div>
  );
};

export default PrivateChat;