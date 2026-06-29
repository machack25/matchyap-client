import React, { useEffect, useRef, useState } from 'react';
import { io } from 'socket.io-client';
import { useNavigate, useLocation } from 'react-router-dom';

const socket = io('https://matchyap-api.onrender.com');

const rtcConfig = {
  iceServers: [{ urls: 'stun:stun.l.google.com:19302' }]
};

const ICEBREAKERS = {
  'Gym 💪': "Who can lift more? What's your current PR?",
  'Anime 🌸': "Sub or Dub? What are your top 3 all-time?",
  'Gaming 🎮': "PC or Console? What are you playing right now?",
  'Music 🎵': "If you could only listen to one artist forever, who is it?",
  'Movies 🎬': "What's a movie you rate a perfect 10/10?",
  'Tech 💻': "Are you a coder, a gamer, or a gadget nerd?",
  'Travel ✈️': "What's the best country you've ever visited?",
  'Food 🍔': "If you had to eat one meal for the rest of your life...",
  'Art 🎨': "What kind of art do you make (or admire)?",
  'Sports 🏀': "Did you catch the last game? Who's your team?",
  'Books 📚': "What's a book that completely changed your perspective?",
  'Fashion 👗': "Describe your personal style in 3 words.",
  'Pets 🐶': "Cats, dogs, or something exotic? Show me a pic!",
  'Photography 📷': "Digital or Film? What do you love shooting?",
  'Random': "Say hi and see where the vibe takes you!"
};

const VideoRoom = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const [isChatOpen, setIsChatOpen] = useState(false);
  
  const searchTags = location.state?.tags || ['random'];
  const allowFallback = location.state?.fallback || false;

  const localVideoRef = useRef(null);
  const remoteVideoRef = useRef(null);
  const localStreamRef = useRef(null);
  const peerConnectionRef = useRef(null);
  
  const [matchStatus, setMatchStatus] = useState('searching'); 
  const [connectionScore, setConnectionScore] = useState(15); 
  const [matchedTag, setMatchedTag] = useState(''); 
  const scoreRef = useRef(15); 
  const [messages, setMessages] = useState([]);
  const [chatInput, setChatInput] = useState('');
  
  const [partnerId, setPartnerId] = useState(null); 
  const [hasSavedMatch, setHasSavedMatch] = useState(false);
  const [showMatchCelebration, setShowMatchCelebration] = useState(false);
  const [availableVibes, setAvailableVibes] = useState(0);
  const [isReporting, setIsReporting] = useState(false); // 🚀 New Report State

  const updateScore = (newScore) => {
    setConnectionScore(newScore);
    scoreRef.current = newScore;
  };

  useEffect(() => {
    const userData = localStorage.getItem('user');
    const user = userData ? JSON.parse(userData) : null;
    if (user) {
      const rewardKey = `rewards_${user.id}`;
      const rewardData = JSON.parse(localStorage.getItem(rewardKey)) || { vibes: 0 };
      setAvailableVibes(rewardData.vibes);
    }
  }, []);

  useEffect(() => {
    if (connectionScore >= 100 && matchStatus === 'paired' && !hasSavedMatch) {
      setHasSavedMatch(true); 
      setShowMatchCelebration(true); 

      setTimeout(() => setShowMatchCelebration(false), 4000);

      const userData = localStorage.getItem('user');
      const user = userData ? JSON.parse(userData) : { id: null };

      if (user.id && partnerId) {
        fetch('https://matchyap-api.onrender.com/api/match/save', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            initiatorId: user.id,
            receiverId: partnerId,
            connectionScore: 100,
            sparkFelt: true
          })
        }).catch(err => console.error("Failed to auto-save match", err));
      }
    }
  }, [connectionScore, matchStatus, hasSavedMatch, partnerId]);

  useEffect(() => {
    socket.connect();
    const startLocalStream = async () => {
      try {
        const stream = await navigator.mediaDevices.getUserMedia({ video: true, audio: true });
        localStreamRef.current = stream;
        if (localVideoRef.current) localVideoRef.current.srcObject = stream;
      } catch (err) { console.error("Camera denied", err); }
    };
    startLocalStream();
    
    const userData = localStorage.getItem('user');
    const user = userData ? JSON.parse(userData) : { id: null };
    socket.emit('join-queue', { tags: searchTags, fallback: allowFallback, userId: user.id });

    return () => {
      socket.emit('leave-room');
      socket.disconnect();
      if (localStreamRef.current) localStreamRef.current.getTracks().forEach(t => t.stop());
    };
  }, []);

  const createPeerConnection = () => {
    const pc = new RTCPeerConnection(rtcConfig);
    if (localStreamRef.current) localStreamRef.current.getTracks().forEach(t => pc.addTrack(t, localStreamRef.current));
    pc.ontrack = (e) => { if (remoteVideoRef.current) remoteVideoRef.current.srcObject = e.streams[0]; };
    pc.onicecandidate = (e) => { if (e.candidate) socket.emit('webrtc-ice-candidate', e.candidate); };
    return pc;
  };

  useEffect(() => {
    socket.on('match-found', async (data) => {
      setMatchStatus('paired');
      
      const foundTag = data.matchedOn || 'Random';
      setMatchedTag(foundTag);
      setPartnerId(data.partnerId); 
      updateScore(15);
      setHasSavedMatch(false); 
      setShowMatchCelebration(false);
      
      const icebreakerText = ICEBREAKERS[foundTag] || ICEBREAKERS['Random'];
      setMessages([
        { id: 'sys', sender: 'system', text: `✨ Connected via ${foundTag}!` },
        { id: 'sys2', sender: 'system', text: `Icebreaker: ${icebreakerText}` }
      ]);
      
      setIsChatOpen(true);

      peerConnectionRef.current = createPeerConnection();
      if (data.role === 'initiator') {
        const offer = await peerConnectionRef.current.createOffer();
        await peerConnectionRef.current.setLocalDescription(offer);
        socket.emit('webrtc-offer', offer);
      }
    });

    socket.on('webrtc-offer', async (offer) => {
      if (!peerConnectionRef.current) peerConnectionRef.current = createPeerConnection();
      await peerConnectionRef.current.setRemoteDescription(new RTCSessionDescription(offer));
      const answer = await peerConnectionRef.current.createAnswer();
      await peerConnectionRef.current.setLocalDescription(answer);
      socket.emit('webrtc-answer', answer);
    });

    socket.on('webrtc-answer', async (answer) => {
      if (peerConnectionRef.current) await peerConnectionRef.current.setRemoteDescription(new RTCSessionDescription(answer));
    });

    socket.on('webrtc-ice-candidate', async (candidate) => {
      if (peerConnectionRef.current) await peerConnectionRef.current.addIceCandidate(new RTCIceCandidate(candidate));
    });

    socket.on('receive-message', (data) => {
      setMessages(prev => [...prev, { id: Date.now(), sender: 'remote', text: data.text }]);
    });

    socket.on('score-synchronized', (data) => updateScore(data.newScore));

    socket.on('partner-disconnected', () => {
      console.log("Partner disconnected! Cleaning up and re-queuing...");

      if (remoteVideoRef.current) {
        remoteVideoRef.current.srcObject = null;
      }
      
      if (peerConnectionRef.current) {
        peerConnectionRef.current.ontrack = null;
        peerConnectionRef.current.onicecandidate = null;
        peerConnectionRef.current.close();
        peerConnectionRef.current = null;
      }
      
      setMatchStatus('searching');
      setMessages([]);
      updateScore(15);
      setHasSavedMatch(false);
      setShowMatchCelebration(false);
      setIsChatOpen(false); 
      
      const userData = localStorage.getItem('user');
      const user = userData ? JSON.parse(userData) : { id: null };
      
      socket.emit('join-queue', { tags: searchTags, fallback: allowFallback, userId: user.id });
    });

    return () => {
      socket.off('match-found');
      socket.off('webrtc-offer');
      socket.off('webrtc-answer');
      socket.off('webrtc-ice-candidate');
      socket.off('receive-message');
      socket.off('score-synchronized');
      socket.off('partner-disconnected');
    };
  }, [searchTags, allowFallback]);

  const getBlurClass = (score) => {
    if (score <= 20) return 'blur-[35px] grayscale-[50%]'; 
    if (score <= 50) return 'blur-[15px] grayscale-[20%]'; 
    if (score <= 80) return 'blur-[5px] grayscale-0';  
    return 'blur-0 grayscale-0 brightness-110';                      
  };

  const handleSendMessage = (e) => {
    e.preventDefault();
    if (!chatInput.trim() || matchStatus !== 'paired') return;
    const newScore = Math.min(connectionScore + 3, 100);
    setMessages(prev => [...prev, { id: Date.now(), sender: 'local', text: chatInput }]);
    updateScore(newScore);
    socket.emit('send-message', { text: chatInput });
    socket.emit('update-connection-score', { newScore });
    setChatInput('');
  };

  const handleVibeClick = () => {
    if (matchStatus !== 'paired') return;
    if (availableVibes > 0) {
      const userData = localStorage.getItem('user');
      const user = userData ? JSON.parse(userData) : null;
      if (user) {
        const rewardKey = `rewards_${user.id}`;
        const rewardData = JSON.parse(localStorage.getItem(rewardKey)) || { vibes: 0 };
        rewardData.vibes -= 1;
        localStorage.setItem(rewardKey, JSON.stringify(rewardData));
        setAvailableVibes(rewardData.vibes); 
      }
      const newScore = Math.min(connectionScore + 10, 100);
      updateScore(newScore);
      socket.emit('update-connection-score', { newScore });
    } else {
      setMessages(prev => {
        const lastMsg = prev[prev.length - 1];
        if (lastMsg && lastMsg.text.includes('out of Vibes')) return prev; 
        return [...prev, { id: Date.now(), sender: 'system', text: '⚠️ You are out of Vibes! Claim your daily reward on the Dashboard tomorrow.' }];
      });
      setIsChatOpen(true);
    }
  };

  const handleStopClick = () => {
    socket.emit('leave-room');
    navigate('/dashboard');
  };

  const handleSkipClick = () => {
    socket.emit('leave-room');
    
    if (remoteVideoRef.current) remoteVideoRef.current.srcObject = null;
    if (peerConnectionRef.current) peerConnectionRef.current.close();
    peerConnectionRef.current = null;
    
    setMatchStatus('searching');
    setMessages([]);
    updateScore(15);
    setHasSavedMatch(false);
    setShowMatchCelebration(false);
    
    const userData = localStorage.getItem('user');
    const user = userData ? JSON.parse(userData) : { id: null };
    socket.emit('join-queue', { tags: searchTags, fallback: allowFallback, userId: user.id });
  };

  // 🚀 NEW: The Core Report Mechanism
  const handleReportClick = async () => {
    if (!partnerId || matchStatus !== 'paired') return;
    setIsReporting(true);

    try {
      let screenshotDataUrl = null;

      if (remoteVideoRef.current) {
        const canvas = document.createElement('canvas');
        canvas.width = remoteVideoRef.current.videoWidth || 640;
        canvas.height = remoteVideoRef.current.videoHeight || 480;
        const ctx = canvas.getContext('2d');
        ctx.drawImage(remoteVideoRef.current, 0, 0, canvas.width, canvas.height);
        
        screenshotDataUrl = canvas.toDataURL('image/jpeg', 0.5); 
      }

      const userData = JSON.parse(localStorage.getItem('user')) || {};

      await fetch('https://matchyap-api.onrender.com/api/report', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          reporterId: userData.id,
          reportedId: partnerId,
          screenshot: screenshotDataUrl, // The raw base64 image!
          reason: 'Inappropriate behavior/content automatically flagged via UI.',
          timestamp: new Date().toISOString()
        })
      });

      setMessages(prev => [...prev, { id: Date.now(), sender: 'system', text: '🚨 Report filed securely. Skipping you to a safe match...' }]);
      
      setTimeout(() => {
        handleSkipClick();
        setIsReporting(false);
      }, 1500);

    } catch (err) {
      console.error("Failed to process report:", err);
      setMessages(prev => [...prev, { id: Date.now(), sender: 'system', text: '⚠️ Report network error. Skipping match anyway.' }]);
      setTimeout(() => {
        handleSkipClick();
        setIsReporting(false);
      }, 1500);
    }
  };

  return (
    <div className="w-full h-screen bg-[#05070B] flex flex-col md:flex-row md:p-4 gap-4 overflow-hidden text-white font-sans select-none">
      
      {/* 🎬 LEFT/MAIN: VIDEO STAGE */}
      <div className="flex-1 relative flex flex-col md:flex-row overflow-hidden bg-black md:bg-[#0A0E17] md:rounded-[2rem] md:border md:border-white/5 md:shadow-2xl z-0">
        
        
        {showMatchCelebration && (
          <div className="absolute inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm transition-opacity duration-500 pointer-events-none">
            <div className="text-center animate-zoom-in">
              <h1 className="text-5xl md:text-7xl font-black italic text-transparent bg-clip-text bg-gradient-to-r from-[#00E5FF] to-[#B026FF] tracking-tighter mb-4 drop-shadow-[0_0_25px_rgba(176,38,255,0.5)]">
                IT'S A MATCH
              </h1>
              <p className="text-xl text-white font-medium mb-2">Identity Unlocked.</p>
              <div className="flex items-center justify-center gap-2 text-sm text-[#00E5FF] animate-pulse">
                <div className="w-4 h-4 border-2 border-t-[#00E5FF] border-white/20 rounded-full animate-spin" />
                Saving to Private Matches...
              </div>
            </div>
          </div>
        )}

        
        <div className="flex-1 relative z-10 overflow-hidden bg-[#0A0E17]">
          <video 
            ref={remoteVideoRef} 
            autoPlay 
            playsInline 
            className={`absolute inset-0 w-full h-full object-cover transition-all duration-1000 ease-out opacity-90 ${getBlurClass(connectionScore)}`} 
          />
          <div className="md:hidden absolute bottom-0 left-0 w-full h-12 bg-gradient-to-t from-black to-transparent pointer-events-none" />
          <div className="hidden md:block absolute inset-0 bg-gradient-to-t from-black/60 via-transparent to-black/30 pointer-events-none" />
        </div>

        <div className="w-full h-[2px] md:w-[2px] md:h-full bg-[#00E5FF]/20 z-30 shadow-[0_0_15px_rgba(0,229,255,0.4)]" />

        
        <div className="flex-1 relative z-20 overflow-hidden bg-black transition-all duration-500">
          <video 
            ref={localVideoRef} 
            autoPlay 
            playsInline 
            muted 
            className="absolute inset-0 w-full h-full object-cover transform -scale-x-100 opacity-90" 
          />
          <div className="md:hidden absolute top-0 left-0 w-full h-12 bg-gradient-to-b from-black to-transparent pointer-events-none" />
          <div className="absolute bottom-0 left-0 w-full h-32 md:h-40 bg-gradient-to-t from-black/90 to-transparent pointer-events-none" />
          <div className="hidden md:block absolute inset-0 bg-gradient-to-t from-black/60 via-transparent to-black/30 pointer-events-none" />
        </div>

        {/* --- OVERLAYS --- */}
        <div className="absolute top-6 left-6 right-6 flex justify-between items-start z-40 pointer-events-none">
          <div className="flex flex-col gap-2">
            {matchStatus === 'paired' && (
              <span className="inline-block px-4 py-1.5 bg-black/40 backdrop-blur-md rounded-full text-xs font-bold border border-white/10 text-transparent bg-clip-text bg-gradient-to-r from-[#00E5FF] to-[#B026FF] shadow-lg">
                Linked via {matchedTag}
              </span>
            )}
          </div>
          
          <div className="flex items-center gap-3 pointer-events-auto">
            {matchStatus === 'paired' && (
              <div className="hidden md:flex flex-col items-end bg-black/40 backdrop-blur-md px-4 py-2 rounded-2xl border border-white/5 shadow-lg">
                <div className="text-[#00E5FF] font-black text-2xl drop-shadow-[0_0_12px_rgba(0,229,255,0.6)] leading-none">{connectionScore}%</div>
                <div className="text-[9px] text-white/60 uppercase tracking-widest mt-1">Link Strength</div>
              </div>
            )}
            {matchStatus === 'paired' && (
              <div className="md:hidden bg-black/40 backdrop-blur-md px-3 py-1.5 rounded-full text-xs font-bold border border-white/10 text-[#00E5FF]">
                {connectionScore}%
              </div>
            )}
            <button onClick={() => setIsChatOpen(true)} className="md:hidden px-4 py-1.5 bg-[#00E5FF]/20 border border-[#00E5FF]/30 rounded-full text-xs font-bold active:scale-95">
              💬 Chat
            </button>
          </div>
        </div>

        {/* SEARCHING SCREEN */}
        {matchStatus === 'searching' && (
          <div className="absolute inset-0 flex flex-col items-center justify-center z-30 bg-black/50 backdrop-blur-sm pointer-events-none">
            <div className="w-16 h-16 border-4 border-t-[#00E5FF] border-white/10 rounded-full animate-spin mb-4 shadow-[0_0_30px_rgba(0,229,255,0.3)]" />
            <p className="text-xl font-medium tracking-wide text-white/70 animate-pulse drop-shadow-md mb-3">Scanning network...</p>
            
            {searchTags[0] !== 'random' && (
              <div className="flex flex-col items-center">
                <p className="text-[10px] text-gray-400 uppercase tracking-widest font-bold mb-2">Looking for shared interests:</p>
                <div className="flex flex-wrap justify-center gap-2 max-w-[80%]">
                  {searchTags.map(tag => (
                    <span key={tag} className="px-3 py-1 bg-white/10 border border-white/20 rounded-full text-xs font-bold text-white shadow-lg">
                      {tag}
                    </span>
                  ))}
                </div>
              </div>
            )}
            {searchTags[0] === 'random' && (
              <span className="px-4 py-1 bg-white/10 border border-white/20 rounded-full text-xs font-bold text-gray-300">
                Random Queue 🎲
              </span>
            )}
          </div>
        )}

        {/* Floating Action Dock */}
        <div className="absolute bottom-8 md:bottom-10 left-1/2 transform -translate-x-1/2 z-40 flex items-center gap-3 bg-white/10 md:bg-white/5 backdrop-blur-xl px-5 py-3 rounded-full border border-white/20 md:border-white/10 shadow-[0_10px_40px_rgba(0,0,0,0.5)] pointer-events-auto">
          
          {/* Dashboard Leave */}
          <button onClick={handleStopClick} title="Return to Dashboard" className="w-12 h-12 flex items-center justify-center rounded-full bg-white/5 hover:bg-gray-500/20 text-white/50 hover:text-white transition-all border border-transparent hover:border-gray-500/30">
            <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2.5" d="M6 18L18 6M6 6l12 12"></path></svg>
          </button>
          
          {/* 🚀 NEW: Report Button */}
          <button 
            onClick={handleReportClick} 
            disabled={isReporting || matchStatus !== 'paired'} 
            title="Report User (Screenshots instantly)" 
            className="w-12 h-12 flex items-center justify-center rounded-full bg-white/5 hover:bg-red-500/20 text-white/50 hover:text-red-500 transition-all border border-transparent hover:border-red-500/30 disabled:opacity-30 disabled:hover:bg-white/5"
          >
            {isReporting ? (
               <div className="w-5 h-5 border-2 border-t-red-500 border-red-500/30 rounded-full animate-spin" />
            ) : (
               <span className="text-xl">🚨</span>
            )}
          </button>

          {/* Skip Match */}
          <button onClick={handleSkipClick} className="px-6 py-3 rounded-full bg-white/10 border border-white/10 font-bold hover:bg-white/20 text-white transition-all active:scale-95 text-sm">
            Skip ⏭️
          </button>
          
          {/* Send Vibe */}
          <button 
            onClick={handleVibeClick} 
            disabled={matchStatus !== 'paired'} 
            className="flex items-center gap-2 px-6 md:px-8 py-3 rounded-full bg-gradient-to-r from-[#B026FF] to-[#00E5FF] text-black font-black tracking-wide shadow-[0_0_20px_rgba(176,38,255,0.4)] transition-all active:scale-95 disabled:opacity-40 disabled:shadow-none text-sm hover:scale-105"
          >
            Vibe ❤️ 
            <span className="bg-black/20 text-black px-2 py-0.5 rounded-full text-[10px]">
              {availableVibes}
            </span>
          </button>
        </div>
      </div>

      {/* 💬 RIGHT: CHAT PANEL */}
      <div className={`
        fixed inset-x-0 bottom-0 h-[65vh] z-50 bg-[#0A0E17]/95 backdrop-blur-3xl rounded-t-[2rem] border-t border-white/10 shadow-[0_-10px_40px_rgba(0,0,0,0.5)] transition-transform duration-300
        ${isChatOpen ? 'translate-y-0' : 'translate-y-full'}
        md:static md:translate-y-0 md:h-full md:w-[340px] lg:w-[380px] md:bg-white/[0.02] md:border md:border-white/5 md:rounded-[2rem] md:shadow-2xl flex flex-col
      `}>
        <div className="flex justify-between items-center p-5 md:hidden border-b border-white/5">
          <h3 className="font-bold text-lg">Live Chat</h3>
          <button onClick={() => setIsChatOpen(false)} className="w-8 h-8 flex items-center justify-center bg-white/10 rounded-full text-sm active:scale-95">⌄</button>
        </div>

        <div className="hidden md:flex px-6 py-5 border-b border-white/5 bg-gradient-to-b from-white/5 to-transparent justify-between items-center">
          <div>
            <h3 className="font-bold text-lg tracking-wide text-white">Live Chat</h3>
            <p className="text-[10px] text-gray-400 uppercase tracking-wider mt-1">Interactions unblur video</p>
          </div>
          <div className="w-8 h-8 rounded-full bg-white/5 flex items-center justify-center text-sm">💬</div>
        </div>

        <div className="flex-1 overflow-y-auto p-5 space-y-4 custom-scrollbar">
          {messages.length === 0 && matchStatus === 'paired' && (
            <div className="h-full flex flex-col items-center justify-center text-center opacity-50">
              <div className="text-4xl mb-3">👋</div>
              <p className="text-sm">Say hi to break the ice!</p>
            </div>
          )}
          {messages.map((msg, i) => (
            <div key={i} className={`flex flex-col ${msg.sender === 'local' ? 'items-end' : msg.sender === 'system' ? 'items-center' : 'items-start'}`}>
              <div className={`max-w-[85%] rounded-2xl px-4 py-2.5 text-sm shadow-sm ${
                msg.sender === 'local' ? 'bg-gradient-to-r from-[#B026FF] to-purple-700 text-white rounded-br-sm' :
                msg.sender === 'system' ? 'text-white/90 font-bold text-[10px] text-center uppercase tracking-widest bg-white/10 border border-white/20 py-2 px-4 rounded-full mt-2 mb-2 shadow-lg' :
                'bg-white/10 border border-white/5 text-white/90 rounded-bl-sm backdrop-blur-md'
              }`}>
                {msg.text}
              </div>
            </div>
          ))}
        </div>

        <form onSubmit={handleSendMessage} className="p-4 bg-black/20 border-t border-white/5">
          <div className="relative flex items-center">
            <input 
              type="text"
              value={chatInput}
              onChange={(e) => setChatInput(e.target.value)}
              disabled={matchStatus !== 'paired' || isReporting}
              placeholder={matchStatus === 'paired' ? "Type a message..." : "Waiting..."}
              className="w-full bg-white/5 border border-white/10 rounded-full pl-5 pr-12 py-3 text-sm text-white focus:outline-none focus:border-[#00E5FF]/50 disabled:opacity-40 transition-colors"
            />
            <button type="submit" disabled={matchStatus !== 'paired' || !chatInput.trim() || isReporting} className="absolute right-2 w-8 h-8 flex items-center justify-center bg-[#00E5FF]/20 text-[#00E5FF] rounded-full hover:bg-[#00E5FF] hover:text-black transition-all disabled:opacity-30">
              <svg className="w-4 h-4 ml-0.5" fill="currentColor" viewBox="0 0 20 20"><path d="M10.894 2.553a1 1 0 00-1.788 0l-7 14a1 1 0 001.169 1.409l5-1.429A1 1 0 009 15.571V11a1 1 0 112 0v4.571a1 1 0 00.725.962l5 1.428a1 1 0 001.17-1.408l-7-14z"></path></svg>
            </button>
          </div>
        </form>
      </div>

    </div>
  );
};

export default VideoRoom;