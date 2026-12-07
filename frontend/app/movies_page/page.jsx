import Catalog from '../../components/catalog';

export default async function MoviesPage({ searchParams }) {
  return <Catalog kind="movies" filters={await searchParams} />;
}
