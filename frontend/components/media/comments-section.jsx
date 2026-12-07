function CommentItem({ comment }) {
  return (
    <div className="flex flex-col gap-1">
      <p>
        <span className="font-semibold">{comment.username}:</span> {comment.comment}
      </p>
      <small className="text-muted-foreground">{comment.timestamp}</small>
    </div>
  );
}

export function CommentsSection({ comments }) {
  const [mostRecent] = comments;

  return (
    <section aria-labelledby="comments-heading" className="flex flex-col gap-3">
      <h2 id="comments-heading" className="text-xl font-semibold">
        Comments
      </h2>

      {mostRecent ? (
        <div className="flex flex-col gap-2 rounded-lg border border-border bg-card p-4 text-card-foreground">
          <h3 className="text-sm font-medium text-muted-foreground">Most recent comment</h3>
          <CommentItem comment={mostRecent} />
        </div>
      ) : (
        <p>No comments available.</p>
      )}

      {comments.length > 0 && (
        <details className="rounded-lg border border-border">
          <summary className="cursor-pointer px-4 py-3 font-medium text-primary">
            View all comments ({comments.length})
          </summary>
          <ul className="flex max-h-60 flex-col gap-4 overflow-y-auto border-t border-border p-4">
            {comments.map((comment) => (
              <li key={comment.id}>
                <CommentItem comment={comment} />
              </li>
            ))}
          </ul>
        </details>
      )}
    </section>
  );
}
