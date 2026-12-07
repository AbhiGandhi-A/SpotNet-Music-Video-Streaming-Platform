'use client';

import { io } from 'socket.io-client';
import { useEffect, useRef, useState } from 'react';

export function WatchTogetherClient({ initialSessions, friends, movies, token, socketUrl }) {
  const [sessions, setSessions] = useState(initialSessions);
  const [activeSession, setActiveSession] = useState(null);
  const [connection, setConnection] = useState('disconnected');
  const [messages, setMessages] = useState([]);
  const [message, setMessage] = useState('');
  const [notice, setNotice] = useState('');
  const [pending, setPending] = useState(false);
  const socketRef = useRef(null);
  const videoRef = useRef(null);
  const activeSessionRef = useRef(activeSession);
  const applyingRemote = useRef(false);
  const lastSync = useRef(0);
  activeSessionRef.current = activeSession;

  useEffect(() => {
    if (!socketUrl || !token) return undefined;
    const socket = io(socketUrl, { autoConnect: false, auth: { token }, reconnection: true, reconnectionAttempts: 10, timeout: 10000 });
    socketRef.current = socket;
    let refreshingToken = false;
    socket.on('connect', () => {
      setConnection('connected');
      const current = activeSessionRef.current;
      if (current) socket.emit('join_room', { room_id: current.room_id }, (result) => {
        if (!result?.ok) setNotice('Could not rejoin the watch room.');
      });
    });
    socket.on('disconnect', () => setConnection('disconnected'));
    socket.on('connect_error', async () => {
      setConnection('reconnecting');
      if (refreshingToken) return;
      refreshingToken = true;
      try {
        const response = await fetch('/api/realtime-token', { cache: 'no-store' });
        if (response.ok) {
          const result = await response.json();
          socket.auth = { token: result.token };
          if (!socket.connected) socket.connect();
        }
      } catch {
        setConnection('unavailable');
      } finally {
        refreshingToken = false;
      }
    });
    socket.on('playback_update', (update) => {
      const current = activeSessionRef.current;
      if (!current || update.session_id !== current.id || !videoRef.current) return;
      const player = videoRef.current;
      applyingRemote.current = true;
      if (Math.abs(player.currentTime - update.time) > 1.5) player.currentTime = update.time;
      if (update.playing && player.paused) player.play().catch(() => {});
      if (!update.playing && !player.paused) player.pause();
      window.setTimeout(() => { applyingRemote.current = false; }, 250);
    });
    socket.on('movie_started', () => {
      const current = activeSessionRef.current;
      if (current && videoRef.current) {
        videoRef.current.src = `/api/movie/${current.movie_id}/play`;
        videoRef.current.play().catch(() => {});
      }
    });
    socket.on('receive_message', (item) => {
      if (activeSessionRef.current && item.session_id === activeSessionRef.current.id) setMessages((current) => [...current, item]);
    });
    socket.on('room_closed', (event) => {
      if (activeSessionRef.current && event.session_id === activeSessionRef.current.id) {
        setNotice('The host closed this watch room.');
        setActiveSession(null);
      }
    });
    socket.connect();
    return () => {
      socket.disconnect();
      socketRef.current = null;
    };
  }, [socketUrl, token]);

  async function api(url, method, body) {
    const response = await fetch(url, { method, headers: { 'Content-Type': 'application/json' }, ...(body ? { body: JSON.stringify(body) } : {}) });
    const result = await response.json().catch(() => ({}));
    if (!response.ok) throw new Error(result.error || 'The request could not be completed.');
    return result;
  }

  async function invite(event) {
    event.preventDefault();
    setPending(true);
    setNotice('');
    try {
      const values = new FormData(event.currentTarget);
      const result = await api('/api/watch/sessions', 'POST', { movie_id: Number(values.get('movie_id')), receiver_id: Number(values.get('receiver_id')) });
      const movie = movies.find((item) => item.id === Number(values.get('movie_id')));
      const friend = friends.find((item) => item.id === Number(values.get('receiver_id')));
      setSessions((current) => [{ id: result.session_id, room_id: result.room_id, movie_id: movie.id, movie_title: movie.title, invited_name: friend.name, host_name: 'You', is_invited_user: false, status: 'pending' }, ...current]);
      setNotice('Invitation sent.');
      event.currentTarget.reset();
    } catch (error) {
      setNotice(error.message);
    } finally {
      setPending(false);
    }
  }

  async function respond(session, action) {
    setPending(true);
    setNotice('');
    try {
      const result = await api(`/api/watch/sessions/${session.id}`, 'PATCH', { action });
      setSessions((current) => current.map((item) => item.id === session.id ? { ...item, status: result.status } : item));
      if (action === 'accept') setActiveSession({ ...session, status: 'active' });
      if (action === 'reject') setNotice('Invitation declined.');
    } catch (error) {
      setNotice(error.message);
    } finally {
      setPending(false);
    }
  }

  async function joinRoom(session) {
    const socket = socketRef.current;
    if (!socket?.connected) return setNotice('Realtime service is not connected.');
    setNotice('');
    try {
      const previous = activeSessionRef.current;
      if (previous && previous.id !== session.id) await socket.timeout(5000).emitWithAck('leave_room', { session_id: previous.id });
      const result = await socket.timeout(5000).emitWithAck('join_room', { room_id: session.room_id });
      if (!result?.ok) throw new Error(result?.code || 'Could not join this room.');
      setActiveSession(session);
      const response = await fetch(`/api/watch/sessions/${session.id}/messages`, { cache: 'no-store' });
      const history = await response.json();
      if (response.ok) setMessages(history.messages || []);
      setNotice('Connected to the watch room.');
    } catch (error) {
      setNotice(error?.message || 'Could not join this room.');
    }
  }

  async function startMovie() {
    if (!activeSession || !socketRef.current?.connected) return;
    try {
      const result = await socketRef.current.timeout(5000).emitWithAck('start_movie', { session_id: activeSession.id, movie_id: activeSession.movie_id });
      if (!result?.ok) throw new Error(result?.code || 'Movie playback is unavailable.');
      videoRef.current.src = `/api/movie/${activeSession.movie_id}/play`;
      await videoRef.current.play();
    } catch (error) {
      setNotice(error?.message || 'This movie could not be played.');
    }
  }

  function syncPlayer() {
    const player = videoRef.current;
    if (!activeSession || !player || applyingRemote.current || !socketRef.current?.connected) return;
    const now = Date.now();
    if (now - lastSync.current < 1500) return;
    lastSync.current = now;
    socketRef.current.emit('sync_playback', { session_id: activeSession.id, room: activeSession.room_id, time: player.currentTime, playing: !player.paused }, () => {});
  }

  async function sendMessage(event) {
    event.preventDefault();
    if (!activeSession || !message.trim() || !socketRef.current?.connected) return;
    try {
      const result = await socketRef.current.timeout(5000).emitWithAck('send_message', { session_id: activeSession.id, message: message.trim() });
      if (!result?.ok) throw new Error(result?.code || 'Message could not be sent.');
      setMessage('');
    } catch (error) {
      setNotice(error?.message || 'Message could not be sent.');
    }
  }

  async function closeRoom() {
    if (!activeSession) return;
    setPending(true);
    try {
      const socket = socketRef.current;
      if (socket?.connected) await socket.timeout(5000).emitWithAck('close_room', { session_id: activeSession.id });
      await api(`/api/watch/sessions/${activeSession.id}`, 'PATCH', { action: 'close' });
      setSessions((current) => current.map((session) => session.id === activeSession.id ? { ...session, status: 'closed' } : session));
      setActiveSession(null);
    } catch (error) {
      setNotice(error?.message || 'Could not close this room.');
    } finally {
      setPending(false);
    }
  }

  async function leaveRoom() {
    if (!activeSession) return;
    if (!activeSession.is_invited_user) return closeRoom();
    setPending(true);
    try {
      const socket = socketRef.current;
      if (socket?.connected) await socket.timeout(5000).emitWithAck('leave_room', { session_id: activeSession.id });
      await api(`/api/watch/sessions/${activeSession.id}`, 'PATCH', { action: 'leave' });
      setSessions((current) => current.map((session) => session.id === activeSession.id ? { ...session, status: 'closed' } : session));
      setActiveSession(null);
    } catch (error) {
      setNotice(error?.message || 'Could not leave this room.');
    } finally {
      setPending(false);
    }
  }

  return (
    <div className="flex flex-col gap-8">
      <p className="rounded-md border border-border bg-card p-3" role="status">Realtime: {connection}{!socketUrl && ' — add the Render Socket.IO URL to the frontend runtime configuration.'}</p>
      <section className="flex flex-col gap-3" aria-labelledby="invite-heading">
        <h2 id="invite-heading" className="text-xl font-semibold">Invite a friend</h2>
        <form onSubmit={invite} className="flex flex-wrap items-end gap-3 rounded-lg border border-border bg-card p-4">
          <label className="flex min-w-52 flex-1 flex-col gap-2" htmlFor="watch-movie">Movie
            <select id="watch-movie" name="movie_id" required defaultValue=""><option value="" disabled>Choose a movie</option>{movies.map((movie) => <option key={movie.id} value={movie.id}>{movie.title}</option>)}</select>
          </label>
          <label className="flex min-w-52 flex-1 flex-col gap-2" htmlFor="watch-friend">Friend
            <select id="watch-friend" name="receiver_id" required defaultValue=""><option value="" disabled>Choose a friend</option>{friends.map((friend) => <option key={friend.id} value={friend.id}>{friend.name} (@{friend.username})</option>)}</select>
          </label>
          <button type="submit" disabled={pending || !movies.length || !friends.length}>Send invitation</button>
        </form>
      </section>
      <section className="flex flex-col gap-3" aria-labelledby="rooms-heading">
        <h2 id="rooms-heading" className="text-xl font-semibold">Rooms and invitations</h2>
        {sessions.length ? <ul className="flex list-none flex-col gap-3 p-0">{sessions.map((session) => <li key={session.id} className="flex flex-wrap items-center justify-between gap-4 rounded-lg border border-border bg-card p-4">
          <div><h3 className="m-0 font-semibold">{session.movie_title}</h3><p className="m-0 text-sm text-muted-foreground">{session.is_invited_user ? `Invited by ${session.host_name}` : `Invitation to ${session.invited_name}`} · {session.status}</p></div>
          {session.is_invited_user && session.status === 'pending' ? <div className="flex gap-2"><button type="button" disabled={pending} onClick={() => respond(session, 'accept')}>Accept</button><button type="button" className="border border-border bg-transparent text-foreground" disabled={pending} onClick={() => respond(session, 'reject')}>Decline</button></div> : (session.status === 'active' || (!session.is_invited_user && session.status === 'pending')) ? <button type="button" onClick={() => joinRoom(session)}>Join room</button> : null}
        </li>)}</ul> : <p className="text-muted-foreground">No rooms or invitations yet.</p>}
      </section>
      {activeSession && <section className="flex flex-col gap-4 rounded-lg border border-border bg-card p-5" aria-labelledby="active-room-heading">
        <header className="flex flex-wrap items-center justify-between gap-3"><div><h2 id="active-room-heading" className="m-0 text-xl font-semibold">{activeSession.movie_title}</h2><p className="m-0 text-sm text-muted-foreground">Room {activeSession.room_id} · {connection}</p></div><button type="button" className="border border-border bg-transparent text-foreground" disabled={pending} onClick={leaveRoom}>{activeSession.is_invited_user ? 'Leave room' : 'End room'}</button></header>
        <div className="flex flex-col gap-3"><video ref={videoRef} controls preload="none" className="w-full rounded-lg" onPlay={syncPlayer} onPause={syncPlayer} onSeeked={syncPlayer} onTimeUpdate={syncPlayer} aria-label={`Synchronized playback for ${activeSession.movie_title}`}>Your browser does not support video playback.</video><div className="flex gap-2"><button type="button" onClick={() => { videoRef.current.currentTime = Math.max(0, videoRef.current.currentTime - 10); syncPlayer(); }}>Back 10 seconds</button><button type="button" onClick={startMovie}>Start movie</button><button type="button" onClick={() => { videoRef.current.currentTime += 10; syncPlayer(); }}>Forward 10 seconds</button></div></div>
        <section className="flex flex-col gap-3" aria-labelledby="room-chat-heading"><h3 id="room-chat-heading" className="m-0 text-lg font-semibold">Private room chat</h3><ol className="flex max-h-64 list-none flex-col gap-2 overflow-auto rounded-md border border-border p-3" aria-live="polite">{messages.length ? messages.map((item) => <li key={item.id || `${item.sender_id}-${item.timestamp}-${item.message}`}><strong>{item.sender || 'SpotNet user'}:</strong> {item.message}</li>) : <li className="text-muted-foreground">No messages yet.</li>}</ol><form onSubmit={sendMessage} className="flex gap-2"><label className="sr-only" htmlFor="room-message">Write a chat message</label><input id="room-message" value={message} onChange={(event) => setMessage(event.target.value)} maxLength={2000} className="min-w-0 flex-1" placeholder="Write a message" /><button type="submit" disabled={!message.trim() || connection !== 'connected'}>Send</button></form></section>
      </section>}
      {notice && <p className="rounded-md border border-border bg-card p-3" role="status">{notice}</p>}
    </div>
  );
}
