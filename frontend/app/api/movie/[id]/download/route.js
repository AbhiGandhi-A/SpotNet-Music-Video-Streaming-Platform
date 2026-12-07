import { handleMediaRequest } from '../../../../../lib/media';

export async function GET(request, { params }) {
  const { id } = await params;
  return handleMediaRequest(request, { kind: 'movie', rawId: id, action: 'download' });
}
