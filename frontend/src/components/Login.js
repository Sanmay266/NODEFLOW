import React, { useState, useContext } from 'react';
import AuthContext from '../contexts/AuthContext';
import { api } from '../utils/api';
import { useNotifications } from './NotificationProvider';
import { Lock, Mail } from 'lucide-react';

const Login = () => {
  const [isLogin, setIsLogin] = useState(true);
  const [formData, setFormData] = useState({
    email: '',
    password: '',
    confirmPassword: ''
  });
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const { login } = useContext(AuthContext);
  const notifications = useNotifications();

  const handleInputChange = (e) => {
    setFormData({
      ...formData,
      [e.target.name]: e.target.value
    });
    setError('');
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);
    setError('');

    try {
      if (!isLogin && formData.password !== formData.confirmPassword) {
        setError('Passwords do not match');
        setLoading(false);
        return;
      }

      const result = isLogin
        ? await api.login(formData.email, formData.password)
        : await api.register(formData.email, formData.password);

      login(result.token, result.user);

      notifications.success(`${isLogin ? 'Login' : 'Registration'} successful`, {
        title: 'Welcome to NodeFlow!'
      });
    } catch (err) {
      const errorMessage = err.message || 'Something went wrong';
      setError(errorMessage);
      notifications.error(errorMessage, {
        title: `${isLogin ? 'Login' : 'Registration'} Failed`
      });
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen w-full flex items-center justify-center bg-background p-4">
      <div className="w-full max-w-md">
        <div className="text-center mb-8">
          <div className="inline-flex items-center justify-center w-16 h-16 rounded-3xl bg-primary text-primary-foreground mb-4 shadow-lg shadow-primary/20">
            <span className="text-2xl font-bold">N</span>
          </div>
          <h1 className="text-3xl font-bold tracking-tight text-foreground">NodeFlow</h1>
          <p className="text-muted-foreground mt-2">
            {isLogin ? 'Welcome back! Please sign in.' : 'Create your account to get started.'}
          </p>
        </div>

        <div className="bg-white rounded-[2rem] shadow-xl border border-border/50 p-8 relative overflow-hidden">
          {/* Decorative background blob */}
          <div className="absolute -top-20 -right-20 w-40 h-40 bg-pastel-purple/30 rounded-full blur-3xl"></div>
          <div className="absolute -bottom-20 -left-20 w-40 h-40 bg-pastel-mint/30 rounded-full blur-3xl"></div>

          <div className="relative z-10">
            {error && (
              <div className="mb-6 p-4 rounded-2xl bg-destructive/10 text-destructive text-sm font-medium flex items-center gap-2">
                <div className="w-1.5 h-1.5 rounded-full bg-destructive"></div>
                {error}
              </div>
            )}

            <form onSubmit={handleSubmit} className="space-y-5">
              <div className="space-y-2">
                <label className="text-sm font-medium text-foreground ml-1">Email Address</label>
                <div className="relative">
                  <Mail className="absolute left-4 top-1/2 -translate-y-1/2 text-muted-foreground" size={18} />
                  <input
                    type="email"
                    name="email"
                    className="w-full pl-11 pr-4 py-3 rounded-xl bg-secondary/50 border-transparent focus:bg-white focus:border-primary/20 focus:ring-4 focus:ring-primary/5 transition-all outline-none text-foreground placeholder:text-muted-foreground/70"
                    value={formData.email}
                    onChange={handleInputChange}
                    required
                    placeholder="name@example.com"
                  />
                </div>
              </div>

              <div className="space-y-2">
                <label className="text-sm font-medium text-foreground ml-1">Password</label>
                <div className="relative">
                  <Lock className="absolute left-4 top-1/2 -translate-y-1/2 text-muted-foreground" size={18} />
                  <input
                    type="password"
                    name="password"
                    className="w-full pl-11 pr-4 py-3 rounded-xl bg-secondary/50 border-transparent focus:bg-white focus:border-primary/20 focus:ring-4 focus:ring-primary/5 transition-all outline-none text-foreground placeholder:text-muted-foreground/70"
                    value={formData.password}
                    onChange={handleInputChange}
                    required
                    placeholder="••••••••"
                  />
                </div>
              </div>

              {!isLogin && (
                <div className="space-y-2">
                  <label className="text-sm font-medium text-foreground ml-1">Confirm Password</label>
                  <div className="relative">
                    <Lock className="absolute left-4 top-1/2 -translate-y-1/2 text-muted-foreground" size={18} />
                    <input
                      type="password"
                      name="confirmPassword"
                      className="w-full pl-11 pr-4 py-3 rounded-xl bg-secondary/50 border-transparent focus:bg-white focus:border-primary/20 focus:ring-4 focus:ring-primary/5 transition-all outline-none text-foreground placeholder:text-muted-foreground/70"
                      value={formData.confirmPassword}
                      onChange={handleInputChange}
                      required
                      placeholder="••••••••"
                    />
                  </div>
                </div>
              )}

              <button
                type="submit"
                disabled={loading}
                className="w-full py-3.5 rounded-xl bg-primary text-primary-foreground font-semibold shadow-lg shadow-primary/20 hover:bg-primary/90 hover:shadow-xl hover:shadow-primary/30 active:scale-[0.98] transition-all disabled:opacity-70 disabled:cursor-not-allowed mt-2"
              >
                {loading ? 'Please wait...' : (isLogin ? 'Sign In' : 'Create Account')}
              </button>
            </form>

            <div className="mt-8 text-center">
              <p className="text-muted-foreground text-sm">
                {isLogin ? "Don't have an account? " : "Already have an account? "}
                <button
                  type="button"
                  onClick={() => {
                    setIsLogin(!isLogin);
                    setError('');
                    setFormData({ email: '', password: '', confirmPassword: '' });
                  }}
                  className="text-primary font-semibold hover:underline decoration-2 underline-offset-4 transition-all"
                >
                  {isLogin ? 'Sign up' : 'Sign in'}
                </button>
              </p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default Login;