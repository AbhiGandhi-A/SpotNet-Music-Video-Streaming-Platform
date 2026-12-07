'use client';

import { useState } from 'react';

export function FriendsClient({ friends, requests, results, query }) {
  const [state, setState] = useState({ friends, requests, results });
  const [message, setMessage] = useState('');
  const [pending, setPending] = useState(false);

  async function act(action, values) {
    setPending(true);
    setMessage('');
    try {
      const response = await fetch('/api/friends', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ action, ...values }) });
      const result = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(result.error || 'The request could not be completed.');
      if (action === 'accept') {
        const accepted = state.requests.find((request) => request.id === values.request_id);
        setState((current) => ({ ...current, requests: current.requests.filter((request) => request.id !== values.request_id), friends: accepted ? [...current.friends, accepted.sender] : current.friends }));
      }
      if (action === 'reject') setState((current) => ({ ...current, requests: current.requests.filter((request) => request.id !== values.request_id) }));
      if (action === 'remove') setState((current) => ({ ...current, friends: current.friends.filter((friend) => friend.id !== values.user_id) }));
      if (action === 'request') setState((current) => ({ ...current, results: current.results.filter((user) => user.id !== values.user_id) }));
      setMessage(action === 'request' ? 'Friend request sent.' : action === 'accept' ? 'Friend request accepted.' : action === 'reject' ? 'Friend request declined.' : 'Friend removed.');
    } catch (error) {
      setMessage(error.message);
    } finally {
      setPending(false);
    }
  }

  return (
    <div className="flex flex-col gap-8">
      <section className="flex flex-col gap-3" aria-labelledby="find-friends-heading">
        <h2 id="find-friends-heading" className="text-xl font-semibold">Find people</h2>
        <form action="/friends" className="flex flex-wrap gap-3">
          <label className="sr-only" htmlFor="friend-search">Search by name or username</label>
          <input id="friend-search" name="q" defaultValue={query} maxLength={100} placeholder="Name or username" className="min-w-0 flex-1" />
          <button type="submit">Search</button>
        </form>
        {query && (state.results.length ? <ul className="flex list-none flex-col gap-2 p-0">{state.results.map((user) => <li key={user.id} className="flex flex-wrap items-center justify-between gap-3 rounded-md border border-border bg-card p-4"><span>{user.name} <span className="text-muted-foreground">@{user.username}</span></span><button type="button" disabled={pending} onClick={() => act('request', { user_id: user.id })}>Add friend</button></li>)}</ul> : <p className="text-muted-foreground">No new people found.</p>)}
      </section>
      <section className="flex flex-col gap-3" aria-labelledby="requests-heading">
        <h2 id="requests-heading" className="text-xl font-semibold">Friend requests</h2>
        {state.requests.length ? <ul className="flex list-none flex-col gap-2 p-0">{state.requests.map((request) => <li key={request.id} className="flex flex-wrap items-center justify-between gap-3 rounded-md border border-border bg-card p-4"><span>{request.sender.name} <span className="text-muted-foreground">@{request.sender.username}</span></span><div className="flex gap-2"><button disabled={pending} onClick={() => act('accept', { request_id: request.id })}>Accept</button><button className="border border-border bg-transparent text-foreground" disabled={pending} onClick={() => act('reject', { request_id: request.id })}>Decline</button></div></li>)}</ul> : <p className="text-muted-foreground">No incoming requests.</p>}
      </section>
      <section className="flex flex-col gap-3" aria-labelledby="friends-heading">
        <h2 id="friends-heading" className="text-xl font-semibold">Friends</h2>
        {state.friends.length ? <ul className="flex list-none flex-col gap-2 p-0">{state.friends.map((friend) => <li key={friend.id} className="flex flex-wrap items-center justify-between gap-3 rounded-md border border-border bg-card p-4"><span>{friend.name} <span className="text-muted-foreground">@{friend.username}</span></span><button className="border border-border bg-transparent text-foreground" disabled={pending} onClick={() => act('remove', { user_id: friend.id })}>Remove</button></li>)}</ul> : <p className="text-muted-foreground">Your friend list is empty.</p>}
      </section>
      {message && <p className="rounded-md border border-border bg-card p-3" role="status">{message}</p>}
    </div>
  );
}
