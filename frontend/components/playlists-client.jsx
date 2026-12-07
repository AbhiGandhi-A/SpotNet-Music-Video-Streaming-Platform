'use client';

import Link from 'next/link';
import { useState } from 'react';

export function PlaylistsClient({ initialPlaylists }) {
  const [playlists, setPlaylists] = useState(initialPlaylists);
  const [newName, setNewName] = useState('');
  const [message, setMessage] = useState('');
  const [pending, setPending] = useState(false);

  async function request(url, method, body) {
    const response = await fetch(url, {
      method,
      headers: { 'Content-Type': 'application/json' },
      ...(body ? { body: JSON.stringify(body) } : {}),
    });
    const result = await response.json().catch(() => ({}));
    if (!response.ok) throw new Error(result.error || 'The request could not be completed.');
    return result;
  }

  async function createPlaylist(event) {
    event.preventDefault();
    setPending(true);
    setMessage('');
    try {
      const result = await request('/api/playlists', 'POST', { name: newName });
      setPlaylists((current) => [result.playlist, ...current]);
      setNewName('');
    } catch (error) {
      setMessage(error.message);
    } finally {
      setPending(false);
    }
  }

  async function renamePlaylist(event, playlistId) {
    event.preventDefault();
    const name = new FormData(event.currentTarget).get('name');
    setPending(true);
    setMessage('');
    try {
      const result = await request(`/api/playlists/${playlistId}`, 'PATCH', { name });
      setPlaylists((current) => current.map((playlist) => playlist.id === playlistId ? { ...playlist, name: result.playlist.name } : playlist));
    } catch (error) {
      setMessage(error.message);
    } finally {
      setPending(false);
    }
  }

  async function deletePlaylist(playlistId) {
    setPending(true);
    setMessage('');
    try {
      await request(`/api/playlists/${playlistId}`, 'DELETE');
      setPlaylists((current) => current.filter((playlist) => playlist.id !== playlistId));
    } catch (error) {
      setMessage(error.message);
    } finally {
      setPending(false);
    }
  }

  async function addItem(event, playlistId) {
    event.preventDefault();
    const values = new FormData(event.currentTarget);
    const itemType = values.get('item_type');
    const itemId = Number(values.get('item_id'));
    setPending(true);
    setMessage('');
    try {
      const result = await request(`/api/playlists/${playlistId}/items`, 'POST', { item_type: itemType, item_id: itemId });
      setPlaylists((current) => current.map((playlist) => playlist.id === playlistId ? { ...playlist, items: [...playlist.items, result.item] } : playlist));
      event.currentTarget.reset();
    } catch (error) {
      setMessage(error.message);
    } finally {
      setPending(false);
    }
  }

  async function removeItem(playlistId, item) {
    setPending(true);
    setMessage('');
    try {
      await request(`/api/playlists/${playlistId}/items`, 'DELETE', { item_type: item.type, item_id: item.itemId });
      setPlaylists((current) => current.map((playlist) => playlist.id === playlistId ? { ...playlist, items: playlist.items.filter((entry) => !(entry.type === item.type && entry.itemId === item.itemId)) } : playlist));
    } catch (error) {
      setMessage(error.message);
    } finally {
      setPending(false);
    }
  }

  return (
    <div className="flex flex-col gap-6">
      <form onSubmit={createPlaylist} className="flex flex-wrap items-end gap-3 rounded-lg border border-border bg-card p-4">
        <label className="flex min-w-52 flex-1 flex-col gap-2" htmlFor="playlist-name">New playlist
          <input id="playlist-name" name="name" maxLength={100} value={newName} onChange={(event) => setNewName(event.target.value)} required />
        </label>
        <button type="submit" disabled={pending}>{pending ? 'Saving…' : 'Create playlist'}</button>
      </form>
      {message && <p className="rounded-md border border-border bg-card p-3" role="status">{message}</p>}
      {playlists.length === 0 ? <p className="rounded-lg border border-border bg-card p-5 text-muted-foreground">No playlists yet. Create one to collect movies and songs.</p> : (
        <ul className="flex list-none flex-col gap-4 p-0">
          {playlists.map((playlist) => (
            <li key={playlist.id} className="flex flex-col gap-4 rounded-lg border border-border bg-card p-5">
              <header className="flex flex-wrap items-start justify-between gap-3">
                <div><h2 className="m-0 text-xl font-semibold">{playlist.name}</h2><p className="m-0 text-sm text-muted-foreground">{playlist.items.length} items</p></div>
                <button type="button" className="border border-border bg-transparent text-foreground" disabled={pending} onClick={() => deletePlaylist(playlist.id)}>Delete</button>
              </header>
              <form onSubmit={(event) => renamePlaylist(event, playlist.id)} className="flex flex-wrap items-end gap-3">
                <label className="flex min-w-52 flex-1 flex-col gap-2" htmlFor={`rename-${playlist.id}`}>Rename playlist
                  <input id={`rename-${playlist.id}`} name="name" maxLength={100} defaultValue={playlist.name} required />
                </label>
                <button type="submit" className="border border-border bg-transparent text-foreground" disabled={pending}>Save name</button>
              </form>
              <form onSubmit={(event) => addItem(event, playlist.id)} className="flex flex-wrap items-end gap-3">
                <label className="flex flex-col gap-2" htmlFor={`type-${playlist.id}`}>Media type
                  <select id={`type-${playlist.id}`} name="item_type"><option value="movie">Movie</option><option value="song">Song</option></select>
                </label>
                <label className="flex flex-col gap-2" htmlFor={`item-${playlist.id}`}>Media ID
                  <input id={`item-${playlist.id}`} name="item_id" type="number" min="1" step="1" required />
                </label>
                <button type="submit" disabled={pending}>Add item</button>
              </form>
              {playlist.items.length === 0 ? <p className="m-0 text-sm text-muted-foreground">This playlist is empty.</p> : (
                <ul className="flex list-none flex-col gap-2 p-0">
                  {playlist.items.map((item) => <li className="flex flex-wrap items-center justify-between gap-3 rounded-md border border-border p-3" key={`${item.type}-${item.itemId}`}>
                    <Link href={item.type === 'movie' ? `/movie/${item.itemId}` : `/song/${item.itemId}`} className="underline underline-offset-4">{item.title}</Link>
                    <button type="button" className="border border-border bg-transparent text-foreground" disabled={pending} onClick={() => removeItem(playlist.id, item)}>Remove</button>
                  </li>)}
                </ul>
              )}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
