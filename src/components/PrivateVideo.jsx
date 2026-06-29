import React, { useEffect, useRef, useState } from 'react';
import { io } from 'socket.io-client';
import { useNavigate, useParams, useLocation } from 'react-router-dom';

const rtcConfig = { iceServers: [{ urls: 'stun:stun.l.google.com:19302' }] };

const PrivateVideo = () => {
  const { id: partnerId } = useParams(); 
  const navigate = useNavigate();
  const location = useLocation();
  
  const isAnswering = location.state?.isAnswering || false;
  const callerId = location.state?.callerId || null;

  const localVideoRef = useRef(null);
  const remoteVideoRef = useRef(null);
  const localStreamRef = useRef(null);
  const peerConnectionRef = useRef(null);
  const socketRef = useRef(null); // 🚀 THE FIX: Keep socket safe inside the component
  
  const [callStatus, setCallStatus] = useState(isAnswering ? 'connecting' : 'ringing'); 
  const [userId, setUserId] = useState(null);

  useEffect(() => {
    const userData = localStorage.getItem('user');
    const user = userData ? JSON.parse(userData) : null;
    if (!user) return navigate('/dashboard');
    setUserId(user.id);

    // 1. Connect the socket safely
    socketRef.current = io('https://matchyap-api.onrender.com');

    socketRef.current.on('connect', () => {
      console.log("Video Room Socket Connected:", socketRef.current.id);
      socketRef.current.emit('register-user', user.id);

      // 🚀 THE FIX: Instantly ring the other person! Do NOT wait for camera permissions!
      if (isAnswering) {
        console.log("Accepting call from:", callerId);
        socketRef.current.emit('accept-call', { callerId: callerId, receiverId: user.id });
      } else {
        console.log("Ringing user:", partnerId);
        socketRef.current.emit('call-user', { callerId: user.id, receiverId: partnerId });
      }
    });

    // 2. Load the camera independently in the background
    const startCamera = async () => {
      try {
        const stream = await navigator.mediaDevices.getUserMedia({ video: true, audio: true });
        localStreamRef.current = stream;
        if (localVideoRef.current) localVideoRef.current.srcObject = stream;
      } catch (err) { 
        console.error("Camera denied or unavailable:", err); 
        // Note: Call still rings even if camera fails!
      }
    };
    startCamera();

    // 3. WebRTC Setup when call is accepted
    socketRef.current.on('call-accepted', async (data) => {
      console.log("Call Accepted! Starting video connection...");
      socketRef.current.emit('join-private-room', data.roomId); 
      setCallStatus('connected');
      
      peerConnectionRef.current = createPeerConnection(socketRef.current);
      
      if (data.role === 'initiator') {
        const offer = await peerConnectionRef.current.createOffer();
        await peerConnectionRef.current.setLocalDescription(offer);
        socketRef.current.emit('webrtc-offer', offer);
      }
    });

    socketRef.current.on('call-declined', () => setCallStatus('declined'));
    socketRef.current.on('call-failed', () => setCallStatus('failed'));

    socketRef.current.on('webrtc-offer', async (offer) => {
      if (!peerConnectionRef.current) peerConnectionRef.current = createPeerConnection(socketRef.current);
      await peerConnectionRef.current.setRemoteDescription(new RTCSessionDescription(offer));
      const answer = await peerConnectionRef.current.createAnswer();
      await peerConnectionRef.current.setLocalDescription(answer);
      socketRef.current.emit('webrtc-answer', answer);
    });

    socketRef.current.on('webrtc-answer', async (answer) => {
      if (peerConnectionRef.current) await peerConnectionRef.current.setRemoteDescription(new RTCSessionDescription(answer));
    });

    socketRef.current.on('webrtc-ice-candidate', async (candidate) => {
      if (peerConnectionRef.current) await peerConnectionRef.current.addIceCandidate(new RTCIceCandidate(candidate));
    });

    socketRef.current.on('partner-disconnected', () => navigate('/dashboard'));

    return () => {
      if (socketRef.current) socketRef.current.disconnect();
      if (localStreamRef.current) localStreamRef.current.getTracks().forEach(t => t.stop());
    };
  }, [partnerId, navigate, isAnswering, callerId]);

  const createPeerConnection = (socket) => {
    const pc = new RTCPeerConnection(rtcConfig);
    if (localStreamRef.current) {
      localStreamRef.current.getTracks().forEach(t => pc.addTrack(t, localStreamRef.current));
    }
    pc.ontrack = (e) => { 
      if (remoteVideoRef.current) remoteVideoRef.current.srcObject = e.streams[0]; 
    };
    pc.onicecandidate = (e) => { 
      if (e.candidate) socket.emit('webrtc-ice-candidate', e.candidate); 
    };
    return pc;
  };

  return (
    <div className="w-full h-screen bg-black overflow-hidden relative font-sans text-white select-none">
      <video ref={remoteVideoRef} autoPlay playsInline className="absolute inset-0 w-full h-full object-cover" />
      <div className="absolute top-6 right-6 w-28 md:w-40 aspect-[3/4] bg-[#111] rounded-2xl overflow-hidden border-2 border-white/20 shadow-2xl z-20">
        <video ref={localVideoRef} autoPlay playsInline muted className="w-full h-full object-cover transform -scale-x-100" />
      </div>

      {callStatus === 'ringing' && (
        <div className="absolute inset-0 bg-black/80 backdrop-blur-md flex flex-col items-center justify-center z-10">
          <div className="w-20 h-20 bg-[#B026FF]/20 rounded-full flex items-center justify-center mb-6 animate-pulse border border-[#B026FF]/50 shadow-[0_0_30px_rgba(176,38,255,0.4)]"><span className="text-4xl">📞</span></div>
          <h2 className="text-2xl font-black tracking-widest uppercase mb-2">Ringing...</h2>
        </div>
      )}

      {callStatus === 'declined' && (
        <div className="absolute inset-0 bg-black/90 backdrop-blur-lg flex flex-col items-center justify-center z-10">
          <h2 className="text-red-500 text-3xl font-black mb-4">Call Declined</h2>
          <button onClick={() => navigate('/dashboard')} className="px-8 py-3 bg-white/10 rounded-full font-bold">Return to Dashboard</button>
        </div>
      )}

      {callStatus === 'failed' && (
        <div className="absolute inset-0 bg-black/90 backdrop-blur-lg flex flex-col items-center justify-center z-50">
          <h2 className="text-red-500 text-3xl font-black mb-2">User is Offline</h2>
          <p className="text-gray-400 mb-6 text-center max-w-sm">They must be on the Dashboard to receive your call.</p>
          <button onClick={() => navigate('/dashboard')} className="px-8 py-3 bg-white/10 hover:bg-white/20 rounded-full font-bold transition-all">Return to Dashboard</button>
        </div>
      )}

      <div className="absolute bottom-10 left-1/2 transform -translate-x-1/2 z-30 flex gap-6">
        <button onClick={() => navigate('/dashboard')} className="w-16 h-16 bg-red-500 hover:bg-red-400 rounded-full flex items-center justify-center shadow-lg transition-transform active:scale-95">
          <svg className="w-8 h-8 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2.5" d="M16 8l-8 8m0-8l8 8" /></svg>
        </button>
      </div>
    </div>
  );
};

export default PrivateVideo;