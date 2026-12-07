'use client';

import { io } from 'socket.io-client';
import { useCallback, useEffect, useRef, useState } from 'react';

export function LiveMovieClient({ initialMovie, token, socketUrl, isAdmin }) {
  const [movie, setMovie] = useState(initialMovie);
  const [connection, setConnection] = useState('disconnected');
  const [playing, setPlaying] = useState(false);
  const [notice, setNotice] = useState('');
  const [pending, setPending] = useState(false);
  const socketRef = useRef(null);
  const videoRef = useRef(null);
  const applyingRemote = useRef(false);
  const queuedState = useRef(null);

  const startPlayback = useCallback(async (player) => {
    try {
      await player.play();
    } catch {
      if (isAdmin) {
        setNotice('Live playback could not start.');
        return;
      }

      player.muted = true;
      try {
        await player.play();
      } catch {
        setNotice('Live playback is blocked by this browser.');
      }
    }
  }, [isAdmin]);

  useEffect(() => {
    if (!socketUrl || !token) return undefined;
    const socket = io(socketUrl, { autoConnect: false, auth: { token }, reconnection: true, reconnectionAttempts: 10, timeout: 10000 });
    socketRef.current = socket;
    let refreshing = false;

    function applyState(state) {
      if (!state || !Number.isSafeInteger(state.movie_id)) return;
      setMovie({ id: state.movie_id, title: state.title || 'Live movie' });
      setPlaying(Boolean(state.playing));
      const player = videoRef.current;
      if (!player || player.readyState < 1) {
        queuedState.current = state;
        if (state.playing && player) startPlayback(player);
        return;
      }
      const age = state.playing && state.updated_at ? Math.max(0, (Date.now() - new Date(state.updated_at).getTime()) / 1000) : 0;
      applyingRemote.current = true;
      const target = Math.min(604800, Math.max(0, Number(state.time) + age));
      if (Math.abs(player.currentTime - target) > 1.5) player.currentTime = target;
      if (state.playing && player.paused) startPlayback(player);
      if (!state.playing && !player.paused) player.pause();
      window.setTimeout(() => { applyingRemote.current = false; }, 250);
    }

    socket.on('connect', () => {
      setConnection('connected');
      socket.timeout(5000).emit('join_live_movie', {}, (error, result) => {
        if (error || !result?.ok) setNotice('Live stream membership could not be verified.');
      });
    });
    socket.on('disconnect', () => setConnection('disconnected'));
    socket.on('connect_error', async () => {
      setConnection('reconnecting');
      if (refreshing) return;
      refreshing = true;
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
        refreshing = false;
      }
    });
    socket.on('live_state', applyState);
    socket.on('live_playback_update', applyState);
    socket.on('room_closed', () => setNotice('The live stream has ended.'));
    socket.connect();
    return () => {
      socket.emit('leave_live_movie', {}, () => {});
      socket.disconnect();
      socketRef.current = null;
    };
  }, [socketUrl, token, startPlayback]);

  async function control(action, time) {
    if (!isAdmin || !socketRef.current?.connected) return;
    setPending(true);
    setNotice('');
    try {
      const result = await socketRef.current.timeout(5000).emitWithAck('live_control', { action, ...(time === undefined ? {} : { time }) });
      if (!result?.ok) throw new Error(result?.code || 'Live control is unavailable.');
    } catch (error) {
      setNotice(error?.message || 'Live control is unavailable.');
    } finally {
      setPending(false);
    }
  }

  function applyQueuedState() {
    const state = queuedState.current;
    queuedState.current = null;
    if (!state || !videoRef.current) return;
    const player = videoRef.current;
    applyingRemote.current = true;
    const age = state.playing && state.updated_at ? Math.max(0, (Date.now() - new Date(state.updated_at).getTime()) / 1000) : 0;
    player.currentTime = Math.min(604800, Math.max(0, Number(state.time) + age));
    if (state.playing) startPlayback(player);
    window.setTimeout(() => { applyingRemote.current = false; }, 250);
  }

  return (
    <div className="flex flex-col gap-5">
      {isAdmin && <p className="rounded-md border border-border bg-card p-3" role="status">Live control connection: {connection}{!socketUrl && ' — configure the Render backend URL to enable synchronization.'}</p>}
      {movie ? <section className="flex flex-col gap-4 rounded-lg border border-border bg-card p-5" aria-labelledby="live-title">{isAdmin && <header><p className="m-0 text-sm uppercase tracking-widest text-muted-foreground">Now streaming</p><h2 id="live-title" className="m-0 text-2xl font-semibold">{movie.title}</h2></header>}<video ref={videoRef} src={`/api/movie/${movie.id}/play`} controls={isAdmin} playsInline preload="none" className="w-full rounded-lg" onLoadedMetadata={applyQueuedState} onPlay={() => { if (!applyingRemote.current && isAdmin) control('play'); }} onPause={() => { if (!applyingRemote.current && isAdmin) control('pause'); }} onSeeked={() => { if (!applyingRemote.current && isAdmin && videoRef.current) control('seek', videoRef.current.currentTime); }} aria-label={`Live stream: ${movie.title}`}>Your browser does not support video playback.</video>{isAdmin && <div className="flex flex-wrap gap-2"><button type="button" disabled={pending} onClick={() => control('backward')}>Back 10 seconds</button><button type="button" disabled={pending} onClick={() => control(playing ? 'pause' : 'play')}>{playing ? 'Pause live movie' : 'Start live movie'}</button><button type="button" disabled={pending} onClick={() => control('forward')}>Forward 10 seconds</button></div>}</section> : <p className="rounded-lg border border-border bg-card p-5">No live movie is currently configured.</p>}
      {notice && (isAdmin || !movie) && <p className="rounded-md border border-border bg-card p-3" role="status">{notice}</p>}
      {isAdmin && <p className="text-sm leading-relaxed text-muted-foreground">Live playback is available to all signed-in users. If the movie file is missing from private storage, the player reports an unavailable media response.</p>}
    </div>
  );
}
