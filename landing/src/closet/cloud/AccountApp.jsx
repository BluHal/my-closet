import { useCallback, useEffect, useRef, useState } from 'react';
import { ArrowLeft, Check, Eye, EyeOff, LockKeyhole } from 'lucide-react';
import ClosetApp from '../ClosetApp.jsx';
import { configureStorage, database } from '../storage.js';
import { cloud, authRedirect } from './client.js';
import { readLegacyWardrobe, syncWardrobe } from './sync.js';
import { ErrorMessage, useAction } from '../components/Common.jsx';
import './account.css';

const readAuthRoute = () => ({ 'sign-up': 'signup', 'sign-in': 'signin' })[location.hash.slice(1)] || null;

function GoogleMark() {
  return <svg aria-hidden="true" width="20" height="20" viewBox="0 0 48 48"><path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5Z"/><path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6C44.4 38.03 46.98 31.86 46.98 24.55Z"/><path fill="#FBBC05" d="M10.53 28.59A14.4 14.4 0 0 1 9.75 24c0-1.59.27-3.13.76-4.59l-7.98-6.19A23.87 23.87 0 0 0 0 24c0 3.87.93 7.53 2.56 10.78l7.97-6.19Z"/><path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.9-5.8l-7.73-6c-2.15 1.45-4.92 2.3-8.17 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48Z"/></svg>;
}


function AuthForm({ recovery = false, onRecovered, initialMode = 'signin', onLocal }) {
  const [mode, setMode] = useState(recovery ? 'update' : initialMode);
  const [email, setEmail] = useState(''), [name, setName] = useState(''), [password, setPassword] = useState(''), [visible, setVisible] = useState(false), [message, setMessage] = useState('');
  const { run, error, busy, setError } = useAction();
  const changeMode = next => { if (next === 'signup' || next === 'signin') history.replaceState(null, '', `#${next === 'signup' ? 'sign-up' : 'sign-in'}`); setMode(next); setPassword(''); setMessage(''); setError(''); };
  const submit = event => {
    event.preventDefault();
    run(async () => {
      setMessage('');
      if (!cloud) throw new Error('Online accounts are not connected yet. Your existing wardrobe is still available on this device.');
      let result;
      if (mode === 'signup') {
        result = await cloud.auth.signUp({ email: email.trim(), password, options: { data: { name: name.trim() }, emailRedirectTo: authRedirect() } });
        if (!result.error && !result.data.session) setMessage('Check your email to confirm your account, then sign in here.');
      } else if (mode === 'reset') {
        result = await cloud.auth.resetPasswordForEmail(email.trim(), { redirectTo: `${authRedirect()}?recovery=1` });
        if (!result.error) setMessage('If an account exists for this email, you’ll receive a password reset link.');
      } else if (mode === 'update') {
        result = await cloud.auth.updateUser({ password });
        if (!result.error) { history.replaceState(null, '', authRedirect()); onRecovered(); }
      } else result = await cloud.auth.signInWithPassword({ email: email.trim(), password });
      if (result.error) throw result.error;
    });
  };
  const signInWithGoogle = () => run(async () => {
    setMessage('');
    if (!cloud) throw new Error('Online accounts are not connected yet.');
    const { error } = await cloud.auth.signInWithOAuth({ provider: 'google', options: { redirectTo: authRedirect(), queryParams: { prompt: 'select_account' } } });
    if (error) throw error;
  });
  const title = ({ signin: 'Welcome back.', signup: 'A closet of your own.', reset: 'Let’s get you back in.', update: 'A fresh password.' })[mode];
  return <div className="closet-app ca-auth-page">
    <header className="ca-header"><div className="ca-header-inner"><a className="ca-wordmark" href="/">My closet<span>.</span></a><a className="ca-auth-back" href={onLocal ? "#overview" : "/"} onClick={onLocal}><ArrowLeft size={16}/>{onLocal ? 'Back to wardrobe' : 'Back to home'}</a></div></header>
    <main className="ca-auth-main"><div className="ca-auth-intro"><LockKeyhole size={28} aria-hidden="true"/><h1>{title}</h1><p>{mode === 'signup' ? 'Your pieces, favorite outfits, and everyday looks. Together, wherever you open your closet.' : mode === 'signin' ? 'Your wardrobe is right where you left it.' : mode === 'reset' ? 'We’ll send you a link to choose a new password.' : 'Choose a new password for your account.'}</p></div>
      {['signin', 'signup'].includes(mode) && <div className="ca-social-signin"><button className="ca-google-button" disabled={!cloud || busy} onClick={signInWithGoogle}><GoogleMark/>Continue with Google</button><div className="ca-auth-divider"><span>or use email</span></div></div>}
      <form className="ca-auth-form" onSubmit={submit}>
        {!cloud && <p className="ca-auth-setup-note" role="status">Account setup isn’t finished yet. Sign-up and sign-in will be available once online storage is connected. Your existing wardrobe is still saved on this device.</p>}
        {mode === 'signup' && <label>Your name<input disabled={!cloud || busy} autoComplete="name" value={name} onChange={event => setName(event.target.value)} maxLength={60} required autoFocus/></label>}
        {mode !== 'update' && <label>Email<input disabled={!cloud || busy} type="email" autoComplete="email" value={email} onChange={event => setEmail(event.target.value)} maxLength={254} required autoFocus={mode !== 'signup'}/></label>}
        {mode !== 'reset' && <label>Password<span className="ca-password-field"><input disabled={!cloud || busy} aria-label="Password" type={visible ? 'text' : 'password'} autoComplete={mode === 'signin' ? 'current-password' : 'new-password'} value={password} onChange={event => setPassword(event.target.value)} minLength={mode === 'signin' ? 1 : 8} maxLength={128} required aria-describedby={mode !== 'signin' ? 'password-hint' : undefined}/><button type="button" className="ca-icon-button" onClick={() => setVisible(value => !value)} aria-label={visible ? 'Hide password' : 'Show password'}>{visible ? <EyeOff size={18}/> : <Eye size={18}/>}</button></span>{mode !== 'signin' && <small id="password-hint">Use at least 8 characters.</small>}</label>}
        <ErrorMessage>{error}</ErrorMessage>{message && <p className="ca-auth-message" role="status"><Check size={18}/>{message}</p>}
        <button className="ca-primary-button ca-full-button" disabled={busy || !cloud} type="submit">{busy ? 'One moment…' : ({ signin: 'Sign in', signup: 'Create account', reset: 'Send reset link', update: 'Save new password' })[mode]}</button>
        {mode === 'signin' && <button className="ca-text-button" type="button" onClick={() => changeMode('reset')}>Forgot your password?</button>}
      </form>
      {mode === 'update' && <button className="ca-text-button ca-recovery-back" type="button" onClick={onRecovered}>Back to sign in</button>}
      {mode !== 'update' && <p className="ca-auth-switch">{mode === 'signup' ? 'Already have an account?' : mode === 'signin' ? 'New to My closet?' : 'Remember your password?'}<button className="ca-text-button" type="button" onClick={() => changeMode(mode === 'signin' ? 'signup' : 'signin')}>{mode === 'signin' ? 'Create an account' : 'Sign in'}</button></p>}
      <p className="ca-auth-privacy">{cloud ? 'Your photos stay private. Photo processing happens on your device, and compressed copies sync to your account.' : 'Photo processing happens on your device. Nothing is uploaded while online accounts are disconnected.'}</p>
    </main>
  </div>;
}
function SignedInApp({ user }) {
  const [status, setStatus] = useState('waiting'), [syncError, setSyncError] = useState(''), [lastSynced, setLastSynced] = useState(null);
  const active = useRef(true), running = useRef(null);
  const synchronize = useCallback(() => {
    if (running.current) return running.current;
    if (!navigator.onLine) { setStatus('offline'); return Promise.resolve(); }
    setStatus('syncing'); setSyncError('');
    running.current = (async () => {
      try {
        let pending;
        do {
          await syncWardrobe(cloud);
          const db = await database();
          pending = await new Promise((resolve, reject) => { const request = db.transaction('sync').objectStore('sync').count(); request.onsuccess = () => resolve(request.result); request.onerror = () => reject(request.error); });
        } while (pending && active.current);
        if (active.current) { setStatus('synced'); setLastSynced(Date.now()); } }
      catch (error) { if (active.current) { setStatus('error'); setSyncError(error.message || 'Your changes are saved here. Try syncing again.'); } }
      finally { running.current = null; }
    })();
    return running.current;
  }, []);
  useEffect(() => {
    active.current = true;
    let timer;
    const schedule = () => { setStatus('waiting'); clearTimeout(timer); timer = setTimeout(synchronize, 1800); };
    const visible = () => { if (document.visibilityState === 'visible') synchronize(); };
    const offline = () => setStatus('offline');
    synchronize();
    const interval = setInterval(() => { if (document.visibilityState === 'visible') synchronize(); }, 300000);
    addEventListener('closet-data-changed', schedule); addEventListener('online', synchronize); addEventListener('offline', offline); document.addEventListener('visibilitychange', visible);
    return () => { active.current = false; clearTimeout(timer); clearInterval(interval); removeEventListener('closet-data-changed', schedule); removeEventListener('online', synchronize); removeEventListener('offline', offline); document.removeEventListener('visibilitychange', visible); };
  }, [synchronize]);
  const signOut = async () => {
    const db = await database();
    const pending = await new Promise((resolve, reject) => { const request = db.transaction('sync').objectStore('sync').count(); request.onsuccess = () => resolve(request.result); request.onerror = () => reject(request.error); });
    if (pending && !window.confirm('Some changes are saved only on this device. Sign out now? They will sync when you sign back into this account.')) return;
    const { error } = await cloud.auth.signOut({ scope: 'local' });
    if (error) throw error;
  };
  return <ClosetApp account={{ user, status, syncError, lastSynced, synchronize, signOut, readLegacyWardrobe }}/>;
}
export default function AccountApp() {
  const [session, setSession] = useState(undefined), [error, setError] = useState(''), [recovery, setRecovery] = useState(new URLSearchParams(location.search).has('recovery'));
  const identity = useRef(undefined);
  const [authRoute, setAuthRoute] = useState(readAuthRoute);
  useEffect(() => { const changed = () => setAuthRoute(readAuthRoute()); addEventListener('hashchange', changed); return () => removeEventListener('hashchange', changed); }, []);
  useEffect(() => {
    if (!cloud) return;
    const { data: { subscription } } = cloud.auth.onAuthStateChange((event, next) => {
      if (event === 'PASSWORD_RECOVERY') setRecovery(true);
      const id = next?.user?.id || null;
      if (identity.current !== undefined && identity.current !== id) { location.reload(); return; }
      if (identity.current === undefined) { configureStorage(id); identity.current = id; }
      if (next && readAuthRoute() && event !== 'PASSWORD_RECOVERY') { history.replaceState(null, '', '#overview'); setAuthRoute(null); }
      setSession(next);
    });
    cloud.auth.getSession().then(({ error }) => { if (error) setError(error.message); }).catch(error => setError(error.message));
    return () => subscription.unsubscribe();
  }, []);
  const openAccount = () => { location.hash = 'sign-up'; };
  const backToWardrobe = event => { event?.preventDefault(); location.hash = 'overview'; };
  if (!cloud) return authRoute ? <AuthForm key={authRoute} initialMode={authRoute} onLocal={backToWardrobe}/> : <ClosetApp onOpenAccount={openAccount}/>;
  if (error) return <div className="closet-app ca-auth-main"><h1>Your account couldn’t open.</h1><ErrorMessage>{error}</ErrorMessage><button className="ca-primary-button" onClick={() => location.reload()}>Try again</button></div>;
  if (session === undefined) return <div className="closet-app ca-loading" role="status">Opening your account…</div>;
  if (recovery || !session) return <AuthForm key={`${recovery}:${authRoute}`} initialMode={authRoute || 'signin'} recovery={recovery} onRecovered={() => { history.replaceState(null, '', authRedirect()); setRecovery(false); }}/>;
  return <SignedInApp user={session.user}/>;
}
