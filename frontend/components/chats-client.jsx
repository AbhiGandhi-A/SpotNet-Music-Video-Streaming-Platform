'use client';

import { io } from 'socket.io-client';
import { useEffect, useRef, useState } from 'react';

export function ChatsClient({ initialFriends, token, socketUrl }) {
  const [friends, setFriends] = useState(initialFriends);
  const [activeRoom, setActiveRoom] = useState(null);
  const [messages, setMessages] = useState([]);
  const [draft, setDraft] = useState('');
  const [connection, setConnection] = useState('disconnected');
  const [notice, setNotice] = useState('');
  const [pending, setPending] = useState(false);
  const socketRef = useRef(null);
  const activeRoomRef = useRef(null);
  activeRoomRef.current = activeRoom;

  useEffect(() => {
    if (!socketUrl || !token) return undefined;
    const socket = io(socketUrl, { autoConnect: false, auth: { token }, reconnection: true, reconnectionAttempts: 10, timeout: 10000 });
    socketRef.current = socket;
    let refreshing = false;
    socket.on('connect', () => {
      setConnection('connected');
      const room = activeRoomRef.current;
      if (room) socket.emit('join_chat_room', { room_id: room.id }, (result) => { if (!result?.ok) setNotice('Chat membership could not be verified.'); });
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
    socket.on('chat_message', (item) => {
      if (activeRoomRef.current && item.room_id === activeRoomRef.current.id) setMessages((current) => [...current, item]);
    });
    socket.connect();
    return () => {
      if (activeRoomRef.current) socket.emit('leave_chat_room', { room_id: activeRoomRef.current.id }, () => {});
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

  async function openChat(friend) {
    setPending(true);
    setNotice('');
    try {
      const roomResult = await api('/api/chats', 'POST', { friend_id: friend.id });
      const room = roomResult.room;
      const socket = socketRef.current;
      if (!socket?.connected) throw new Error('Realtime chat is not connected yet.');
      const previous = activeRoomRef.current;
      if (previous && previous.id !== room.id) await socket.timeout(5000).emitWithAck('leave_chat_room', { room_id: previous.id });
      const joined = await socket.timeout(5000).emitWithAck('join_chat_room', { room_id: room.id });
      if (!joined?.ok) throw new Error(joined?.code || 'Could not join this chat.');
      const response = await fetch(`/api/chats/${room.id}/messages`, { cache: 'no-store' });
      const history = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(history.error || 'Chat history is unavailable.');
      setActiveRoom(room);
      setMessages(history.messages || []);
      setFriends((current) => current.map((item) => item.id === friend.id ? { ...item, room_id: room.id } : item));
    } catch (error) {
      setNotice(error.message || 'Private chat could not be opened.');
    } finally {
      setPending(false);
    }
  }

  async function sendMessage(event) {
    event.preventDefault();
    const text = draft.trim();
    if (!activeRoom || !text || !socketRef.current?.connected) return;
    try {
      const result = await socketRef.current.timeout(5000).emitWithAck('send_chat_message', { room_id: activeRoom.id, message: text });
      if (!result?.ok) throw new Error(result?.code || 'Message was not sent.');
      setDraft('');
    } catch (error) {
      setNotice(error?.message || 'Message was not sent.');
    }
  }

  return (
    <div className="grid gap-5 md:grid-cols-[minmax(220px,0.7fr)_minmax(0,1.3fr)]">
      <aside className="flex flex-col gap-3 rounded-lg border border-border bg-card p-4" aria-label="Friends and conversations">
        <h2 className="m-0 text-lg font-semibold">Friends</h2>
        {friends.length ? friends.map((friend) => <button key={friend.id} type="button" className="flex flex-col items-start border border-border bg-transparent text-left text-foreground" disabled={pending || connection !== 'connected'} onClick={() => openChat(friend)}><span>{friend.name}</span><span className="text-sm text-muted-foreground">@{friend.username}</span></button>) : <p className="text-sm text-muted-foreground">Add friends to start a private chat.</p>}
      </aside>
      <section className="flex min-h-96 flex-col gap-4 rounded-lg border border-border bg-card p-4" aria-labelledby="chat-heading">
        <header className="flex items-center justify-between gap-3"><div><h2 id="chat-heading" className="m-0 text-xl font-semibold">{activeRoom?.friend?.name || 'Private chat'}</h2><p className="m-0 text-sm text-muted-foreground">Realtime: {connection}</p></div></header>
        {activeRoom ? <>
          <ol className="flex min-h-64 flex-1 list-none flex-col gap-3 overflow-auto rounded-md border border-border p-4" aria-live="polite">{messages.length ? messages.map((item) => <li key={item.id || `${item.sender_id}-${item.timestamp}-${item.message}`}><strong>{item.sender || 'SpotNet user'}:</strong> {item.message}</li>) : <li className="text-muted-foreground">No messages yet.</li>}</ol>
          <form onSubmit={sendMessage} className="flex gap-2"><label className="sr-only" htmlFor="direct-message">Message</label><input id="direct-message" className="min-w-0 flex-1" value={draft} onChange={(event) => setDraft(event.target.value)} maxLength={2000} placeholder="Write a message" /><button type="submit" disabled={!draft.trim() || connection !== 'connected'}>Send</button></form>
        </> : <p className="m-0 text-muted-foreground">Choose a friend to open a private room. Only the two friends can join.</p>}
        {notice && <p className="m-0 rounded-md border border-border p-3" role="status">{notice}</p>}
      </section>
    </div>
  );
}
