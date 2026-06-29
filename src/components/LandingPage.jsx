import React from 'react';
import { useNavigate } from 'react-router-dom';
import myImage from '../Media/landing-bg.png'; 


const LandingPage = () => {
  const navigate = useNavigate();

  const featureCards = [
    {
      icon: '🔮',
      title: 'Gradual Reveal',
      desc: 'Video starts blurred. The longer you talk and vibe, the clearer it gets.',
      color: 'bg-[#00E5FF]/20'
    },
    {
      icon: '🎯',
      title: 'Interest Matching',
      desc: 'Filter your queue based on tags. Meet people who actually share your hobbies.',
      color: 'bg-[#B026FF]/20'
    },
    {
      icon: '🔒',
      title: 'Safe & Secure',
      desc: 'Skip instantly, report bad actors, and save 100% matches to your private vault.',
      color: 'bg-blue-500/20'
    }
  ];

  return (
    <div 
      className="relative min-h-screen flex flex-col items-center text-white overflow-hidden font-sans select-none bg-[#0B0F1A]"
      style={{
        backgroundImage: `url(${myImage})`, 
        backgroundSize: 'cover',
        backgroundPosition: 'center',
        backgroundAttachment: 'fixed',
        backgroundRepeat: 'no-repeat'
      }}
    >
      <style>
        {`
          @keyframes circle-slide {
            0% { transform: translateX(0); }
            100% { transform: translateX(-50%); }
          }
          .animate-circle-track {
            display: flex;
            width: max-content;
            animation: circle-slide 20s linear infinite;
          }
          .animate-circle-track:hover {
            animation-play-state: paused;
          }
        `}
      </style>
      
      <div className="absolute inset-0 bg-[#0B0F1A]/50 backdrop-blur-[2px] pointer-events-none z-0" />

      <div className="relative z-10 flex flex-col items-center justify-center flex-1 w-full max-w-7xl pt-12 md:pt-20 text-center">

        <div className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-white/5 border border-white/10 backdrop-blur-md mb-8 animate-fade-in-up">
          <span className="w-2 h-2 rounded-full bg-green-500 animate-pulse" />
          <span className="text-xs font-bold tracking-widest uppercase text-gray-300">Live Connections Active</span>
        </div>

        <h1 className="text-5xl sm:text-6xl md:text-8xl font-black tracking-tighter mb-6 leading-tight animate-fade-in-up" style={{ animationDelay: '0.1s' }}>
          <span className="text-white">Meet Strangers.</span><br />
          <span className="text-transparent bg-clip-text bg-gradient-to-r from-[#B026FF] to-[#00E5FF]">
            Build Connection.
          </span>
        </h1>

        <p className="text-lg md:text-xl text-gray-300 max-w-2xl mb-12 font-medium leading-relaxed animate-fade-in-up px-4" style={{ animationDelay: '0.2s' }}>
          The first video chat app where appearances are earned. Start blurred. Talk, vibe, and connect to reveal who's on the other side.
        </p>

        {/* CTA Buttons */}
        <div className="flex flex-col sm:flex-row items-center gap-4 w-full justify-center max-w-md animate-fade-in-up px-4" style={{ animationDelay: '0.3s' }}>
          <button
            onClick={() => navigate('/auth')}
            className="w-full sm:w-52 py-4 rounded-2xl bg-gradient-to-r from-[#B026FF] to-[#00E5FF] text-black font-black text-lg tracking-widest uppercase shadow-[0_0_25px_rgba(0,229,255,0.4)] hover:shadow-[0_0_40px_rgba(0,229,255,0.6)] transition-all transform hover:-translate-y-1 active:translate-y-1 duration-200"
          >
            Join the Queue
          </button>
        </div>

        {/* 🚀 THE INFINITE CIRCLING CARDS */}
        <div className="w-full mt-20 relative overflow-hidden animate-fade-in-up" style={{ animationDelay: '0.4s' }}>
          
          {/* Cinematic fade edges so the cards fade smoothly out of frame */}
          <div className="absolute left-0 top-0 bottom-0 w-16 md:w-32 bg-gradient-to-r from-[#0B0F1A] to-transparent z-20 pointer-events-none" />
          <div className="absolute right-0 top-0 bottom-0 w-16 md:w-32 bg-gradient-to-l from-[#0B0F1A] to-transparent z-20 pointer-events-none" />

          {/* The scrolling track */}
          <div className="animate-circle-track gap-6 py-4">
            
            {/* We render the cards TWICE to create a seamless infinite loop */}
            {[...featureCards, ...featureCards].map((card, index) => (
              <div 
                key={index} 
                className="w-[280px] md:w-[320px] flex-shrink-0 flex flex-col items-center p-6 rounded-3xl bg-[#0A0E17]/80 border border-white/10 backdrop-blur-xl hover:bg-white/10 transition-colors duration-300 transform hover:-translate-y-2 cursor-default"
              >
                <div className={`w-12 h-12 rounded-full ${card.color} flex items-center justify-center text-2xl mb-4 shadow-lg`}>
                  {card.icon}
                </div>
                <h3 className="text-xl font-bold text-white mb-2">{card.title}</h3>
                <p className="text-sm text-gray-400 text-center leading-relaxed">
                  {card.desc}
                </p>
              </div>
            ))}

          </div>
        </div>

      </div>
    </div>
  );
};

export default LandingPage;