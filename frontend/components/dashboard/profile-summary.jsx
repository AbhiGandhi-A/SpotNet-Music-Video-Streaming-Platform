export function ProfileSummary({ name, username, email, subscriptionDays }) {
  return (
    <section className="profile-summary" aria-labelledby="profile-heading">
      <img src="/api/avatar" alt={`Profile photo of ${name}`} width={96} height={96} />
      <div className="profile-details">
        <h2 id="profile-heading">{name}</h2>
        <p>@{username}</p>
        <p>{email}</p>
        <p className="subscription-status">
          {subscriptionDays > 0
            ? `Subscription active: ${subscriptionDays} day${subscriptionDays === 1 ? '' : 's'} remaining`
            : 'No active subscription'}
        </p>
      </div>
    </section>
  );
}
