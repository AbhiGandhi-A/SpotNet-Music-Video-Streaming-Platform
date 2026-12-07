import Link from 'next/link';
import { getCatalog } from '../lib/catalog';

export default async function Catalog({ kind, filters }) {
  const isMovies = kind === 'movies';
  const data = await getCatalog(kind, filters);
  const entries = data?.[kind] || [];
  return <main>
    <h1>{isMovies ? 'Movies' : 'Songs'}</h1>
    <div className="filter-form"><form action={isMovies ? '/movies_page' : '/songs_page'}>
      {isMovies ? <label>Category<select name="region" defaultValue={filters.region || 'all'}><option value="all">All</option>{data?.regions?.map((region) => <option key={region.id} value={region.id}>{region.name}</option>)}</select></label> : <label>Category<select name="category" defaultValue={filters.category || 'normal'}><option value="normal">All</option>{data?.categories?.filter((category) => category.Category_song && category.Category_song !== 'normal').map((category) => <option key={category.Category_song} value={category.Category_song}>{category.Category_song}</option>)}</select></label>}
      {isMovies ? <label>Language<select name="language" defaultValue={filters.language || ''}><option value="">All</option>{data?.languages?.filter(Boolean).map((language) => <option key={language} value={language}>{language}</option>)}</select></label> : <label>Language<input name="language" defaultValue={filters.language || ''} placeholder="Language" /></label>}
      <label>Release Date<input type="date" name="release_date" defaultValue={filters.release_date || ''} /></label>
      <button type="submit">Filter</button>
    </form></div>
    {!data ? <p role="status" className="message">The catalog is temporarily unavailable. Please try again later.</p> : entries.length === 0 ? <p className="message">No {kind} found for the selected filters.</p> : <section className="catalog" aria-label={`${isMovies ? 'Movies' : 'Songs'} results`}>{entries.map((item) => <article className="card" key={item.id}>
      {item.thumbnail ? <img src={`data:image/jpeg;base64,${item.thumbnail}`} alt="" /> : null}
      <h2><Link href={isMovies ? `/movie/${item.id}` : `/song/${item.id}`} className="underline underline-offset-4">{item.title}</Link></h2>
      {isMovies ? <p><strong>Region:</strong> {data.regions.find((region) => region.id === item.region_id)?.name || 'No region specified'}</p> : <p><strong>Category:</strong> {item.category || 'Not specified'}</p>}
      <p><strong>Language:</strong> {item.language || 'Not specified'}</p>
      <p><strong>Release Date:</strong> {item.release_date ? String(item.release_date).slice(0, 10) : 'Not specified'}</p>
    </article>)}</section>}
    <nav className="sticky-navbar" aria-label="Catalog navigation"><Link href="/movies_page" aria-current={isMovies ? 'page' : undefined}>Movies</Link><Link href="/songs_page" aria-current={!isMovies ? 'page' : undefined}>Songs</Link></nav>
  </main>;
}
