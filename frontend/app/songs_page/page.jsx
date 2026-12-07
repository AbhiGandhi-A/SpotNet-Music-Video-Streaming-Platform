import Catalog from '../../components/catalog';

export default async function SongsPage({ searchParams }) {
  return <Catalog kind="songs" filters={await searchParams} />;
}
