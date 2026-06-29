import React, { useEffect, useState, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { io } from 'socket.io-client';
import myImage from '../Media/landing-bg.png'; 

const Dashboard = () => {
  const navigate = useNavigate();
  const [stats, setStats] = useState({ totalMatches: 0, privateMatches: [] });
  const [username, setUsername] = useState('Stranger');  
  const [userId, setUserId] = useState(null);
  const [selectedTags, setSelectedTags] = useState([]); 
  const [incomingCall, setIncomingCall] = useState(null);
  
  const [isSettingsOpen, setIsSettingsOpen] = useState(false);
  const [settingsUsername, setSettingsUsername] = useState('');
  const [settingsPassword, setSettingsPassword] = useState('');
  const [settingsStatus, setSettingsStatus] = useState({ type: '', msg: '' });
  
  const socketRef = useRef(null); 
  
  const [vibes, setVibes] = useState(0);
  const [streak, setStreak] = useState(0);
  const [canClaim, setCanClaim] = useState(false);
  const [activeMatch, setActiveMatch] = useState(null);
  
  const [avatar, setAvatar] = useState('Stranger');
  const [settingsAvatar, setSettingsAvatar] = useState('');

  const AVAILABLE_TAGS = [
    'Gym 💪', 'Anime 🌸', 'Gaming 🎮', 'Music 🎵', 'Movies 🎬', 'Tech 💻', 
    'Travel ✈️', 'Food 🍔', 'Art 🎨', 'Sports 🏀', 'Books 📚', 'Fashion 👗', 
    'Pets 🐶', 'Photography 📷'
  ];

  const AVATAR_CHOICES = [
    'Felix', 'Aneka', 'Jack', 'Luna', 'Kitty', 'Bear', 
    'Max', 'Lucy', 'Oliver', 'Molly', 'Coco', 'Leo'
  ];

  useEffect(() => {
    const userData = localStorage.getItem('user');
    if (!userData) return;
    const user = JSON.parse(userData);
    setUsername(user.username);
    setAvatar(user.avatar || user.username);
    setUserId(user.id);
    setSettingsUsername(user.username);
    setSettingsAvatar(user.avatar || user.username);
    
    fetch(`https://matchyap-api.onrender.com/api/dashboard/${user.id}`)
      .then(res => res.json())
      .then(data => setStats(data))
      .catch(err => console.error("Error fetching stats:", err));

    const rewardKey = `rewards_${user.id}`;
    const rewardData = JSON.parse(localStorage.getItem(rewardKey)) || { streak: 0, lastClaimed: null, vibes: 5 };
    const today = new Date().toDateString();
    const yesterday = new Date(Date.now() - 86400000).toDateString();

    let currentStreak = rewardData.streak;
    let claimable = false;

    if (rewardData.lastClaimed !== today) {
      claimable = true;
      if (rewardData.lastClaimed !== yesterday && rewardData.lastClaimed !== null) currentStreak = 0; 
    }

    setStreak(currentStreak);
    setVibes(rewardData.vibes);
    setCanClaim(claimable);

    const newSocket = io('https://matchyap-api.onrender.com');
    socketRef.current = newSocket;

    newSocket.on('connect', () => {
      newSocket.emit('register-user', user.id);
    });

    newSocket.on('incoming-call', (data) => {
      setIncomingCall(data.callerId);
    });

    newSocket.on('user-status-changed', ({ userId: changedUserId, status }) => {
      setStats(prev => {
        const updatedMatches = prev.privateMatches.map(p => {
          if (String(p.id) === String(changedUserId)) {
            return { ...p, isOnline: status === 'online' };
          }
          return p;
        });
        return { ...prev, privateMatches: updatedMatches };
      });
    });

    return () => {
      if (newSocket) newSocket.disconnect();
    };
  }, []);

  const handleClaimReward = () => {
    if (!userId) return;
    const today = new Date().toDateString();
    let newStreak = streak + 1;
    let rewardVibes = 5 + (newStreak * 2); 
    if (newStreak > 7) newStreak = 1; 

    const newVibes = vibes + rewardVibes;
    localStorage.setItem(`rewards_${userId}`, JSON.stringify({ streak: newStreak, lastClaimed: today, vibes: newVibes }));
    
    setStreak(newStreak);
    setVibes(newVibes);
    setCanClaim(false);
  };

  const handleLogout = () => {
    localStorage.removeItem('token');
    localStorage.removeItem('user');
    navigate('/LandingPage');
  };

  const toggleTag = (tag) => {
    if (selectedTags.includes(tag)) setSelectedTags(selectedTags.filter(t => t !== tag));
    else if (selectedTags.length < 5) setSelectedTags([...selectedTags, tag]);
  };

  const handleRemoveMatch = async (partnerId) => {
    setStats(prev => ({
      ...prev,
      privateMatches: prev.privateMatches.filter(p => p.id !== partnerId),
      totalMatches: Math.max(0, prev.totalMatches - 1)
    }));
    setActiveMatch(null); 

    try {
      await fetch('https://matchyap-api.onrender.com/api/match/remove', {
        method: 'DELETE',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ userId: userId, partnerId: partnerId })
      });
    } catch (err) {
      console.error("Failed to remove match:", err);
    }
  };

  const handleSaveSettings = async (e) => {
    e.preventDefault();
    setSettingsStatus({ type: 'info', msg: 'Updating profile...' });

    try {
      const response = await fetch('https://matchyap-api.onrender.com/api/user/settings', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          userId: userId,
          newUsername: settingsUsername,
          newPassword: settingsPassword,
          newAvatar: settingsAvatar 
        })
      });

      const data = await response.json();

      if (data.success) {
        setSettingsStatus({ type: 'success', msg: data.message });
        setUsername(data.user.username); 
        setAvatar(data.user.avatar); 
        
        const localUserData = JSON.parse(localStorage.getItem('user'));
        localStorage.setItem('user', JSON.stringify({ ...localUserData, username: data.user.username, avatar: data.user.avatar }));
        
        setSettingsPassword(''); 
        setTimeout(() => {
          setIsSettingsOpen(false);
          setSettingsStatus({ type: '', msg: '' });
        }, 1500);
      } else {
        setSettingsStatus({ type: 'error', msg: data.error || 'Update failed' });
      }
    } catch (err) {
      console.error(err);
      setSettingsStatus({ type: 'error', msg: 'Server connection error.' });
    }
  };

  const onlineMatches = stats.privateMatches?.filter(p => p.isOnline) || [];
  const offlineMatches = stats.privateMatches?.filter(p => !p.isOnline) || [];

  const callerData = stats.privateMatches?.find(p => String(p.id) === String(incomingCall));
  const callerUsername = callerData ? callerData.username : "Unknown User";

  return (
    <div 
      className="min-h-screen text-white font-sans p-3 sm:p-6 md:p-8 lg:p-10 select-none flex flex-col items-center relative bg-[#0B0F1A] overflow-x-hidden"
      style={{
        backgroundImage: `url(${myImage})`, 
        backgroundSize: 'cover',
        backgroundPosition: 'center',
        backgroundAttachment: 'fixed',
        backgroundRepeat: 'no-repeat'
      }}
    >
      {/* BASE OVERLAY */}
      <div className="absolute inset-0 bg-[#0B0F1A]/85 backdrop-blur-[2px] pointer-events-none z-0" />

      {/* AMBIENT ORBS: Scaled for mobile and desktop */}
      <div className="absolute top-[-5%] left-[-10%] w-[250px] h-[250px] md:w-[600px] md:h-[600px] bg-[#00E5FF]/20 rounded-full blur-[100px] md:blur-[180px] animate-pulse pointer-events-none z-0" style={{ animationDuration: '8s' }} />
      <div className="absolute bottom-[5%] right-[-10%] w-[250px] h-[250px] md:w-[600px] md:h-[600px] bg-[#B026FF]/20 rounded-full blur-[100px] md:blur-[180px] animate-pulse pointer-events-none z-0" style={{ animationDuration: '10s' }} />

      <div className="relative z-10 w-full flex flex-col items-center">
        
        {/* Header */}
        <header className="w-full max-w-6xl flex justify-between items-center mb-6 md:mb-8 bg-white/5 backdrop-blur-xl p-3 sm:p-4 md:p-5 rounded-2xl border border-white/10 shadow-lg">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 md:w-12 md:h-12 rounded-full bg-gradient-to-tr from-[#B026FF] to-[#00E5FF] p-[2px] shadow-[0_0_15px_rgba(0,229,255,0.3)] shrink-0">
              <img src={`https://api.dicebear.com/7.x/avataaars/svg?seed=${avatar}`} alt="Avatar" className="w-full h-full rounded-full bg-black object-cover" />
            </div>
            <div className="flex flex-col">
              <h2 className="text-[10px] sm:text-xs md:text-sm font-bold tracking-wide text-gray-300">Welcome back,</h2>
              {/* Truncate long usernames on mobile */}
              <p className="text-xs sm:text-sm md:text-base text-[#00E5FF] font-black tracking-wider truncate max-w-[100px] sm:max-w-[200px]">@{username}</p>
            </div>
          </div>
          <div className="flex gap-2 sm:gap-4 items-center">
            <button 
              onClick={() => setIsSettingsOpen(true)} 
              className="hover:text-[#B026FF] transition-colors p-2 cursor-pointer text-lg md:text-xl shrink-0" 
              title="Settings"
            >
              ⚙️
            </button>
            <button onClick={handleLogout} className="text-xs md:text-sm bg-red-500/10 hover:bg-red-500/20 text-red-400 px-3 md:px-6 py-2 md:py-2.5 rounded-xl border border-red-500/20 transition-all font-bold shrink-0">
              Logout
            </button>
          </div>
        </header>

        {/* Stats & Rewards */}
        <section className="w-full max-w-6xl grid grid-cols-1 md:grid-cols-2 gap-4 md:gap-6 mb-8">
          <div className="bg-white/5 backdrop-blur-xl border border-white/10 rounded-2xl md:rounded-3xl p-6 md:p-8 flex flex-col items-center justify-center shadow-lg hover:border-white/20 hover:bg-white/10 transition-colors">
            <span className="text-gray-400 text-xs md:text-sm uppercase tracking-widest mb-2 font-semibold text-center">Total Matches</span>
            <span className="text-4xl md:text-5xl font-black text-white">{stats.totalMatches}</span>
          </div>
          <div className="bg-gradient-to-br from-[#120B1A]/80 to-[#0A161A]/80 backdrop-blur-xl border border-white/10 rounded-2xl md:rounded-3xl p-5 md:p-6 flex flex-col justify-center shadow-lg relative overflow-hidden group hover:border-[#00E5FF]/30 transition-all">
            <div className="absolute -top-10 -right-4 text-9xl opacity-5 group-hover:opacity-10 transition-opacity pointer-events-none">💎</div>
            <div className="flex justify-between items-center mb-5 z-10">
              <div className="flex flex-col">
                <span className="text-gray-400 text-[10px] md:text-xs uppercase tracking-widest font-semibold flex items-center gap-1 mb-1"> Available Vibes</span>
                <span className="text-3xl md:text-4xl font-black text-transparent bg-clip-text bg-gradient-to-r from-[#00E5FF] to-[#B026FF]">{vibes}</span>
              </div>
              <button onClick={handleClaimReward} disabled={!canClaim} className={`px-4 md:px-5 py-2.5 md:py-3 rounded-xl font-bold text-xs md:text-sm transition-all shadow-md ${canClaim ? 'bg-gradient-to-r from-[#B026FF] to-[#00E5FF] text-black shadow-[0_0_15px_rgba(0,229,255,0.4)] hover:scale-105 active:scale-95 animate-pulse' : 'bg-black/40 border border-white/10 text-gray-500 cursor-not-allowed shadow-none'}`}>
                {canClaim ? 'Claim Daily' : 'Claimed'}
              </button>
            </div>
            <div className="w-full z-10">
              <div className="flex justify-between items-center mb-2">
                <span className="text-[9px] md:text-[10px] uppercase text-gray-400 tracking-widest font-bold">7-Day Streak</span>
                <span className="text-[10px] font-bold text-[#00E5FF]">{streak} / 7 Days</span>
              </div>
              <div className="flex justify-between gap-1.5 md:gap-2">
                {[1, 2, 3, 4, 5, 6, 7].map(day => (
                  <div key={day} className={`w-full h-2 md:h-2.5 rounded-full transition-all duration-500 ${day <= streak ? 'bg-gradient-to-r from-[#B026FF] to-[#00E5FF] shadow-[0_0_8px_rgba(0,229,255,0.5)]' : 'bg-black/50 border border-white/5'}`} />
                ))}
              </div>
            </div>
          </div>
        </section>

        {/* Action Cards */}
        <section className="w-full max-w-6xl grid grid-cols-1 lg:grid-cols-3 gap-4 md:gap-6 mb-10">
          <button onClick={() => navigate('/chat', { state: { tags: ['random'] } })} className="lg:col-span-1 h-full flex flex-col items-center p-6 md:p-8 bg-gradient-to-b from-white/5 to-black/20 backdrop-blur-xl rounded-2xl md:rounded-3xl border border-[#00E5FF]/30 hover:bg-white/10 transition-all duration-300 shadow-[0_0_15px_rgba(0,229,255,0.1)] hover:shadow-[0_0_25px_rgba(0,229,255,0.25)] text-center justify-center group active:scale-[0.98]">
            <div className="w-14 h-14 md:w-16 md:h-16 bg-[#00E5FF]/20 rounded-full flex items-center justify-center text-2xl md:text-3xl mb-4 group-hover:scale-110 transition-transform">🎲</div>
            <h3 className="text-xl md:text-2xl font-black mb-2 tracking-wide">Random Chat</h3>
            <p className="text-xs md:text-sm text-gray-400 leading-relaxed max-w-[220px]">Skip the filter. Jump straight into the unknown.</p>
          </button>

          <div className="lg:col-span-2 h-full flex flex-col items-center p-6 md:p-8 bg-gradient-to-b from-white/5 to-black/20 backdrop-blur-xl rounded-2xl md:rounded-3xl border border-[#B026FF]/30 hover:bg-white/10 transition-all duration-300 shadow-[0_0_15px_rgba(176,38,255,0.1)] hover:shadow-[0_0_25px_rgba(176,38,255,0.25)] text-center relative overflow-hidden group">
            <div className="absolute top-4 right-4 md:top-6 md:right-6">
              <span className={`text-[10px] md:text-xs font-black px-3 py-1.5 rounded-full tracking-widest ${selectedTags.length === 5 ? 'bg-red-500/20 text-red-400 border border-red-500/30' : 'bg-white/10 text-gray-300 border border-white/10'}`}>
                {selectedTags.length}/5
              </span>
            </div>
            <div className="w-14 h-14 md:w-16 md:h-16 bg-[#B026FF]/20 rounded-full flex items-center justify-center text-2xl md:text-3xl mb-4 group-hover:scale-110 transition-transform">🎯</div>
            <h3 className="text-xl md:text-2xl font-black mb-2 tracking-wide">Interest-Based</h3>
            <p className="text-xs md:text-sm text-gray-400 mb-6 max-w-[300px]">Select up to 5 topics to instantly filter your queue.</p>

            <div className="flex flex-wrap justify-center gap-2 md:gap-3 mb-8 w-full max-w-lg">
              {AVAILABLE_TAGS.map(tag => {
                const isSelected = selectedTags.includes(tag);
                return (
                  <button 
                    key={tag} 
                    onClick={() => toggleTag(tag)} 
                    disabled={!isSelected && selectedTags.length >= 5} 
                    className={`px-3 py-2 md:px-4 md:py-2.5 text-xs font-bold rounded-full border transition-all duration-300 ${isSelected ? 'bg-gradient-to-r from-[#B026FF] to-[#00E5FF] border-transparent text-black shadow-[0_0_15px_rgba(176,38,255,0.4)] transform scale-105' : 'bg-black/40 border-white/10 text-gray-400 hover:border-white/30 hover:text-white disabled:opacity-30 disabled:cursor-not-allowed'}`}
                  >
                    {tag}
                  </button>
                );
              })}
            </div>

            <button onClick={() => navigate('/chat', { state: { tags: selectedTags } })} disabled={selectedTags.length === 0} className="w-full max-w-sm mt-auto py-3.5 md:py-4 bg-gradient-to-r from-[#B026FF] to-[#00E5FF] text-black font-black uppercase tracking-widest rounded-xl transition-all shadow-[0_0_20px_rgba(0,229,255,0.3)] hover:shadow-[0_0_30px_rgba(0,229,255,0.6)] disabled:opacity-30 disabled:shadow-none disabled:cursor-not-allowed text-xs md:text-sm hover:scale-[1.02] active:scale-95">
              {selectedTags.length > 0 ? `Find Match (${selectedTags.length})` : 'Select Tags First'}
            </button>
          </div>
        </section>

        {/* 🚀 ONLINE MATCHES SECTION */}
        {onlineMatches.length > 0 && (
          <section className="w-full max-w-6xl mb-10">
            <div className="flex justify-between items-end border-b border-white/10 pb-4 mb-6">
              <h3 className="text-xl md:text-2xl font-black tracking-wide flex items-center gap-3">
                <span className="w-3 h-3 bg-green-500 rounded-full animate-pulse shadow-[0_0_10px_rgba(34,197,94,0.8)]"></span>
                Online Now
              </h3>
              <span className="bg-white/10 text-[10px] md:text-xs font-bold px-3 py-1.5 rounded-full text-green-400 tracking-widest">
                {onlineMatches.length} ACTIVE
              </span>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-4 md:gap-5">
              {onlineMatches.map(partner => (
                <div key={partner.id} onClick={() => setActiveMatch(partner)} className="bg-white/5 backdrop-blur-md border border-white/10 rounded-2xl p-4 md:p-6 flex flex-col items-center gap-3 hover:bg-white/10 hover:border-[#00E5FF]/50 transition-all cursor-pointer group shadow-lg active:scale-95">
                  <div className="w-16 h-16 md:w-20 md:h-20 rounded-full bg-gradient-to-tr from-green-400 to-[#00E5FF] p-[2px] shadow-[0_0_15px_rgba(34,197,94,0.2)] group-hover:shadow-[0_0_25px_rgba(34,197,94,0.5)] transition-all transform group-hover:scale-105 relative">
                    <img src={`https://api.dicebear.com/7.x/avataaars/svg?seed=${partner.avatar || partner.username}`} alt={partner.username} className="w-full h-full rounded-full bg-black object-cover" />
                    <div className="absolute bottom-0 right-0 w-3.5 h-3.5 md:w-4 md:h-4 bg-green-500 border-2 border-[#0A0E17] rounded-full shadow-[0_0_8px_rgba(34,197,94,1)] animate-pulse"></div>
                  </div>
                  <div className="text-center w-full mt-1 px-2">
                    <p className="font-bold text-sm md:text-base tracking-wide text-white truncate">{partner.username}</p>
                  </div>
                </div>
              ))}
            </div>
          </section>
        )}

        {/* 🚀 OFFLINE MATCHES SECTION */}
        <section className="w-full max-w-6xl mb-12">
          <div className="flex justify-between items-end border-b border-white/10 pb-4 mb-6">
            <h3 className="text-xl md:text-2xl font-black tracking-wide flex items-center gap-3 text-gray-400">
              Offline Matches
            </h3>
            <span className="bg-white/5 text-[10px] md:text-xs font-bold px-3 py-1.5 rounded-full text-gray-500 tracking-widest">
              {offlineMatches.length} SLEEPING
            </span>
          </div>

          {offlineMatches.length > 0 ? (
            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-4 md:gap-5">
              {offlineMatches.map(partner => (
                <div key={partner.id} onClick={() => setActiveMatch(partner)} className="bg-white/5 backdrop-blur-md border border-white/10 rounded-2xl p-4 md:p-6 flex flex-col items-center gap-3 hover:bg-white/10 transition-all cursor-pointer group shadow-lg opacity-60 hover:opacity-100 grayscale hover:grayscale-0 active:scale-95">
                  <div className="w-16 h-16 md:w-20 md:h-20 rounded-full bg-gray-700 p-[2px] transition-all transform group-hover:scale-105 relative">
                    <img src={`https://api.dicebear.com/7.x/avataaars/svg?seed=${partner.avatar || partner.username}`} alt={partner.username} className="w-full h-full rounded-full bg-black object-cover" />
                  </div>
                  <div className="text-center w-full mt-1 px-2">
                    <p className="font-bold text-sm md:text-base tracking-wide text-gray-300 truncate">{partner.username}</p>
                  </div>
                </div>
              ))}
            </div>
          ) : (
            stats.totalMatches === 0 && (
              <div className="bg-white/5 backdrop-blur-md border border-white/10 rounded-2xl md:rounded-3xl p-8 md:p-16 text-center text-gray-400 flex flex-col items-center shadow-inner mx-2">
                <div className="w-16 h-16 md:w-20 md:h-20 bg-black/40 rounded-full flex items-center justify-center text-3xl md:text-4xl mb-4 border border-white/10 shadow-lg">🔒</div>
                <h4 className="text-lg md:text-xl font-black text-white mb-2 tracking-wide">No Matches Yet</h4>
                <p className="text-xs md:text-sm max-w-xs md:max-w-sm leading-relaxed text-gray-500">Reach a 100% connection score with someone in the video chat to permanently unlock their profile here.</p>
              </div>
            )
          )}
        </section>

      </div>

      {/* Interactive Action Modal */}
      {activeMatch && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-sm p-4 transition-opacity">
          <div className="bg-[#0A0E17] w-full max-w-sm rounded-[2rem] border border-white/10 p-6 flex flex-col items-center shadow-2xl relative transform transition-transform translate-y-0">
            <button onClick={() => setActiveMatch(null)} className="absolute top-5 right-5 text-gray-400 hover:text-white bg-white/5 w-8 h-8 rounded-full flex items-center justify-center transition-colors">✕</button>

            <div className="relative mb-4 mt-2">
              <div className={`w-24 h-24 rounded-full bg-gradient-to-tr p-[2px] ${activeMatch.isOnline ? 'from-green-400 to-[#00E5FF] shadow-[0_0_20px_rgba(34,197,94,0.4)]' : 'from-gray-600 to-gray-500 grayscale'}`}>
                <img src={`https://api.dicebear.com/7.x/avataaars/svg?seed=${activeMatch.avatar || activeMatch.username}`} alt={activeMatch.username} className="w-full h-full rounded-full bg-black object-cover" />
              </div>
              {activeMatch.isOnline && <div className="absolute bottom-1 right-1 w-5 h-5 bg-green-500 border-4 border-[#0A0E17] rounded-full shadow-[0_0_10px_rgba(34,197,94,0.8)] animate-pulse"></div>}
            </div>

            <h3 className="text-2xl font-black tracking-wide text-white mb-1 truncate max-w-[250px]">{activeMatch.username}</h3>
            <p className={`text-[10px] font-black tracking-widest uppercase mb-6 px-3 py-1 rounded-full ${activeMatch.isOnline ? 'text-green-400 bg-green-500/10' : 'text-gray-400 bg-gray-500/10'}`}>
              Status: {activeMatch.isOnline ? 'Online' : 'Offline'}
            </p>

            {/* Mobile-Friendly Stacking Buttons */}
            <div className="w-full flex flex-col sm:flex-row gap-3 mb-3">
              <button 
                onClick={() => navigate(`/private-chat/${activeMatch.id}`)} 
                className="flex-1 bg-white/5 hover:bg-white/10 border border-white/10 rounded-xl py-3.5 font-bold transition-all flex items-center justify-center gap-2 text-sm"
              >
                💬 Chat
              </button>
              <button 
                onClick={() => navigate(`/private-video/${activeMatch.id}`)} 
                className="flex-1 bg-gradient-to-r from-[#B026FF] to-[#00E5FF] text-black rounded-xl py-3.5 font-black transition-all hover:scale-[1.02] active:scale-95 shadow-[0_0_15px_rgba(0,229,255,0.3)] flex items-center justify-center gap-2 text-sm"
              >
                📹 Video Call
              </button>
            </div>

            <button 
              onClick={() => handleRemoveMatch(activeMatch.id)} 
              className="w-full py-3 text-red-400/80 font-bold hover:text-red-400 hover:bg-red-500/10 rounded-xl transition-all text-sm border border-transparent hover:border-red-500/20 mt-2"
            >
              Remove Match
            </button>
          </div>
        </div>
      )}

      {/* Incoming Call UI */}
      {incomingCall && (
        <div className="fixed top-6 md:top-10 left-1/2 transform -translate-x-1/2 z-[100] bg-[#0A0E17]/95 backdrop-blur-3xl border border-[#00E5FF]/50 shadow-[0_0_40px_rgba(0,229,255,0.4)] p-6 rounded-3xl flex flex-col items-center animate-bounce-soft w-[90%] max-w-[320px]">
          <div className="w-14 h-14 md:w-16 md:h-16 rounded-full bg-[#00E5FF]/20 flex items-center justify-center text-2xl md:text-3xl mb-3 animate-pulse">📞</div>
          <h3 className="font-black text-lg md:text-xl mb-1 text-center">Incoming Call!</h3>
          <p className="text-[#00E5FF] font-bold text-xs md:text-sm mb-5 truncate w-full text-center">From: {callerUsername}</p>
          <div className="flex gap-3 w-full">
            <button 
              onClick={() => {
                navigate(`/private-video/${incomingCall}`, { state: { isAnswering: true, callerId: incomingCall } });
                setIncomingCall(null);
              }}
              className="flex-1 py-3 bg-green-500 hover:bg-green-400 text-black font-bold rounded-xl transition-all text-sm"
            >
              Accept
            </button>
            <button 
              onClick={() => {
                socketRef.current.emit('decline-call', { callerId: incomingCall });
                setIncomingCall(null);
              }}
              className="flex-1 py-3 bg-red-500/20 hover:bg-red-500/40 text-red-400 font-bold border border-red-500/30 rounded-xl transition-all text-sm"
            >
              Decline
            </button>
          </div>
        </div>
      )}

      {/* 🚀 SETTINGS OVERLAY MODAL */}
      {isSettingsOpen && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/75 backdrop-blur-md p-4 transition-opacity animate-fade-in">
          {/* Scrollable container specifically for mobile keyboard popups */}
          <div className="bg-[#0A0E17] w-full max-w-md rounded-[2rem] border border-white/10 p-5 md:p-8 flex flex-col shadow-2xl relative max-h-[85vh] overflow-y-auto custom-scrollbar">
            
            <button 
              onClick={() => { setIsSettingsOpen(false); setSettingsStatus({ type: '', msg: '' }); }} 
              className="absolute top-4 right-4 md:top-5 md:right-5 text-gray-400 hover:text-white bg-white/5 w-8 h-8 rounded-full flex items-center justify-center transition-colors cursor-pointer"
            >
              ✕
            </button>

            <div className="flex items-center gap-3 mb-6 border-b border-white/5 pb-4 mt-2 md:mt-0">
              <span className="text-xl md:text-2xl">⚙️</span>
              <h3 className="text-lg md:text-xl font-black tracking-wide text-white">Account Settings</h3>
            </div>

            <div className="flex flex-col items-center mb-6 bg-white/[0.02] p-4 rounded-2xl border border-white/5">
              <div className="w-16 h-16 md:w-20 md:h-20 rounded-full bg-gradient-to-tr from-[#B026FF] to-[#00E5FF] p-[2px] mb-2 shrink-0">
                <img 
                  src={`https://api.dicebear.com/7.x/avataaars/svg?seed=${settingsAvatar || 'Stranger'}`} 
                  alt="Avatar Live Preview" 
                  className="w-full h-full rounded-full bg-black object-cover" 
                />
              </div>
              <span className="text-[9px] md:text-[10px] uppercase text-gray-400 font-bold tracking-widest text-center">Live Preview</span>
            </div>

            <form onSubmit={handleSaveSettings} className="space-y-4">
              
              <div className="flex flex-col gap-2">
                <label className="text-[10px] md:text-xs text-gray-400 font-bold uppercase tracking-wider">Choose Avatar</label>
                <div className="grid grid-cols-4 sm:grid-cols-6 gap-2 bg-white/5 p-3 rounded-xl border border-white/10">
                  {AVATAR_CHOICES.map(seed => (
                    <div 
                      key={seed}
                      onClick={() => setSettingsAvatar(seed)}
                      className={`cursor-pointer rounded-full p-1 transition-all ${settingsAvatar === seed ? 'bg-gradient-to-tr from-[#B026FF] to-[#00E5FF] scale-110 shadow-[0_0_15px_rgba(0,229,255,0.4)]' : 'hover:bg-white/10'}`}
                    >
                      <img 
                        src={`https://api.dicebear.com/7.x/avataaars/svg?seed=${seed}`} 
                        alt={seed} 
                        className="w-full h-full rounded-full bg-black object-cover" 
                      />
                    </div>
                  ))}
                </div>
              </div>

              <div className="flex flex-col gap-1.5 mt-2">
                <label className="text-[10px] md:text-xs text-gray-400 font-bold uppercase tracking-wider">Username</label>
                <input 
                  type="text"
                  value={settingsUsername}
                  onChange={(e) => setSettingsUsername(e.target.value.replace(/\s+/g, ''))} 
                  placeholder="Change username..."
                  className="w-full bg-white/5 border border-white/10 rounded-xl px-4 py-3.5 md:py-3 text-sm text-white focus:outline-none focus:border-[#00E5FF]/50 transition-colors"
                />
              </div>

              <div className="flex flex-col gap-1.5">
                <label className="text-[10px] md:text-xs text-gray-400 font-bold uppercase tracking-wider">Update Password</label>
                <input 
                  type="password"
                  value={settingsPassword}
                  onChange={(e) => setSettingsPassword(e.target.value)}
                  placeholder="Leave blank to keep current..."
                  className="w-full bg-white/5 border border-white/10 rounded-xl px-4 py-3.5 md:py-3 text-sm text-white focus:outline-none focus:border-[#B026FF]/50 transition-colors"
                />
              </div>

              {settingsStatus.msg && (
                <div className={`w-full py-2.5 px-4 rounded-xl text-xs font-bold border ${
                  settingsStatus.type === 'success' ? 'bg-green-500/10 border-green-500/20 text-green-400' :
                  settingsStatus.type === 'error' ? 'bg-red-500/10 border-red-500/20 text-red-400' :
                  'bg-blue-500/10 border-blue-500/20 text-[#00E5FF]'
                }`}>
                  {settingsStatus.msg}
                </div>
              )}

              <div className="flex flex-col sm:flex-row gap-3 pt-4">
                <button 
                  type="button"
                  onClick={() => { setIsSettingsOpen(false); setSettingsStatus({ type: '', msg: '' }); }}
                  className="flex-1 py-3.5 md:py-3 bg-white/5 hover:bg-white/10 rounded-xl font-bold transition-all text-sm border border-white/5 text-gray-300 cursor-pointer order-2 sm:order-1"
                >
                  Cancel
                </button>
                <button 
                  type="submit"
                  className="flex-1 bg-gradient-to-r from-[#B026FF] to-[#00E5FF] text-black font-black uppercase tracking-widest rounded-xl py-3.5 md:py-3 transition-all hover:scale-[1.02] active:scale-95 shadow-[0_0_15px_rgba(0,229,255,0.2)] cursor-pointer text-sm order-1 sm:order-2"
                >
                  Save Changes
                </button>
              </div>

            </form>
          </div>
        </div>
      )}
    </div>
  );
};

export default Dashboard;