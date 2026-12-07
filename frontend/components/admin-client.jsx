'use client';

import { upload } from '@vercel/blob/client';
import { useEffect, useState } from 'react';

const sections = ['Overview', 'Users', 'Movies', 'Songs', 'Subscriptions', 'Categories & Regions', 'Carousel', 'Live movie'];
const labels = { users: 'Users', movies: 'Movies', songs: 'Songs', subscriptions: 'Subscription plans', categories: 'Categories', regions: 'Regions', carousel_images: 'Carousel images', user_subscriptions: 'Active and past subscriptions', movie_sessions: 'Watch sessions', messages: 'Chat messages', notifications: 'Notifications' };

function formatBytes(bytes) {
  if (bytes === 0) return '0 B';
  const units = ['B', 'KiB', 'MiB', 'GiB'];
  const unitIndex = Math.min(Math.floor(Math.log(bytes) / Math.log(1024)), units.length - 1);
  return `${(bytes / 1024 ** unitIndex).toFixed(unitIndex === 0 ? 0 : 1)} ${units[unitIndex]}`;
}

function formatDuration(seconds) {
  const duration = Math.max(0, Math.ceil(seconds));
  if (duration < 60) return `${duration}s`;
  return `${Math.floor(duration / 60)}m ${duration % 60}s`;
}

export function AdminClient({ initialData }) {
  const [data, setData] = useState(initialData);
  const [section, setSection] = useState('Overview');
  const [message, setMessage] = useState('');
  const [pending, setPending] = useState(false);
  const [uploadProgress, setUploadProgress] = useState(null);
  const [clock, setClock] = useState(Date.now());
  const uploadInProgress = uploadProgress !== null;

  useEffect(() => {
    if (!uploadInProgress) return undefined;
    const timer = window.setInterval(() => setClock(Date.now()), 1000);
    return () => window.clearInterval(timer);
  }, [uploadInProgress]);

  async function refresh() {
    const response = await fetch('/api/admin', { cache: 'no-store' });
    const result = await response.json().catch(() => ({}));
    if (!response.ok) throw new Error(result.error || 'Could not refresh admin data.');
    setData(result);
  }

  async function mutate(url, method, body) {
    setPending(true);
    setMessage('');
    try {
      const response = await fetch(url, { method, ...(body instanceof FormData ? { body } : { headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) }) });
      const result = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(result.error || 'The operation could not be completed.');
      await refresh();
      setMessage('Changes saved.');
      return true;
    } catch (error) {
      setMessage(error.message);
      return false;
    } finally {
      setPending(false);
    }
  }

  async function registerUploadedFile(pathname) {
    const response = await fetch('/api/admin/media-upload', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ type: 'spotnet.finalize-upload', pathname }),
    });
    const result = await response.json().catch(() => ({}));
    if (!response.ok) throw new Error(result.error || 'Could not save uploaded media to the catalog.');
  }

  async function retryPendingUpload(pathname) {
    setPending(true);
    setMessage('');
    try {
      await registerUploadedFile(pathname);
      await refresh();
      setMessage('Uploaded media saved to the catalog.');
    } catch (error) {
      setMessage(error.message || 'Could not save uploaded media to the catalog.');
    } finally {
      setPending(false);
    }
  }

  async function submit(event, action, additions = {}) {
    event.preventDefault();
    const values = Object.fromEntries(new FormData(event.currentTarget));
    await mutate('/api/admin', 'POST', { action, ...values, ...additions });
  }

  async function uploadMedia(event, kind) {
    event.preventDefault();
    const form = event.currentTarget;
    const values = Object.fromEntries(new FormData(form));
    const file = values.file;
    delete values.file;
    const extension = { 'video/mp4': 'mp4', 'video/webm': 'webm', 'audio/mpeg': 'mp3', 'audio/mp4': 'm4a', 'audio/wav': 'wav', 'audio/x-wav': 'wav' }[file?.type];
    if (!file || !extension) {
      setMessage('Choose a supported video or audio file.');
      return;
    }
    setPending(true);
    setMessage('');
    setUploadProgress({ loaded: 0, total: file.size, percentage: 0, startedAt: null });
    try {
      const directory = kind === 'movie' ? 'movies' : 'songs';
      const blob = await upload(`spotnet/${directory}/${crypto.randomUUID()}.${extension}`, file, {
        access: 'private',
        contentType: file.type === 'audio/x-wav' ? 'audio/wav' : file.type,
        multipart: true,
        handleUploadUrl: '/api/admin/media-upload',
        clientPayload: JSON.stringify({ kind, ...values, contentType: file.type === 'audio/x-wav' ? 'audio/wav' : file.type }),
        onUploadProgress: ({ loaded, total, percentage }) => setUploadProgress((current) => ({
          loaded,
          total,
          percentage,
          startedAt: current?.startedAt || Date.now(),
        })),
      });
      await registerUploadedFile(blob.pathname);
      form.reset();
      await refresh();
      setMessage('Media uploaded and catalog record saved.');
    } catch (error) {
      setMessage(error.message || 'Media upload failed.');
    } finally {
      setPending(false);
      setUploadProgress(null);
    }
  }

  function confirmDelete(label, body) {
    if (window.confirm(`Delete ${label}? This operation cannot be undone.`)) mutate('/api/admin', 'POST', body);
  }

  const recordForm = (record, type) => (
    <form key={`${type}-${record.id}`} onSubmit={(event) => submit(event, 'update-media', { id: record.id, type })} className="flex flex-wrap items-end gap-3 rounded-md border border-border p-3">
      <div className="min-w-0 flex-1"><strong>{record.title || record.song_name}</strong><p className="m-0 text-sm text-muted-foreground">ID {record.id} · {record.file_path ? 'Media path set' : 'No media file'}</p></div>
      <label className="flex min-w-36 flex-col gap-2">Title<input name="title" defaultValue={record.title || record.song_name || ''} maxLength={200} required /></label>
      <label className="flex min-w-32 flex-col gap-2">Category<input name="category" defaultValue={record.category || ''} maxLength={200} /></label>
      <label className="flex min-w-32 flex-col gap-2">Language<input name="language" defaultValue={record.language || ''} maxLength={200} /></label>
      {type === 'movie' && <label className="flex w-24 flex-col gap-2">Region ID<input name="region_id" type="number" min="1" defaultValue={record.region_id || ''} /></label>}
      <button type="submit" disabled={pending}>Save</button>
      <button type="button" className="border border-border bg-transparent text-foreground" disabled={pending} onClick={() => confirmDelete(record.title || record.song_name, { action: 'delete-media', id: record.id, type })}>Delete</button>
    </form>
  );

  return (
    <div className="flex flex-col gap-6">
      <nav className="flex flex-wrap gap-2" aria-label="Admin sections">{sections.map((item) => <button type="button" key={item} className={section === item ? '' : 'border border-border bg-transparent text-foreground'} aria-current={section === item ? 'page' : undefined} onClick={() => setSection(item)}>{item}</button>)}</nav>
      {message && <p className="rounded-md border border-border bg-card p-3" role="status">{message}</p>}
      {uploadProgress && <section className="flex flex-col gap-2 rounded-lg border border-border bg-card p-4" role="status" aria-live="polite" aria-label="Upload progress">
        <p className="m-0 font-medium">{uploadProgress.startedAt ? `Uploading: ${Math.round(uploadProgress.percentage)}% (${formatBytes(uploadProgress.loaded)} of ${formatBytes(uploadProgress.total)})` : 'Preparing secure upload…'}</p>
        <progress className="h-3 w-full accent-primary" max="100" value={uploadProgress.percentage} aria-label={`${Math.round(uploadProgress.percentage)}% uploaded`} />
        <p className="m-0 text-sm text-muted-foreground">
          {uploadProgress.startedAt
            ? `Elapsed ${formatDuration((clock - uploadProgress.startedAt) / 1000)} · ${uploadProgress.loaded > 0 && uploadProgress.percentage < 100
              ? `About ${formatDuration(((clock - uploadProgress.startedAt) * (uploadProgress.total - uploadProgress.loaded)) / uploadProgress.loaded / 1000)} remaining`
              : uploadProgress.percentage >= 100 ? 'Finishing upload…' : 'Estimating time remaining…'}`
            : 'Waiting for upload to start…'}
        </p>
      </section>}
      {section === 'Overview' && <section className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4" aria-label="Platform statistics">{Object.entries(data.stats).map(([key, count]) => <article key={key} className="flex flex-col gap-2 rounded-lg border border-border bg-card p-4"><h2 className="m-0 text-sm font-medium text-muted-foreground">{labels[key] || key}</h2><p className="m-0 text-2xl font-semibold">{count}</p></article>)}</section>}
      {section === 'Users' && <section className="flex flex-col gap-3"><h2 className="text-xl font-semibold">Manage users</h2>{data.records.users.map((user) => <form key={user.id} onSubmit={(event) => submit(event, 'update-user', { id: user.id })} className="flex flex-wrap items-end gap-3 rounded-md border border-border bg-card p-4"><p className="m-0 w-full text-sm text-muted-foreground">Account #{user.id}</p><label className="flex min-w-36 flex-1 flex-col gap-2">Name<input name="name" defaultValue={user.name || ''} maxLength={100} required /></label><label className="flex min-w-36 flex-1 flex-col gap-2">Username<input name="username" defaultValue={user.username || ''} maxLength={40} required /></label><label className="flex min-w-36 flex-1 flex-col gap-2">Email<input name="email" type="email" defaultValue={user.email || ''} required /></label><label className="flex flex-col gap-2">Role<select name="role" defaultValue={user.is_admin || user.role === 'admin' ? 'admin' : 'user'}><option value="user">User</option><option value="admin">Admin</option></select></label><button type="submit" disabled={pending}>Save user</button><button type="button" className="border border-border bg-transparent text-foreground" disabled={pending} onClick={() => confirmDelete(user.username, { action: 'delete-user', id: user.id })}>Delete user</button></form>)}</section>}
      {section === 'Movies' && <section className="flex flex-col gap-3">
        <h2 className="text-xl font-semibold">Manage movies</h2>
        {data.pendingUploads?.some((item) => item.kind === 'movie') && <section className="flex flex-col gap-3 rounded-lg border border-border bg-card p-4">
          <h3 className="m-0 text-lg font-semibold">Uploads awaiting catalog save</h3>
          {data.pendingUploads.filter((item) => item.kind === 'movie').map((item) => <div key={item.id} className="flex flex-wrap items-center justify-between gap-3">
            <span>{item.title || 'Untitled movie'} · {new Date(item.created_at).toLocaleString()}</span>
            <button type="button" disabled={pending} onClick={() => retryPendingUpload(item.pathname)}>Retry catalog save</button>
          </div>)}
        </section>}
        <form onSubmit={(event) => uploadMedia(event, 'movie')} className="flex flex-col gap-3 rounded-lg border border-border bg-card p-4">
          <h3 className="m-0 text-lg font-semibold">Upload movie</h3>
          <div className="grid gap-3 sm:grid-cols-2">
            <label className="flex flex-col gap-2">Title<input name="title" maxLength={200} required /></label>
            <label className="flex flex-col gap-2">Category<input name="category" maxLength={100} required /></label>
            <label className="flex flex-col gap-2">Language<input name="language" maxLength={80} required /></label>
            <label className="flex flex-col gap-2">Region (optional)
              <select name="region_id" defaultValue="">
                <option value="">No region</option>
                {data.records.regions.map((region) => <option key={region.id} value={region.id}>{region.name}</option>)}
              </select>
            </label>
            <label className="flex flex-col gap-2">Release date<input name="release_date" type="date" /></label>
            <label className="flex flex-col gap-2">Video file<input name="file" type="file" accept="video/mp4,video/webm" required /></label>
          </div>
          {data.records.regions.length === 0 && <p className="m-0 text-sm text-muted-foreground">No regions yet. You can upload without one or <button type="button" className="border-0 bg-transparent p-0 text-primary underline" onClick={() => setSection('Categories & Regions')}>add a region</button>.</p>}
          <label className="flex flex-col gap-2">Description<textarea name="description" maxLength={4000} rows={3} /></label>
          <p className="m-0 text-sm text-muted-foreground">Private Blob upload · MP4 or WebM · up to 10 GiB</p>
          <button type="submit" disabled={pending}>{pending ? 'Uploading…' : 'Upload movie'}</button>
        </form>
        {data.records.movies.map((movie) => recordForm(movie, 'movie'))}
      </section>}
      {section === 'Songs' && <section className="flex flex-col gap-3"><h2 className="text-xl font-semibold">Manage songs</h2>{data.pendingUploads?.some((item) => item.kind === 'song') && <section className="flex flex-col gap-3 rounded-lg border border-border bg-card p-4"><h3 className="m-0 text-lg font-semibold">Uploads awaiting catalog save</h3>{data.pendingUploads.filter((item) => item.kind === 'song').map((item) => <div key={item.id} className="flex flex-wrap items-center justify-between gap-3"><span>{item.title || 'Untitled song'} · {new Date(item.created_at).toLocaleString()}</span><button type="button" disabled={pending} onClick={() => retryPendingUpload(item.pathname)}>Retry catalog save</button></div>)}</section>}<form onSubmit={(event) => uploadMedia(event, 'song')} className="flex flex-col gap-3 rounded-lg border border-border bg-card p-4"><h3 className="m-0 text-lg font-semibold">Upload song</h3><div className="grid gap-3 sm:grid-cols-2"><label className="flex flex-col gap-2">Title<input name="title" maxLength={200} required /></label><label className="flex flex-col gap-2">Song name<input name="song_name" maxLength={200} /></label><label className="flex flex-col gap-2">Category<input name="category" maxLength={100} required /></label><label className="flex flex-col gap-2">Language<input name="language" maxLength={80} required /></label><label className="flex flex-col gap-2">Associated movie<select name="movie_id" defaultValue=""><option value="">No movie</option>{data.records.movies.map((movie) => <option key={movie.id} value={movie.id}>{movie.title}</option>)}</select></label><label className="flex flex-col gap-2">Release date<input name="release_date" type="date" /></label><label className="flex flex-col gap-2">Audio file<input name="file" type="file" accept="audio/mpeg,audio/mp4,audio/wav,audio/x-wav" required /></label></div><p className="m-0 text-sm text-muted-foreground">Private Blob upload · MP3, M4A, or WAV · up to 1 GiB</p><button type="submit" disabled={pending}>{pending ? 'Uploading…' : 'Upload song'}</button></form>{data.records.songs.map((song) => recordForm(song, 'song'))}</section>}
      {section === 'Subscriptions' && <section className="flex flex-col gap-4"><h2 className="text-xl font-semibold">Subscription plans</h2><form onSubmit={(event) => submit(event, 'create-subscription')} className="flex flex-wrap items-end gap-3 rounded-lg border border-border bg-card p-4"><label className="flex min-w-40 flex-1 flex-col gap-2">Plan name<input name="name" maxLength={100} required /></label><label className="flex min-w-40 flex-1 flex-col gap-2">Description<input name="description" maxLength={1000} /></label><label className="flex w-28 flex-col gap-2">Price<input name="price" type="number" min="0" step="0.01" required /></label><label className="flex w-32 flex-col gap-2">Days<input name="duration_days" type="number" min="1" max="3650" required /></label><button type="submit" disabled={pending}>Add plan</button></form><ul className="flex list-none flex-col gap-2 p-0">{data.records.subscriptions.map((plan) => <li key={plan.id} className="flex justify-between gap-3 rounded-md border border-border bg-card p-3">{plan.name} · ${Number(plan.price).toFixed(2)} · {plan.duration_days} days <button type="button" className="border border-border bg-transparent text-foreground" onClick={() => confirmDelete(plan.name, { action: 'delete-record', collection: 'subscriptions', id: plan.id })}>Delete</button></li>)}</ul></section>}
      {section === 'Categories & Regions' && <section className="grid gap-5 md:grid-cols-2"><div className="flex flex-col gap-3"><h2 className="text-xl font-semibold">Categories</h2><form onSubmit={(event) => submit(event, 'create-category')} className="flex flex-wrap gap-2 rounded-lg border border-border bg-card p-4"><label className="flex flex-1 flex-col gap-2">Category name<input name="name" maxLength={60} required /></label><label className="flex flex-col gap-2">Adult<select name="adult"><option value="0">No</option><option value="1">Yes</option></select></label><button type="submit" disabled={pending}>Add</button></form><ul className="flex list-none flex-col gap-2 p-0">{data.records.categories.map((category) => <li key={category.id} className="flex items-center justify-between gap-3 rounded-md border border-border p-3">{category.Category_song} · {category.adult ? 'Adult' : 'General'}<button type="button" className="border border-border bg-transparent text-foreground" onClick={() => confirmDelete(category.Category_song, { action: 'delete-record', collection: 'categories', id: category.id })}>Delete</button></li>)}</ul></div><div className="flex flex-col gap-3"><h2 className="text-xl font-semibold">Regions</h2><form onSubmit={(event) => submit(event, 'create-region')} className="flex flex-wrap gap-2 rounded-lg border border-border bg-card p-4"><label className="flex flex-1 flex-col gap-2">Region name<input name="name" maxLength={80} required /></label><button type="submit" disabled={pending}>Add</button></form><ul className="flex list-none flex-col gap-2 p-0">{data.records.regions.map((region) => <li key={region.id} className="flex items-center justify-between gap-3 rounded-md border border-border p-3">{region.name}<button type="button" className="border border-border bg-transparent text-foreground" onClick={() => confirmDelete(region.name, { action: 'delete-record', collection: 'regions', id: region.id })}>Delete</button></li>)}</ul></div></section>}
      {section === 'Carousel' && <section className="flex flex-col gap-4"><h2 className="text-xl font-semibold">Carousel image management</h2><form onSubmit={(event) => { event.preventDefault(); const form = new FormData(event.currentTarget); mutate('/api/admin/carousel', 'POST', form); }} className="flex flex-wrap items-end gap-3 rounded-lg border border-border bg-card p-4"><label className="flex flex-col gap-2">Movie<select name="movie_id" required defaultValue=""><option value="" disabled>Choose movie</option>{data.records.movies.map((movie) => <option key={movie.id} value={movie.id}>{movie.title}</option>)}</select></label><label className="flex min-w-40 flex-1 flex-col gap-2">Category<input name="genre" maxLength={60} required /></label><label className="flex flex-col gap-2">Image<input name="image" type="file" accept="image/jpeg,image/png,image/webp" required /></label><button type="submit" disabled={pending}>Upload private image</button></form><ul className="grid list-none gap-3 p-0 sm:grid-cols-2 lg:grid-cols-3">{data.records.carousel_images.map((image) => <li key={image.id} className="flex flex-col gap-3 rounded-lg border border-border bg-card p-3">{image.image_path && <img src={`/api/admin/carousel/${image.id}/image`} alt={`Carousel art for ${image.genre || 'featured movie'}`} className="aspect-video w-full rounded-md object-cover" />}<p className="m-0">{image.genre || 'Featured'} · Movie {image.movie_id}</p><button type="button" className="border border-border bg-transparent text-foreground" onClick={() => confirmDelete(`carousel image ${image.id}`, { action: 'delete-record', collection: 'carousel_images', id: image.id })}>Delete image</button></li>)}</ul></section>}
      {section === 'Live movie' && <section className="flex flex-col gap-4"><h2 className="text-xl font-semibold">Live movie</h2><p className="m-0 text-muted-foreground">Current selection: {data.records.movies.find((movie) => movie.id === data.liveMovieId)?.title || 'None'}</p><form onSubmit={(event) => submit(event, 'set-live-movie')} className="flex flex-wrap items-end gap-3 rounded-lg border border-border bg-card p-4"><label className="flex min-w-56 flex-1 flex-col gap-2">Movie to broadcast<select name="movie_id" defaultValue={data.liveMovieId || ''} required><option value="" disabled>Choose movie</option>{data.records.movies.filter((movie) => movie.file_path).map((movie) => <option key={movie.id} value={movie.id}>{movie.title}</option>)}</select></label><button type="submit" disabled={pending}>Set live movie</button><a className="rounded-md border border-border px-4 py-2 underline underline-offset-4" href="/live_movie_page">Open live player</a></form></section>}
    </div>
  );
}
