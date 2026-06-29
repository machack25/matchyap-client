import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import ReCAPTCHA from 'react-google-recaptcha';

const AuthPage = () => {
  const [isLogin, setIsLogin] = useState(true);
  const [formData, setFormData] = useState({ username: '', password: '' });
  const [captchaValue, setCaptchaValue] = useState(null);
  const navigate = useNavigate();

  const handleAuth = async (e) => {
    e.preventDefault();
    if (!captchaValue) {
      alert("Please complete the 'I'm not a robot' captcha.");
      return;
    }

const endpoint = isLogin 
  ? 'https://matchyap-api.onrender.com/api/login' 
  : 'https://matchyap-api.onrender.com/api/register';
  
    try {
      const response = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ...formData, captcha: captchaValue }),
      });
      const data = await response.json();

      if (response.ok) {
        if (isLogin) {
          localStorage.setItem('token', data.token);
          localStorage.setItem('user', JSON.stringify(data.user)); 
          navigate('/dashboard'); 
        } else {
          alert("Account created! Please login.");
          setIsLogin(true); 
        }
      } else {
        alert(data.error || "Authentication failed.");
      }
    } catch (err) {
      alert("Cannot connect to server. Ensure it's running on port 5000.");
    }
  };

  return (
    <div className="flex flex-col items-center justify-center min-h-screen bg-[#0B0F1A] text-white font-sans p-6 relative">
      <div className="text-center mb-10">
        <h1 className="text-5xl md:text-6xl font-black tracking-tighter text-transparent bg-clip-text bg-gradient-to-r from-[#00E5FF] to-[#B026FF] mb-2 drop-shadow-[0_0_20px_rgba(176,38,255,0.3)]">
          MatchYap
        </h1>
      </div>

      <div className="w-full max-w-md bg-white/5 border border-white/10 p-8 rounded-[2rem] shadow-2xl backdrop-blur-md">
        <h2 className="text-2xl font-black tracking-wide mb-6 text-center text-white">
          {isLogin ? "Welcome Back" : "Create Account"}
        </h2>

        <form onSubmit={handleAuth} className="space-y-4">
          <input 
            type="text" placeholder="Username" required
            onChange={(e) => setFormData({...formData, username: e.target.value})}
            className="w-full bg-black/40 border border-white/10 rounded-xl px-4 py-3 text-white focus:outline-none focus:border-[#00E5FF]/50 transition-colors" 
          />
          <input 
            type="password" placeholder="Password" required
            onChange={(e) => setFormData({...formData, password: e.target.value})}
            className="w-full bg-black/40 border border-white/10 rounded-xl px-4 py-3 text-white focus:outline-none focus:border-[#B026FF]/50 transition-colors" 
          />
          
          <div className="flex justify-center pt-2 pb-2">
            <ReCAPTCHA
              sitekey="6Lc9BhItAAAAAFWDLI7goS6qo4lTmg6CbH5mMAT2"
              onChange={(val) => setCaptchaValue(val)}
              theme="dark" 
            />
          </div>

          <button type="submit" className="w-full bg-gradient-to-r from-[#B026FF] to-[#00E5FF] text-black font-black uppercase tracking-widest py-3.5 rounded-xl hover:scale-[1.02] active:scale-95 transition-all shadow-[0_0_20px_rgba(0,229,255,0.3)]">
            {isLogin ? "Login to Dashboard" : "Create Account"}
          </button>
        </form>

        <p className="text-gray-400 text-xs font-bold uppercase tracking-wider mt-8 text-center">
          {isLogin ? "Don't have an account? " : "Already have an account? "}
          <button 
            type="button" 
            onClick={() => setIsLogin(!isLogin)} 
            className="text-[#00E5FF] hover:text-white transition-colors border-b border-[#00E5FF]/30 hover:border-white"
          >
            {isLogin ? "Sign Up" : "Login"}
          </button>
        </p>
      </div>
    </div>
  );
};

export default AuthPage;